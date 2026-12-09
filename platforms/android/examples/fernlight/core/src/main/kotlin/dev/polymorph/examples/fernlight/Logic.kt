// What the screens work out from the studio: which pictures a query holds and in
// what order, the tags in use, an episode's length, the line being spoken and
// what is wrong with a chapter. The web app's `logic/library.ts` and
// `logic/episodes.ts`, in Kotlin.

package dev.polymorph.examples.fernlight

import java.text.Normalizer
import java.time.Instant
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

enum class View(val id: String) { All("all"), Starred("starred"), Deleted("deleted") }

enum class Sort(val id: String) { Newest("newest"), Oldest("oldest"), Name("name"), Largest("largest") }

data class Query(
    val text: String = "",
    /** An album's id, `Library.UNSORTED`, or null for every album. */
    val album: String? = null,
    /** A picture must carry every one of these. */
    val tags: List<String> = emptyList(),
    val view: View = View.All,
    val sort: Sort = Sort.Newest,
) {
    /** Whether the query narrows the library at all. The view and the order do not. */
    val narrowed: Boolean get() = text.isNotBlank() || album != null || tags.isNotEmpty()
}

data class PageOf<T>(val items: List<T>, val page: Int, val pageCount: Int)

object Library {
    /** The album value that means "in no album". */
    const val UNSORTED = "unsorted"

    private fun fold(text: String): String =
        Normalizer.normalize(text.lowercase(), Normalizer.Form.NFD).replace(Regex("\\p{M}"), "")

    /** Whether every word of `text` is in the picture's name, its description or its tags. */
    fun matchesText(picture: Picture, text: String): Boolean {
        val words = fold(text).split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (words.isEmpty()) return true
        val hay = fold((listOf(picture.name, picture.alt) + picture.tags).joinToString(" "))
        return words.all { it in hay }
    }

    fun matches(picture: Picture, query: Query): Boolean {
        if (query.view == View.Deleted) {
            if (!picture.deleted) return false
        } else if (picture.deleted) {
            return false
        }
        if (query.view == View.Starred && !picture.starred) return false
        if (query.album == UNSORTED && picture.albumId != null) return false
        if (query.album != null && query.album != UNSORTED && picture.albumId != query.album) return false
        if (!query.tags.all { it in picture.tags }) return false
        return matchesText(picture, query.text)
    }

    private val newest = compareByDescending<Picture> { it.addedAt }

    private fun order(sort: Sort): Comparator<Picture> = when (sort) {
        Sort.Newest -> newest
        Sort.Oldest -> compareBy { it.addedAt }
        Sort.Name -> compareBy(String.CASE_INSENSITIVE_ORDER) { it.name }
        Sort.Largest -> compareByDescending { it.current.bytes }
    }

    /** The pictures a query holds, in its order. A tie keeps the newest first. */
    fun find(pictures: List<Picture>, query: Query): List<Picture> =
        pictures.filter { matches(it, query) }.sortedWith(order(query.sort).then(newest).thenBy { it.id })

    fun <T> pageOf(list: List<T>, page: Int, size: Int): PageOf<T> {
        val count = max(1, ceil(list.size / size.toDouble()).toInt())
        val shown = min(count, max(1, page))
        return PageOf(list.drop((shown - 1) * size).take(size), shown, count)
    }

    /** Every tag the live pictures carry, most used first. */
    fun tagsOf(pictures: List<Picture>): List<Pair<String, Int>> = pictures.filterNot { it.deleted }
        .flatMap { it.tags }
        .groupingBy { it }
        .eachCount()
        .toList()
        .sortedWith(compareByDescending<Pair<String, Int>> { it.second }.thenBy { it.first })

    /** The bytes every version of every picture takes, deleted ones included. */
    fun bytesOf(pictures: List<Picture>): Long = pictures.sumOf { p -> p.versions.sumOf { it.bytes } }

    /** The bytes of what was added on this phone: stored pictures and recorded takes. */
    fun storedBytes(state: StudioState): Long =
        state.pictures.sumOf { p -> p.versions.filter { it.source is Source.Stored }.sumOf { it.bytes } } +
            state.episodes.sumOf { e -> e.takes.sumOf { (it.sound as? Sound.Stored)?.bytes ?: 0L } }

