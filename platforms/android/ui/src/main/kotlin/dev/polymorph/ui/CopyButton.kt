// CopyButton (`design/components/copy-button.md`): a Button preset that
// copies a value to the clipboard. Button's ghost/neutral icon-only cell by
// reference (`PMButtonFrame`) in every state, the `copy` glyph at rest. A
// press writes `value` to the clipboard exactly as given (`rememberPMCopy`),
// then for two seconds (`PMSpecDefault.copyFeedbackMs`) the glyph is `confirm`
// in `success.text`, the one status colour this member uses, and the button's
// state description is `copiedLabel`, which TalkBack announces because the
// button is a polite live region; a press in that time copies again and
// restarts it. The swap crossfades over the control duration on the standard
// easing.
//
// With `showLabel` the cell is Button's labelled ghost/neutral cell: the glyph
// and `label` as words, and `copiedLabel` in the words' place while the
// confirmation shows. Both strings are laid out in one Box and the inactive one
// is transparent, so the button keeps one width in both states and nothing
// beside it moves. A labelled CopyButton is for a copy that is the thing the
// reader came to do (a setup prompt, a key shown once).
//
// The button is named by `label`; the frame clears its content's semantics, so
// the drawn words are not read again. There is no `lg`, because a copy control
// is secondary, and no `onCopy`: writing the clipboard is the whole outcome.

package dev.polymorph.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.style.TextOverflow
import kotlinx.coroutines.delay

object PMCopyButton : PMCopyButtonRendering {
    @Composable
    override fun Render(props: PMCopyButtonProps) {
        val theme = PM.theme
        val size = if (props.size == PMCopyButtonSize.Sm) PMControlSize.Sm else PMControlSize.Md
        val disabled = (props.disabled ?: false) || !LocalPMEnabled.current
        val labelled = props.showLabel ?: false
        val metrics = PMControlMetrics(size, theme)
        val copy = rememberPMCopy()
        PMKeepsOwnName(disabled)
        var copied by remember { mutableStateOf(false) }
        var presses by remember { mutableIntStateOf(0) }
        // Each press restarts the confirmation's time.
        LaunchedEffect(presses) {
            if (presses > 0) {
                delay(PMSpecDefault.copyFeedbackMs)
                copied = false
            }
        }
        val motion = theme.defaultMotion
        val confirmed by animateFloatAsState(
            targetValue = if (copied) 1f else 0f,
            animationSpec = motion.easing.standard.tween(motion.duration.control),
            label = "copied",
        )
        val attributes = buildMap {
            put("variant", "ghost")
            put("tone", "neutral")
            put("size", size.value)
            if (!labelled) put("icon-only", "true")
            if (copied) put("state", "copied")
            if (disabled) put("disabled", "true")
        }

        PMButtonFrame(
            appearance = PMButtonAppearance.GhostNeutral,
            size = size,
            name = props.label,
            onClick = {
                copy(props.value)
                copied = true
                presses += 1
            },
            modifier = Modifier
                .pmMember("CopyButton", attributes)
                .semantics { liveRegion = LiveRegionMode.Polite },
            disabled = disabled,
            iconOnly = !labelled,
            value = if (copied) props.copiedLabel else null,
        ) { text ->
            Box(contentAlignment = Alignment.Center) {
                PMIconView(PMIconRole.Copy, size, Modifier.graphicsLayer { alpha = 1f - confirmed }, tint = text)
                PMIconView(PMIconRole.Confirm, size, Modifier.graphicsLayer { alpha = confirmed }, tint = theme.colors.successText.color)
            }
            if (labelled) {
                // One cell for both strings: the wider sets the width in both states.
                Box(Modifier.weight(1f, fill = false), contentAlignment = Alignment.CenterStart) {
                    PMCopyWords(props.label, metrics.label.textStyle, text, Modifier.graphicsLayer { alpha = 1f - confirmed })
                    PMCopyWords(props.copiedLabel, metrics.label.textStyle, text, Modifier.graphicsLayer { alpha = confirmed })
                }
            }
        }
    }
}

/** One of a labelled CopyButton's two strings: one line, cut with an ellipsis, as Button's label. */
@Composable
private fun PMCopyWords(words: String, style: TextStyle, color: Color, modifier: Modifier) {
    Text(text = words, style = style, color = color, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = modifier)
}

/**
 * CopyButton's states, from the spec's States table. The copied state follows
 * a press, so it has no entry, as on the web.
 */
object CopyButtonStates : PMStates {
    override val member = "CopyButton"

    private const val command = "pnpm add @polymorph/react-ui"
    private const val label = "Copy install command"
    private const val copied = "Copied"
    private const val prompt = "Set up a new project with the polymorph CLI and explain each step."

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("rest", expect = mapOf("size" to "md", "icon-only" to "true", "label" to label)) {
                PMCopyButton(copiedLabel = copied, label = label, value = command)
            },
            PMStateEntry("sm", expect = mapOf("size" to "sm")) {
                PMCopyButton(copiedLabel = copied, label = label, size = PMCopyButtonSize.Sm, value = command)
            },
            PMStateEntry("disabled", expect = mapOf("disabled" to "true")) {
                PMCopyButton(copiedLabel = copied, disabled = true, label = label, value = command)
            },
            PMStateEntry("labelled", expect = mapOf("size" to "md", "label" to "Copy prompt")) {
                PMCopyButton(copiedLabel = copied, label = "Copy prompt", showLabel = true, value = prompt)
            },
        )
}
