// Everything a person changes in the studio: the pictures and their versions, the
// albums, the episodes, each account's preferences and the look. It starts from
// the seed, is written to the app's stored file after every change and read at
// the next launch. The files themselves (pictures added or edited on the phone,
// recorded takes) are kept by `Files`, by id. The last act that can be undone
// keeps the studio as it was before it, for its Undo.

package dev.polymorph.examples.fernlight

import java.time.Instant
import java.time.ZoneId
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.JsonElement

/** Where the studio's state is kept between launches. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

/** Where the bytes of a file added on the phone are kept, by id. */
interface Files {
    fun write(id: String, bytes: ByteArray)
    fun read(id: String): ByteArray?
    fun delete(id: String)
}

/** Files kept in memory, for the tests and for a studio with no files directory. */
class MemoryFiles : Files {
    val held = mutableMapOf<String, ByteArray>()
    override fun write(id: String, bytes: ByteArray) {
        held[id] = bytes
    }
    override fun read(id: String): ByteArray? = held[id]
    override fun delete(id: String) {
        held.remove(id)
    }
}

data class StudioState(
    /** The person signed in, or null. */
    val me: String? = null,
    val look: Look = Look(),
    val people: List<Person>,
    val pictures: List<Picture>,
    val albums: List<Album>,
    val episodes: List<Episode>,
    /** Each account's preferences, by person. */
    val preferences: Map<String, Preferences>,
    /** Newest first. */
    val activity: List<Activity>,
) {
    val prefs: Preferences get() = me?.let { preferences[it] } ?: Preferences()

    fun person(id: String?): Person? = people.firstOrNull { it.id == id }
    fun picture(id: String?): Picture? = pictures.firstOrNull { it.id == id }
    fun album(id: String?): Album? = albums.firstOrNull { it.id == id }
    fun episode(id: String?): Episode? = episodes.firstOrNull { it.id == id }

    /** The live pictures of an album, newest first. */
    fun picturesIn(albumId: String): List<Picture> =
        pictures.filter { it.albumId == albumId && !it.deleted }.sortedByDescending { it.addedAt }

    /** The picture an album shows: its cover, or its newest picture. */
    fun coverOf(album: Album): Picture? =
        picture(album.coverId)?.takeIf { !it.deleted } ?: picturesIn(album.id).firstOrNull()

    companion object {
        fun of(seed: Seed) = StudioState(
            people = seed.people,
            pictures = seed.pictures,
            albums = seed.albums,
            episodes = seed.episodes,
            preferences = seed.preferences,
            activity = seed.activity,
        )
    }
}

/** What a picture added on the phone brings: its file is already kept under `fileId`. */
data class NewPicture(
    val name: String,
    val fileId: String,
    val width: Int,
    val height: Int,
    val bytes: Long,
    val type: String,
    val palette: List<String>,
)

