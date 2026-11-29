// Skeleton (`design/components/skeleton.md`): a placeholder that holds the
// layout while content arrives. Every size is a token: a `text` skeleton is
// exactly the line box of the step it stands in for, so nothing moves when the
// text arrives; `rect` and `circle` take a space step, and `width` is a space
// step, the full width, or a share of the width offered (a quarter, a third, a
// half, two thirds, three quarters). A `rect` with `aspectRatio` in place of
// `size` is as wide as `width` gives and as tall as the ratio gives, as Image's
// box is, so a picture takes its placeholder's place without a jump.
//
// The `shimmer` sweep moves a band of `bg.raised` across the `bg.subtle` fill
// over the temperament's ambient period (a calmer temperament sweeps slower).
// At the `none` temperament, whose period is zero, the fill stays still: the
// placeholder itself is the loading signal.
//
// Unlabelled, it is hidden from accessibility, because a grey box means
// nothing. With `label` it stands for a named region and is one node with that
// name and an indeterminate progress, which TalkBack reads as in progress.

package dev.polymorph.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.hideFromAccessibility
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMTheme

object PMSkeleton : PMSkeletonRendering {
    @Composable
    override fun Render(props: PMSkeletonProps) {
        val theme = PM.theme
        val shape = props.shape ?: PMSkeletonShape.Text
        val space = theme.defaultDensity.spacing
        val step = props.textStep ?: PMSkeletonTextStep.Md
        val side = props.size?.let { space[it] }
        val width: Dp? = props.width?.value?.toIntOrNull()?.let { space[PMSpaceStep.entries[it]] }
        val share = props.width?.let(::share) ?: 1f
        // A rect's ratio holds its box in place of a size step; a size wins.
        val ratio = props.aspectRatio?.takeIf { shape == PMSkeletonShape.Rect && side == null && it > 0 && it.isFinite() }?.toFloat()
        val height = when (shape) {
            PMSkeletonShape.Text -> lineBox(theme, step).dp
            PMSkeletonShape.Rect, PMSkeletonShape.Circle -> side ?: space.s0
        }
        val corner = when (shape) {
            PMSkeletonShape.Text -> theme.radius.detail
            PMSkeletonShape.Rect -> theme.radius.md
            PMSkeletonShape.Circle -> theme.radius.pill
        }
        val attributes = buildMap {
            put("shape", shape.value)
            if (shape == PMSkeletonShape.Text) put("text-step", step.value)
            if (ratio != null) put("ratio", "true")
        }
        val label = props.label
        val base = theme.colors.bgSubtle.color
        val band = theme.colors.bgRaised.color
        val period = theme.defaultMotion.ambient.shimmer

        val across = if (width != null) Modifier.width(width) else Modifier.fillMaxWidth(share)
        val sized = when {
            shape == PMSkeletonShape.Circle -> Modifier.size(height)
            ratio != null -> across.aspectRatio(ratio)
            else -> across.height(height)
        }
        val shimmer = if (period > 0) {
            val phase by rememberInfiniteTransition(label = "shimmer").animateFloat(
                initialValue = 0f,
                targetValue = 1f,
                animationSpec = infiniteRepeatable(tween(period, easing = LinearEasing), RepeatMode.Restart),
                label = "shimmer",
            )
            // A band twice the block's width, from `base` through `band` and
            // back, moving from one width before the block to one width past it.
            Modifier.drawWithContent {
                drawContent()
                val layer = size.width * 2
                val start = layer * 2 * phase - layer
                drawRect(Brush.horizontalGradient(listOf(base, band, base), startX = start, endX = start + layer))
            }
        } else {
            Modifier
        }

        Box(
            Modifier
                .pmMember("Skeleton", attributes)
                .then(
                    if (label != null) {
                        Modifier.clearAndSetSemantics {
                            contentDescription = label
                            progressBarRangeInfo = ProgressBarRangeInfo.Indeterminate
                        }
                    } else {
                        Modifier.semantics { hideFromAccessibility() }
                    },
                )
                .then(sized)
                .clip(theme.rounded(corner))
                .background(base)
                .then(shimmer),
        )
    }

    /** The share of the width offered that a fraction names; a space step and the full width name none. */
    private fun share(width: PMSkeletonWidth): Float? = when (width) {
        PMSkeletonWidth.Quarter -> 1f / 4
        PMSkeletonWidth.Third -> 1f / 3
        PMSkeletonWidth.Half -> 1f / 2
        PMSkeletonWidth.TwoThirds -> 2f / 3
        PMSkeletonWidth.ThreeQuarters -> 3f / 4
        else -> null
    }

    /** A text step's line box. */
    private fun lineBox(theme: PMTheme, step: PMSkeletonTextStep): Float {
        val text = theme.text
        return when (step) {
            PMSkeletonTextStep.Xs -> text.xs
            PMSkeletonTextStep.Sm -> text.sm
            PMSkeletonTextStep.Md -> text.md
            PMSkeletonTextStep.Lg -> text.lg
            PMSkeletonTextStep.Xl -> text.xl
            PMSkeletonTextStep.TextStep2xl -> text.text2xl
            PMSkeletonTextStep.TextStep3xl -> text.text3xl
        }.lineBox
    }
}

/**
 * Skeleton's states, from the spec's States table. The unlabelled shapes are
 * hidden from accessibility, which `hidden` tells the harness.
 */
object SkeletonStates : PMStates {
    override val member = "Skeleton"

    private const val label = "Loading tickets"

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("text default", expect = mapOf("hidden" to "true")) { PMSkeleton() },
            PMStateEntry("text steps", expect = mapOf("hidden" to "true")) {
                PMSkeleton(textStep = PMSkeletonTextStep.TextStep2xl)
            },
            PMStateEntry("rect", expect = mapOf("hidden" to "true")) {
                PMSkeleton(shape = PMSkeletonShape.Rect, size = PMSpaceStep.S8, width = PMSkeletonWidth.Width10)
            },
            PMStateEntry("circle", expect = mapOf("hidden" to "true")) {
                PMSkeleton(shape = PMSkeletonShape.Circle, size = PMSpaceStep.S7)
            },
            PMStateEntry("rect at a ratio", expect = mapOf("shape" to "rect", "ratio" to "true", "label" to "Loading a photograph")) {
                PMSkeleton(aspectRatio = 16.0 / 9.0, label = "Loading a photograph", shape = PMSkeletonShape.Rect)
            },
            PMStateEntry("a line at a share of the width", expect = mapOf("hidden" to "true")) {
                PMSkeleton(width = PMSkeletonWidth.TwoThirds)
            },
            PMStateEntry("labelled region", expect = mapOf("shape" to "text", "label" to label)) {
                PMSkeleton(label = label)
            },
        )
}