    /** A tag as the library keeps it: lower case, single spaces, no leading `#`. */
    fun cleanTag(raw: String): String = raw.trim().trimStart('#').replace(Regex("\\s+"), " ").lowercase()

    /** A name no picture in `taken` has: the name, or the name with the first free number. */
    fun freeName(name: String, taken: Collection<String>): String {
        if (name !in taken) return name
        var count = 2
        while ("$name ($count)" in taken) count += 1
        return "$name ($count)"
    }

    /** A file's name without its extension, as a picture's first name. */
    fun nameFromFile(file: String): String {
        val base = file.replace(Regex("\\.[a-zA-Z0-9]{1,5}$"), "").replace(Regex("[_-]+"), " ").trim()
        return base.ifEmpty { file }
    }

    /** The pictures before and after one in a list. */
    fun <T> neighbours(list: List<T>, index: Int): Pair<T?, T?> = list.getOrNull(index - 1) to list.getOrNull(index + 1)
}

object Episodes {
    /** How long a take plays for, in seconds: its trimmed part, or all of it. */
    fun takeSeconds(take: Take): Double = take.trim?.let { max(0.0, it.end - it.start) } ?: take.sound.seconds

    fun audioOf(episode: Episode): Take? = episode.takes.firstOrNull { it.id == episode.audioTakeId }

    /** An episode's length in seconds. An episode with no audio has none. */
    fun secondsOf(episode: Episode): Double = audioOf(episode)?.let(::takeSeconds) ?: 0.0

    fun lineAt(transcript: List<Line>, seconds: Double): Line? = transcript.firstOrNull { seconds >= it.start && seconds < it.end }

    fun chapterAt(chapters: List<Chapter>, seconds: Double): Chapter? =
        chapters.firstOrNull { seconds >= it.start && seconds < it.start + it.duration }

    enum class ChapterFault { Title, Length, PastEnd, Overlap }

    /** What is wrong with a chapter among the others, or null. An episode with no audio has no end to run past. */
    fun chapterFault(chapter: Chapter, others: List<Chapter>, total: Double): ChapterFault? {
        if (chapter.title.isBlank()) return ChapterFault.Title
        if (chapter.duration <= 0) return ChapterFault.Length
        if (total > 0 && chapter.start + chapter.duration > total + 0.5) return ChapterFault.PastEnd
        val end = chapter.start + chapter.duration
        val clash = others.any { it.id != chapter.id && chapter.start < it.start + it.duration && it.start < end }
        return if (clash) ChapterFault.Overlap else null
    }

    /** The first moment after every chapter, where a new chapter starts. */
    fun afterChapters(chapters: List<Chapter>): Double = chapters.maxOfOrNull { it.start + it.duration } ?: 0.0

    /** How much of the production checklist is done, from 0 to 100. */
    fun progressOf(episode: Episode): Int = (episode.done.size * 100.0 / Step.entries.size).roundToInt()

    enum class Blocker { Audio, Title }

    /** Why an episode cannot go out yet, or null when it can. */
    fun blockerOf(episode: Episode): Blocker? = when {
        episode.title.isBlank() -> Blocker.Title
        audioOf(episode) == null -> Blocker.Audio
        else -> null
    }

    /** The scheduled episode that goes out soonest after `now`. */
    fun nextRelease(episodes: List<Episode>, now: Instant): Episode? = episodes
        .filter { it.state == EpisodeState.Scheduled && it.publishAt != null && it.publishAt.isAfter(now) }
        .minByOrNull { it.publishAt!! }

    fun nextNumber(episodes: List<Episode>): Int = (episodes.maxOfOrNull { it.number } ?: 0) + 1

    /** A trim held inside a recording, with at least one second kept. */
    fun clampTrim(start: Double, end: Double, seconds: Double): Trim {
        val whole = max(1.0, floor(seconds))
        val from = min(max(0.0, start.roundToInt().toDouble()), whole - 1)
        val to = min(whole, max(from + 1, end.roundToInt().toDouble()))
        return Trim(from, to)
    }
}
