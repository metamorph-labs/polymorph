// How an app plays a video: VideoPlayer draws the platform's own player
// through the composable here, and the app provides it (`LocalPMVideoEngine`),
// as it provides its image loader and AudioPlayer's media player. This
// module's common source set compiles for the JVM as well as for Android, and
// Media3's player and its player view exist on Android alone, so a member
// cannot hold one itself. Unprovided, nothing can be played, and every
// VideoPlayer shows its failed state. The events are the web's media
// element's: the time, playing, paused, the end and a failure.

package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier

/**
 * The platform's video player behind VideoPlayer: an app implements it over
 * Media3, with a `PlayerView` in an `AndroidView`, or Media3's Compose player
 * surface with its controls, and provides it through `LocalPMVideoEngine`.
 * `Player` draws the player for `video` in the box `modifier` gives, with the
 * platform's own controls, captions and full screen, and reports what happens
 * to the video through `events`, on the main thread. It draws nothing where no
 * frame has been drawn (a `PlayerView`'s shutter is transparent), so the
 * poster VideoPlayer draws under it shows until the video's first frame. It
 * holds audio focus as Media3's players do (`handleAudioFocus`), so a player
 * that starts pauses the one that played before it, and it lets go of its
 * player when it leaves the composition.
 */
fun interface PMVideoEngine {
    @Composable
    fun Player(video: PMVideo, events: PMVideoEvents, modifier: Modifier)
}

/** The video VideoPlayer asks the platform's player to play. */
class PMVideo(
    /** The video's URL. */
    val url: String,
    /** The caption files beside the video, each a Media3 `SubtitleConfiguration`, in the order given. */
    val captions: List<PMVideoCaptions>,
)

/** One caption file, as the player's `SubtitleConfiguration` takes it. */
class PMVideoCaptions(
    /** The WebVTT file's URL. */
    val url: String,
    /** The language its words are in, as a BCP 47 tag (`setLanguage`). */
    val language: String,
    /** Its name in its own language, which the player's captions menu lists (`setLabel`). */
    val label: String,
    /** Whether it writes the sounds as well as the speech: captions, else subtitles (`setRoleFlags`). */
    val sounds: Boolean,
    /**
     * Whether the player shows it when captions are on (`SELECTION_FLAG_DEFAULT`): the first in
     * the language of VideoPlayer's `locale`, else the first.
     */
    val preferred: Boolean,
)

/** What the platform's player reports about the video, as a media element's events do. */
interface PMVideoEvents {
    /** Where playback is, in seconds, at least once a second while it plays, after a seek, and at the end. */
    fun time(seconds: Double)

    /** Playback started, from the player's controls or by the system. */
    fun playing()

    /** Playback paused, from the player's controls or by the system, as for a call or another player. */
    fun paused()

    /** Playback reached the end. */
    fun ended()

    /** The file could not be loaded or played. */
    fun failed()
}

/** The app's video player for VideoPlayer; unprovided, none, and every player shows its failed state. */
val LocalPMVideoEngine = staticCompositionLocalOf<PMVideoEngine?> { null }
