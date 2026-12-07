// VideoPlayer (`design/components/video-player.md`): plays one video, a
// product walkthrough, a lesson or a screen recording attached to a ticket.
// Adapted on Android (`design/platforms/android.json`): the video is the
// platform's own player, a Media3 player view with its controls, captions and
// full screen, because a native member behaves like the platform's own
// control. The app provides the player (`LocalPMVideoEngine`,
// `PolymorphUIVideo.kt`), because this module's common source set cannot hold
// one. The web's bar, its volume slider and its keys are the web's way to the
// same acts; the platform's controls name themselves in the system's language,
// so `messages` gives only the failure's words here.
//
// The player is a box as wide as its container at `aspectRatio` (16:9 when
// absent), so nothing below it moves when the file arrives, on the
// `bg.subtle` fill where the picture does not reach. The video sits in it
// whole. Until the video first plays, `poster` is drawn contained in the box,
// through the app's image loader, under the player, whose controls stay on
// top. The poster is decorative.
//
// The caption files (`tracks`) go to the player, which lists them in its own
// menu and shows them as the reader's caption settings say. The one it shows
// is the first in the language of `locale`, else the first; without `locale`,
// the player chooses by the device's language.
//
// `onPlay` is called when playback starts, `onEnded` when it reaches the end,
// and `onPositionChange` with the whole second the player reports each time
// it changes, not for the first. Starting one player pauses the one that
// played before it, through the platform's audio focus, which the app's player
// holds. A player that leaves the composition lets go of its video.
//
// When the file cannot be loaded, or `src` is empty, or the app provides no
// player, the box holds no player and draws the `error` glyph in
// `danger.text` and `messages.failed`, `text.sm` secondary, centred, on the
// overlay surface (`bg.overlay`, a `border.subtle` hairline, `radius.md`, the
// transient shadow), `space.2` by `space.3` inside. A player composed again
// asks for its file again.
//
// The root is a traversal group named by `label`, and carries `state`
// playing, ended or failed, failed first.

package dev.polymorph.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.painter.Painter
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.isTraversalGroup
import androidx.compose.ui.semantics.semantics

object PMVideoPlayer : PMVideoPlayerRendering {
    @Composable
    override fun Render(props: PMVideoPlayerProps) {
        val theme = PM.theme
        val colors = theme.colors
        val engine = LocalPMVideoEngine.current
        val onPlay by rememberUpdatedState(props.onPlay)
        val onEnded by rememberUpdatedState(props.onEnded)
        val onPositionChange by rememberUpdatedState(props.onPositionChange)
        val playback = remember(props.src, engine) {
            PMVideoPlayback(
                onPlay = { onPlay?.invoke() },
                onEnded = { onEnded?.invoke() },
                onPosition = { onPositionChange?.invoke(it) },
            )
        }
        val failing = props.src.isEmpty() || engine == null || playback.failed
        // The spec's 16:9 when no ratio is given, so a box exists before the file says its size.
        val ratio = props.aspectRatio?.takeIf { it.isFinite() && it > 0 } ?: (16.0 / 9.0)
        // Failed first: a failed player is neither playing nor ended.
        val attributes = when {
            failing -> mapOf("state" to "failed")
            playback.playing -> mapOf("state" to "playing")
            playback.ended -> mapOf("state" to "ended")
            else -> emptyMap()
        }

        Box(
            Modifier
                .pmMember("VideoPlayer", attributes)
                .semantics {
                    contentDescription = props.label
                    isTraversalGroup = true
                }
                .fillMaxWidth()
                .aspectRatio(ratio.toFloat())
                .background(colors.bgSubtle.color),
            contentAlignment = Alignment.Center,
        ) {
            val poster = props.poster?.takeIf { it.isNotEmpty() }
            if (poster != null && !failing && !playback.started) {
                PMRemoteImage(LocalPMImageLoader.current.painter(poster), Modifier.fillMaxSize(), scale = ContentScale.Fit)
            }
            val player = engine?.takeUnless { failing }
            if (player == null) {
                Failure((props.messages ?: PMSpecDefault.strings.videoPlayerMessages).failed)
            } else {
                val video = remember(props.src, props.tracks, props.locale) {
                    PMVideo(url = props.src, captions = captions(props.tracks ?: emptyList(), props.locale))
                }
                player.Player(video, playback, Modifier.fillMaxSize())
            }
        }
    }