class Studio(
    val seed: Seed,
    private val storage: Storage?,
    val files: Files = MemoryFiles(),
    private val clock: () -> Instant = Instant::now,
    private val zone: ZoneId = ZoneId.systemDefault(),
) {
    private val mutable = MutableStateFlow(storage?.read()?.let { Codec.state(it, clock(), zone) } ?: StudioState.of(seed))
    val state: StateFlow<StudioState> = mutable.asStateFlow()

    private data class Snapshot(val pictures: List<Picture>, val albums: List<Album>, val episodes: List<Episode>)

    private var before: Snapshot? = null
    private var ids = 0

    val now: Instant get() = clock()

    /** A new id, unique on this phone. */
    fun newId(prefix: String): String {
        ids += 1
        return "$prefix-${now.toEpochMilli().toString(36)}-$ids"
    }

    private fun set(next: StudioState) {
        mutable.value = next
        storage?.write(Codec.write(next))
    }

    private fun update(change: StudioState.() -> StudioState) = set(mutable.value.change())

    /** Makes a change that Undo puts back. */
    private fun undoable(change: StudioState.() -> StudioState) {
        val now = mutable.value
        before = Snapshot(now.pictures, now.albums, now.episodes)
        set(now.change())
    }

    /** Puts the library back as it was before the last act that can be undone. Returns whether it did. */
    fun undo(): Boolean {
        val snapshot = before ?: return false
        before = null
        update { copy(pictures = snapshot.pictures, albums = snapshot.albums, episodes = snapshot.episodes) }
        return true
    }

    private fun StudioState.logged(verb: Verb, subject: String, href: String?): List<Activity> {
        val entry = Activity(id = "${verb.id}:${now.toEpochMilli()}:${activity.size}", at = now, by = me ?: "", verb = verb, subject = subject, href = href)
        return (listOf(entry) + activity).take(ACTIVITY_KEPT)
    }

    private fun StudioState.subjectOf(ids: Collection<String>): String =
        if (ids.size == 1) picture(ids.first())?.name ?: Words.Library.count(1) else Words.Library.count(ids.size)

    private fun hrefOf(ids: Collection<String>): String = if (ids.size == 1) Href.photo(ids.first()) else Href.LIBRARY

    private fun StudioState.onPictures(ids: Collection<String>, change: (Picture) -> Picture): List<Picture> =
        pictures.map { if (it.id in ids) change(it) else it }

    /* The session ---------------------------------------------------------------- */

    fun signIn(personId: String) = update { copy(me = personId) }

    fun signOut() {
        before = null
        update { copy(me = null) }
    }

    fun setLook(change: (Look) -> Look) = update { copy(look = change(look)) }

    fun setPrefs(change: (Preferences) -> Preferences) = update {
        val id = me ?: return@update this
        copy(preferences = preferences + (id to change(prefs)))
    }

    /** Back to the seed, signed in as the same person, with the look kept. Files added on the phone are deleted. */
    fun reset() {
        clearFiles(mutable.value)
        before = null
        val now = mutable.value
        set(StudioState.of(seed).copy(me = now.me, look = now.look))
    }

    /** Deletes every file added on the phone and what used it: added pictures, edited versions and recorded takes. */
    fun clearAdded() {
        val now = mutable.value
        clearFiles(now)
        before = null
        update {
            copy(
                pictures = pictures.mapNotNull { p ->
                    val kept = p.versions.filter { it.source !is Source.Stored }
                    if (kept.isEmpty()) null else p.copy(versions = kept)
                },
                episodes = episodes.map { e ->
                    val takes = e.takes.filter { it.sound !is Sound.Stored }
                    e.copy(takes = takes, audioTakeId = e.audioTakeId?.takeIf { id -> takes.any { it.id == id } })
                },
            )
        }
    }

    private fun clearFiles(state: StudioState) {
        state.pictures.flatMap { it.versions }.mapNotNull { (it.source as? Source.Stored)?.id }.forEach(files::delete)
        state.episodes.flatMap { it.takes }.mapNotNull { (it.sound as? Sound.Stored)?.id }.forEach(files::delete)
    }

    /* Pictures ------------------------------------------------------------------- */

    fun addPictures(added: List<NewPicture>, albumId: String?, tags: List<String>): List<String> {
        if (added.isEmpty()) return emptyList()
        val me = mutable.value.me ?: ""
        val taken = mutable.value.pictures.map { it.name }.toMutableList()
        val pictures = added.map { file ->
            val id = newId("picture")
            val name = Library.freeName(file.name, taken).also { taken += it }
            Picture(
                id = id,
                name = name,
                alt = name,
                albumId = albumId,
                tags = tags,
                starred = false,
                addedBy = me,
                addedAt = now,
                takenAt = now,
                deletedAt = null,
                versions = listOf(
                    Version(
                        id = "$id-v1",
                        source = Source.Stored(file.fileId),
                        width = file.width,
                        height = file.height,
                        bytes = file.bytes,
                        type = file.type,
                        palette = file.palette,
                        at = now,
                        by = me,
                        note = Words.Photo.ORIGINAL,
                    ),
                ),
            )
        }
        val one = pictures.singleOrNull()
        update {
            copy(
                pictures = pictures + this.pictures,
                activity = logged(Verb.Added, one?.name ?: Words.Library.count(pictures.size), one?.let { Href.photo(it.id) } ?: Href.LIBRARY),
            )
        }
        return pictures.map { it.id }
    }

    fun rename(id: String, name: String) {
        val clean = name.trim()
        if (clean.isEmpty()) return
        update { copy(pictures = onPictures(listOf(id)) { it.copy(name = clean) }) }
    }

    fun describe(id: String, alt: String) = update { copy(pictures = onPictures(listOf(id)) { it.copy(alt = alt.trim()) }) }

    fun star(ids: Collection<String>, starred: Boolean) = undoable {
        copy(
            pictures = onPictures(ids) { it.copy(starred = starred) },
            activity = if (starred) logged(Verb.Starred, subjectOf(ids), hrefOf(ids)) else activity,
        )
    }

    fun setTags(id: String, tags: List<String>) = update {
        copy(pictures = onPictures(listOf(id)) { it.copy(tags = tags.map(Library::cleanTag).filter(String::isNotEmpty).distinct()) })
    }

    fun tag(ids: Collection<String>, add: List<String>) = undoable {
        val clean = add.map(Library::cleanTag).filter(String::isNotEmpty)
        copy(pictures = onPictures(ids) { p -> p.copy(tags = p.tags + clean.filterNot { it in p.tags }) })
    }

    fun move(ids: Collection<String>, albumId: String?) = undoable {
        copy(pictures = onPictures(ids) { it.copy(albumId = albumId) }, activity = logged(Verb.Moved, subjectOf(ids), hrefOf(ids)))
    }

    /** Moves pictures to Recently deleted. A deleted picture is no longer an album's cover. */
    fun trash(ids: Collection<String>) = undoable {
        copy(
            pictures = onPictures(ids) { it.copy(deletedAt = now) },
            albums = albums.map { if (it.coverId != null && it.coverId in ids) it.copy(coverId = null) else it },
            activity = logged(Verb.Deleted, subjectOf(ids), null),
        )
    }

    fun restore(ids: Collection<String>) = undoable {
        copy(pictures = onPictures(ids) { it.copy(deletedAt = null) }, activity = logged(Verb.Restored, subjectOf(ids), hrefOf(ids)))
    }

    /** Deletes pictures for good, with their stored files. It cannot be undone. */
    fun purge(ids: Collection<String>) {
        val gone = mutable.value.pictures.filter { it.id in ids }
        before = null
        update {
            copy(
                pictures = pictures.filterNot { it.id in ids },
                episodes = episodes.map { if (it.coverId != null && it.coverId in ids) it.copy(coverId = null) else it },
            )
        }
        gone.flatMap { it.versions }.mapNotNull { (it.source as? Source.Stored)?.id }
            .filter { id -> mutable.value.pictures.none { p -> p.versions.any { (it.source as? Source.Stored)?.id == id } } }
            .forEach(files::delete)
    }

    /** Saves an edit as the picture's new version, or as a new picture when `asCopy`. Returns the picture shown after. */
    fun saveEdit(id: String, fileId: String, width: Int, height: Int, bytes: Long, type: String, palette: List<String>, note: String, asCopy: Boolean): String {
        val picture = mutable.value.picture(id) ?: return id
        val me = mutable.value.me ?: ""
        val version = Version(
            id = newId("version"),
            source = Source.Stored(fileId),
            width = width,
            height = height,
            bytes = bytes,
            type = type,
            palette = palette.ifEmpty { picture.current.palette },
            at = now,
            by = me,
            note = note,
        )
        if (asCopy) {
            val copyId = newId("picture")
            val name = Library.freeName(Words.Photo.copyName(picture.name), mutable.value.pictures.map { it.name })
            val copy = picture.copy(
                id = copyId,
                name = name,
                starred = false,
                addedBy = me,
                addedAt = now,
                deletedAt = null,
                versions = listOf(version.copy(id = "$copyId-v1")),
            )
            update { copy(pictures = listOf(copy) + pictures, activity = logged(Verb.Added, name, Href.photo(copyId))) }
            return copyId
        }
        update {
            copy(
                pictures = onPictures(listOf(id)) { it.copy(versions = it.versions + version) },
                activity = logged(Verb.Edited, picture.name, Href.photo(id)),
            )
        }
        return id
    }

    /** Makes an older version the picture as it is now, as a new version at the end. */
    fun restoreVersion(id: String, versionId: String) = undoable {
        copy(
            pictures = onPictures(listOf(id)) { p ->
                val old = p.versions.firstOrNull { it.id == versionId }
                if (old == null || old.id == p.current.id) {
                    p
                } else {
                    val index = p.versions.indexOf(old) + 1
                    p.copy(versions = p.versions + old.copy(id = newId("version"), at = now, by = me ?: old.by, note = Words.Photo.restoredNote(index)))
                }
            },
            activity = logged(Verb.Edited, picture(id)?.name ?: "", Href.photo(id)),
        )
    }

    /* Albums --------------------------------------------------------------------- */

    fun createAlbum(name: String, description: String, accent: String, coverId: String?): String {
        val id = newId("album")
        val album = Album(id, name.trim(), description.trim(), accent, coverId, mutable.value.me ?: "", now)
        update { copy(albums = albums + album, activity = logged(Verb.Album, album.name, Href.album(id))) }
        return id
    }

    fun patchAlbum(id: String, change: (Album) -> Album) = update { copy(albums = albums.map { if (it.id == id) change(it).copy(id = id) else it }) }

    /** Deletes an album. Its pictures stay in the library, in no album. Undo brings it back. */
    fun deleteAlbum(id: String) = undoable {
        copy(albums = albums.filterNot { it.id == id }, pictures = pictures.map { if (it.albumId == id) it.copy(albumId = null) else it })
    }

    /* Episodes ------------------------------------------------------------------- */

    fun createEpisode(title: String, number: Int, summary: String, hostId: String, guests: List<String>): String {
        val id = newId("episode")
        val episode = Episode(
            id = id,
            number = number,
            title = title.trim(),
            summary = summary.trim(),
            state = EpisodeState.Draft,
            publishAt = null,
            publishedAt = null,
            hostId = hostId,
            guests = guests,
            coverId = null,
            audioTakeId = null,
            chapters = emptyList(),
            notes = Notes.EMPTY,
            transcript = emptyList(),
            takes = emptyList(),
            files = emptyList(),
            done = emptySet(),
            updatedAt = now,
            plays = 0,
        )
        update { copy(episodes = episodes + episode, activity = logged(Verb.Episode, episode.title, Href.episode(id))) }
        return id
    }

    /** Changes one episode. `log` names the act in the studio's activity; `undo` lets Undo put it back. */
    fun patchEpisode(id: String, log: Verb? = null, undo: Boolean = false, change: (Episode) -> Episode) {
        val apply: StudioState.() -> StudioState = {
            val episode = episode(id)
            if (episode == null) {
                this
            } else {
                val next = change(episode).copy(id = id, updatedAt = now)
                copy(
                    episodes = episodes.map { if (it.id == id) next else it },
                    activity = if (log == null) activity else logged(log, next.title, Href.episode(id)),
                )
            }
        }
        if (undo) undoable(apply) else update(apply)
    }

    fun deleteEpisode(id: String) = undoable { copy(episodes = episodes.filterNot { it.id == id }) }

    fun schedule(id: String, at: Instant) = patchEpisode(id, Verb.Scheduled) { it.copy(state = EpisodeState.Scheduled, publishAt = at, publishedAt = null) }

    fun publish(id: String) = patchEpisode(id, Verb.Published) { it.copy(state = EpisodeState.Published, publishedAt = now, publishAt = null) }

    fun draft(id: String) = patchEpisode(id, Verb.Drafted) { it.copy(state = EpisodeState.Draft, publishAt = null, publishedAt = null) }

    fun setNotes(id: String, notes: JsonElement) = patchEpisode(id) { it.copy(notes = notes) }

    fun toggleStep(id: String, step: Step, done: Boolean) = patchEpisode(id) { it.copy(done = if (done) it.done + step else it.done - step) }

    fun saveChapter(id: String, chapter: Chapter) = patchEpisode(id) { e ->
        val list = if (e.chapters.any { it.id == chapter.id }) e.chapters.map { if (it.id == chapter.id) chapter else it } else e.chapters + chapter
        e.copy(chapters = list.sortedBy { it.start })
    }

    fun removeChapter(id: String, chapterId: String) = patchEpisode(id, undo = true) { e -> e.copy(chapters = e.chapters.filterNot { it.id == chapterId }) }

    fun editLine(id: String, lineId: String, text: String) = patchEpisode(id) { e ->
        e.copy(transcript = e.transcript.map { if (it.id == lineId) it.copy(text = text.trim()) else it })
    }

    fun addTake(id: String, fileId: String, seconds: Double, bytes: Long): String {
        val takeId = newId("take")
        val count = mutable.value.episode(id)?.takes?.size ?: 0
        val take = Take(takeId, Words.Takes.newName(count + 1), mutable.value.me ?: "", now, Sound.Stored(fileId, seconds, bytes), null)
        patchEpisode(id, Verb.Recorded) { e -> e.copy(takes = e.takes + take) }
        return takeId
    }

    fun renameTake(id: String, takeId: String, name: String) {
        val clean = name.trim()
        if (clean.isEmpty()) return
        patchEpisode(id) { e -> e.copy(takes = e.takes.map { if (it.id == takeId) it.copy(name = clean) else it }) }
    }

    fun trimTake(id: String, takeId: String, trim: Trim?) = patchEpisode(id) { e ->
        e.copy(takes = e.takes.map { if (it.id == takeId) it.copy(trim = trim) else it })
    }

    fun useTake(id: String, takeId: String) = patchEpisode(id) { e -> e.copy(audioTakeId = takeId, done = e.done + Step.Recorded) }

    fun deleteTake(id: String, takeId: String) = patchEpisode(id, undo = true) { e ->
        e.copy(takes = e.takes.filterNot { it.id == takeId }, audioTakeId = e.audioTakeId?.takeIf { it != takeId })
    }

    companion object {
        /** The most activity the studio keeps. */
        const val ACTIVITY_KEPT = 200
    }
}

/** The web's addresses, which the seed's activity and notes name. */
object Href {
    const val LIBRARY = "/library"
    fun photo(id: String) = "/photos/$id"
    fun album(id: String) = "/albums/$id"
    fun episode(id: String) = "/episodes/$id"
}
