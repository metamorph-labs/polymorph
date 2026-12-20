// What Fernlight holds: the team, the photo library, the show, and each
// account's preferences. The types are the web app's (`apps/fernlight/src/data/types.ts`),
// with instants as `Instant` and a day as `LocalDate`.

package dev.polymorph.examples.fernlight

import java.time.Instant
import java.time.LocalDate
import kotlinx.serialization.json.JsonElement

data class Person(val id: String, val name: String, val role: String, val bio: String, val joined: LocalDate)

/** Where a picture's bytes are. */
sealed interface Source {
    /** A seeded drawing, bundled as `assets/art/<key>.webp`. */
    data class Art(val key: String) : Source

    /** A file kept in the app's files directory, by id. */
    data class Stored(val id: String) : Source

    /** A file the library lists and no longer has. */
    data object Missing : Source
}

data class Version(
    val id: String,
    val source: Source,
    val width: Int,
    val height: Int,
    val bytes: Long,
    /** The file's media type, such as `image/png`. */
    val type: String,
    /** Up to five colours, as hex, from the picture. */
    val palette: List<String>,
    val at: Instant,
    val by: String,
    /** What made this version: "Original", "Cropped to 16:9". */
    val note: String,
)

data class Picture(
    val id: String,
    val name: String,
    val alt: String,
    val albumId: String?,
    val tags: List<String>,
    val starred: Boolean,
    val addedBy: String,
    val addedAt: Instant,
    val takenAt: Instant,
    /** When the picture moved to Recently deleted, or null. */
    val deletedAt: Instant?,
    /** Oldest first. The last is the picture as it is now. */
    val versions: List<Version>,
) {
    val current: Version get() = versions.last()
    val deleted: Boolean get() = deletedAt != null
}

data class Album(
    val id: String,
    val name: String,
    val description: String,
    /** The album's accent, as hex. A person picks it, so it is data. */
    val accent: String,
    val coverId: String?,
    val createdBy: String,
    val createdAt: Instant,
)

enum class EpisodeState(val id: String) {
    Draft("draft"),
    Scheduled("scheduled"),
    Published("published"),
    ;

    companion object {
        fun of(id: String): EpisodeState = entries.firstOrNull { it.id == id } ?: Draft
    }
}

/** Seconds from the start of the episode, and seconds long. */
data class Chapter(val id: String, val title: String, val start: Double, val duration: Double)

data class Line(val id: String, val speaker: String, val start: Double, val end: Double, val text: String)

/** Where a recording's sound is. */
sealed interface Sound {
    val seconds: Double

    /** Synthesised on the phone from a seed (`Synth.render`). */
    data class Synth(val seed: Long, override val seconds: Double) : Sound

    /** A recording kept in the app's files directory, as a WAV file. */
    data class Stored(val id: String, override val seconds: Double, val bytes: Long) : Sound
}

data class Trim(val start: Double, val end: Double)

data class Take(val id: String, val name: String, val by: String, val at: Instant, val sound: Sound, val trim: Trim?)

data class Attachment(val id: String, val name: String, val bytes: Long)

enum class Step(val id: String) {
    Script("script"),
    Recorded("recorded"),
    Edited("edited"),
    Notes("notes"),
    Cover("cover"),
    Approved("approved"),
    ;

    companion object {
        fun of(id: String): Step? = entries.firstOrNull { it.id == id }
    }
}

data class Episode(
    val id: String,
    val number: Int,
    val title: String,
    val summary: String,
    val state: EpisodeState,
    /** When a scheduled episode goes out. */
    val publishAt: Instant?,
    val publishedAt: Instant?,
    val hostId: String,
    val guests: List<String>,
    val coverId: String?,
    /** The id of the take the episode plays, or null. */
    val audioTakeId: String?,
    val chapters: List<Chapter>,
    /** The show notes, a stored rich-text document (`polymorph-rich-text/1`). */
    val notes: JsonElement,
    val transcript: List<Line>,
    val takes: List<Take>,
    val files: List<Attachment>,
    val done: Set<Step>,
    val updatedAt: Instant,
    val plays: Int,
)

enum class Ratio(val id: String, val value: Double?) {
    Free("free", null),
    Square("1:1", 1.0),
    Four3("4:3", 4.0 / 3.0),
    Three2("3:2", 3.0 / 2.0),
    Wide("16:9", 16.0 / 9.0),
    Portrait("4:5", 4.0 / 5.0),
    ;

    companion object {
        fun of(id: String): Ratio = entries.firstOrNull { it.id == id } ?: Free
    }
}

enum class Density(val id: String) {
    System("system"),
    Compact("compact"),
    Standard("standard"),
    Comfortable("comfortable"),
    ;

    companion object {
        fun of(id: String): Density = entries.firstOrNull { it.id == id } ?: System
    }
}

data class Preferences(
    val density: Density = Density.System,
    /** The crop the editor opens with. */
    val ratio: Ratio = Ratio.Free,
    /** The longest edge of an edited picture, in pixels. */
    val exportSize: Int = 1600,
    /** The largest file the library takes, in megabytes. */
    val maxMegabytes: Int = 8,
    /** Pictures on one page of the library. */
    val pageSize: Int = 24,
    /** Whether the transcript scrolls to the line being spoken. */
    val follow: Boolean = true,
    /** Whether moving pictures to Recently deleted asks first. */
    val confirmDelete: Boolean = false,
)

enum class Verb(val id: String) {
    Added("added"),
    Edited("edited"),
    Deleted("deleted"),
    Restored("restored"),
    Starred("starred"),
    Moved("moved"),
    Album("album"),
    Published("published"),
    Scheduled("scheduled"),
    Drafted("drafted"),
    Recorded("recorded"),
    Episode("episode"),
    ;

    companion object {
        fun of(id: String): Verb = entries.firstOrNull { it.id == id } ?: Added
    }
}

data class Activity(
    val id: String,
    val at: Instant,
    val by: String,
    val verb: Verb,
    /** What the act was on, in words: a picture's or an episode's name, or a count. */
    val subject: String,
    /** Where the subject is, as the web's address (`/photos/<id>`), when it still has one. */
    val href: String?,
)

enum class ModeChoice { Light, Dark, System }

/** How the app looks on this phone, whoever is signed in. */
data class Look(val pairing: String = DEFAULT_PAIRING, val mode: ModeChoice = ModeChoice.System) {
    companion object {
        const val DEFAULT_PAIRING = "pop/orchid"
    }
}

data class Show(val name: String, val tagline: String)

data class Seed(
    val show: Show,
    val defaultAccent: String,
    val lostPicture: String,
    val flakyEpisode: String,
    val people: List<Person>,
    val pictures: List<Picture>,
    val albums: List<Album>,
    val episodes: List<Episode>,
    val preferences: Map<String, Preferences>,
    val activity: List<Activity>,
)