    /**
     * The caption files as the player takes them. The one it shows is the
     * first whose language is `locale`'s, else the first (`video-player.md`,
     * `tracks`); without `locale`, the player chooses by the device's.
     */
    private fun captions(tracks: List<PMCaptionTrack>, locale: String?): List<PMVideoCaptions> {
        val language = locale?.let(::primary)
        val chosen = if (language == null) -1 else tracks.indexOfFirst { primary(it.srcLang) == language }.takeIf { it >= 0 } ?: 0
        return tracks.mapIndexed { index, track ->
            PMVideoCaptions(
                url = track.src,
                language = track.srcLang,
                label = track.label,
                sounds = (track.kind ?: PMCaptionTrackKind.Captions) == PMCaptionTrackKind.Captions,
                preferred = index == chosen,
            )
        }
    }

    /** A BCP 47 tag's language, lowercased: `de` for `de-DE`. */
    private fun primary(tag: String): String = tag.substringBefore('-').substringBefore('_').lowercase()

    /** The failure's words over the centre of the box, with the error glyph. */
    @Composable
    private fun Failure(words: String) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val shape = theme.rounded(theme.radius.md)
        Row(
            Modifier
                .padding(space.s4)
                .pmShadow(theme.shadows.transient, shape)
                .background(colors.bgOverlay.color, shape)
                .border(PMGeometry.hairline, colors.borderSubtle.color, shape)
                .padding(horizontal = space.s3, vertical = space.s2),
            horizontalArrangement = Arrangement.spacedBy(space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            PMIconView(PMIconRole.Error, PMControlSize.Sm, tint = colors.dangerText.color)
            Text(words, style = theme.text.sm.textStyle, color = colors.textSecondary.color)
        }
    }
}

/**
 * One video in the app's player: what the member draws from it and what it
 * reports. Its state follows the player's events.
 */
private class PMVideoPlayback(
    private val onPlay: () -> Unit,
    private val onEnded: () -> Unit,
    private val onPosition: (Double) -> Unit,
) : PMVideoEvents {
    var playing by mutableStateOf(false)
        private set
    var ended by mutableStateOf(false)
        private set

    /** Whether the video has played, after which the poster is gone. */
    var started by mutableStateOf(false)
        private set
    var failed by mutableStateOf(false)
        private set

    /** The whole second last reported by the player; the first is not passed on. */
    private var shown: Long? = null

    override fun time(seconds: Double) {
        val second = PMClock.whole(seconds)
        val before = shown
        shown = second
        if (before != null && before != second) onPosition(second.toDouble())
    }

    override fun playing() {
        if (playing) return
        playing = true
        ended = false
        started = true
        onPlay()
    }

    override fun paused() {
        playing = false
    }

    override fun ended() {
        playing = false
        ended = true
        onEnded()
    }

    override fun failed() {
        failed = true
        playing = false
    }
}

/**
 * VideoPlayer's states, from the spec's States table. The JVM has no video
 * player, so the entries provide one that draws nothing and reports nothing,
 * and the renders show each player before its video plays: the box, its fill
 * and the poster. The poster is a title card the entries' image loader holds,
 * drawn in the pairing's colours. The two players stand side by side in a row,
 * as the web's Grid of two draws them, without a Grid, whose root the harness
 * would read. No entry is pressed. The failed entries have
 * an empty `src`, or no player.
 */
object VideoPlayerStates : PMStates {
    override val member = "VideoPlayer"

    private const val clip = "https://example.com/walkthrough.mp4"
    private const val poster = "https://example.com/walkthrough-title-card.png"

    private val tracks = listOf(
        PMCaptionTrack(src = "https://example.com/lesson-1.en.vtt", srcLang = "en", label = "English"),
        PMCaptionTrack(src = "https://example.com/lesson-1.de.vtt", srcLang = "de", label = "Deutsch"),
    )

    private val german = PMVideoPlayerMessages(
        play = "Abspielen",
        pause = "Pause",
        replay = "Erneut abspielen",
        scrubber = "Wiedergabeposition",
        position = { elapsed, total -> "$elapsed von $total" },
        volume = "Lautstärke",
        mute = "Stumm",
        captions = "Untertitel",
        fullscreen = "Vollbild",
        loading = "Wird geladen",
        failed = "Das Video konnte nicht geladen werden",
    )

    /** A player that draws nothing and reports nothing, as the JVM has none. */
    private val still = PMVideoEngine { _, _, _ -> }

    /**
     * The title card, 320 by 180 as the web fixture's: the accent ground, a
     * band across its lower third and a square on its left.
     */
    private class TitleCard(private val ground: Color, private val band: Color, private val mark: Color) : Painter() {
        override val intrinsicSize = Size(320f, 180f)

        override fun DrawScope.onDraw() {
            drawRect(ground)
            drawRect(band, topLeft = Offset(0f, size.height * 0.62f), size = Size(size.width, size.height * 0.16f))
            drawRect(mark, topLeft = Offset(size.width * 0.08f, size.height * 0.22f), size = Size(size.height * 0.3f, size.height * 0.3f))
        }
    }

    /** `content` with the still player and a loader that holds the title card. */
    @Composable
    private fun Still(content: @Composable () -> Unit) {
        val colors = PM.theme.colors
        val card = TitleCard(colors.accentBg.color, colors.accentSubtle.color, colors.warningSolid.color)
        CompositionLocalProvider(
            LocalPMVideoEngine provides still,
            LocalPMImageLoader provides PMImageLoader { if (it == poster) card else null },
            content = content,
        )
    }

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry(
                "rest — a walkthrough whose length the app knows",
                expect = mapOf("state" to "", "label" to "Walkthrough: setting up billing"),
            ) {
                Still { PMVideoPlayer(duration = 6.0, label = "Walkthrough: setting up billing", poster = poster, src = clip) }
            },
            PMStateEntry(
                "the file’s own length — no duration passed",
                expect = mapOf("state" to "", "label" to "Screen recording, ticket 4182"),
            ) { Still { PMVideoPlayer(label = "Screen recording, ticket 4182", src = clip) } },
            PMStateEntry(
                "captions — a lesson with captions in two languages",
                expect = mapOf("state" to "", "label" to "Lesson 1: billing"),
            ) {
                Still {
                    PMVideoPlayer(duration = 6.0, label = "Lesson 1: billing", locale = "en-US", poster = poster, src = clip, tracks = tracks)
                }
            },
            PMStateEntry(
                "localized — the captions chosen and the failure’s words in German",
                expect = mapOf("label" to "Lektion 1: Abrechnung"),
            ) {
                Still {
                    PMVideoPlayer(
                        duration = 6.0,
                        label = "Lektion 1: Abrechnung",
                        locale = "de-DE",
                        messages = german,
                        poster = poster,
                        src = clip,
                        tracks = tracks,
                    )
                }
            },
            PMStateEntry("two players — a 4:3 box beside a 16:9 one, one playing at a time") {
                Still {
                    Row(horizontalArrangement = Arrangement.spacedBy(PM.theme.defaultDensity.spacing.s4)) {
                        Box(Modifier.weight(1f)) {
                            PMVideoPlayer(aspectRatio = 4.0 / 3.0, duration = 6.0, label = "Screen recording, ticket 4182", src = clip)
                        }
                        Box(Modifier.weight(1f)) {
                            PMVideoPlayer(duration = 6.0, label = "Walkthrough: invoices", poster = poster, src = clip)
                        }
                    }
                }
            },
            PMStateEntry(
                "failed — no video to load",
                expect = mapOf("state" to "failed", "label" to "Walkthrough: setting up billing"),
            ) {
                Still { PMVideoPlayer(duration = 6.0, label = "Walkthrough: setting up billing", poster = poster, src = "") }
            },
            PMStateEntry("failed — localized", expect = mapOf("state" to "failed", "label" to "Lektion 1: Abrechnung")) {
                Still { PMVideoPlayer(label = "Lektion 1: Abrechnung", locale = "de-DE", messages = german, src = "") }
            },
            PMStateEntry("failed — the app provides no player", expect = mapOf("state" to "failed")) {
                PMVideoPlayer(duration = 6.0, label = "Walkthrough: setting up billing", src = clip)
            },
        )
}
