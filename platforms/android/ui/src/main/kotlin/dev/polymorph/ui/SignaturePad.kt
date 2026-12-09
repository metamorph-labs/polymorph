// SignaturePad (`design/components/signature-pad.md`): a field a person signs
// with a finger or a pen. Its value is the strokes, never a picture: each
// stroke a list of points in units of the pad's height, so a signature drawn
// here draws the same on the web, and the reverse.
//
// The surface is Input's container (`pmFieldBox`): the surface fill, the field
// border, the seat, the control radius and the focus ring, with the border's
// hover, invalid and disabled states. It keeps the shape `size` gives it at
// every width, and its width stops at the recipe's `space-10 × 6`. A line
// inset `space-5` from the sides and the foot carries the `edit` mark at its
// start and, while the pad is empty, the hint. Undo and Clear are ghost
// neutral Buttons under it, at its end, and are not drawn when `readOnly`.
//
// The first pointer down on the surface draws, and every other pointer that
// lands while it is down draws nothing, so a palm or a second finger leaves no
// mark; a mouse draws with its primary button only. The surface consumes the
// stroke's moves, so a scrolling column around the pad does not scroll while
// a stroke is drawn, and a touch beside the pad scrolls it. Every position the
// pointer passed since the last frame is a sample (`historical`), so a fast
// stroke keeps its curve, and a sample past the pad's edge is held to the
// edge. A stylus's pressure is the weight; otherwise a slow hand draws heavier
// than a fast one. The stroke ends when the pointer lifts or leaves the
// gesture, and is kept either way. The ink follows the hand and is never
// animated.
//
// How a stroke is recorded and drawn is the engine's (`signature.ts`, ported
// as `SignatureGeometry`, its numbers `PMRecipe`'s): a sample nearer the last
// point than the least step is skipped, and each stroke is the outline of a
// line whose width follows its points' weights, each side a quadratic curve
// through the midpoints of its offsets and each end a half circle; a tap is a
// dot. Each stroke is filled on its own, as the web draws one path a stroke.
// The ink is `text.primary`, `text.secondary` when read-only and
// `text.disabled` when disabled, and is never mirrored in a right-to-left
// layout, which mirrors the line's mark and hint.
//
// TalkBack reads the surface as one image named by `label` or its FormField's
// label, its state `messages.signed` or `messages.empty`, with the field's
// error while it is invalid; a polite announcement says each change between
// the two. It offers no way to draw, as on the web: a person who cannot draw
// clears the pad with Clear, and the product offers another way to sign. The
// surface takes focus unless disabled, and Undo or Clear that empties the pad
// moves focus to it. `name`, `id` and the `aria-*by` ids have no Compose
// counterpart.

package dev.polymorph.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.focusable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.input.pointer.PointerType
import androidx.compose.ui.input.pointer.isPrimaryPressed
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.disabled
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextOverflow
import kotlin.math.PI
import kotlin.math.atan2
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToLong

object PMSignaturePad : PMSignaturePadRendering {
    @Composable
    override fun Render(props: PMSignaturePadProps) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val facts = pmFieldFacts(null, null, props.disabled, props.invalid, props.readOnly)
        val name = facts.name ?: props.label
        val say = props.messages ?: PMSpecDefault.strings.signaturePadMessages
        val shape = props.size ?: PMControlSize.Md
        val aspect = SignatureGeometry.aspect(shape)
        val locked = facts.disabled || facts.readOnly

        var own by remember { mutableStateOf(props.defaultValue ?: emptyList()) }
        var draft by remember { mutableStateOf<SignatureDraft?>(null) }
        val strokes = props.value ?: own
        val signed = strokes.isNotEmpty()
        val drawn = draft?.let { strokes + it.stroke } ?: strokes
        val view = SignatureGeometry.view(drawn, aspect)
        val status = if (signed) say.signed else say.empty

        val change: (List<PMSignatureStroke>) -> Unit = { next ->
            own = next
            props.onChange?.invoke(next)
        }
        val focus = remember { FocusRequester() }
        val interaction = remember { MutableInteractionSource() }
        val focused by interaction.collectIsFocusedAsState()
        val hovered by interaction.collectIsHoveredAsState()
        // The gesture reads these as they are when each sample arrives, so it is not restarted
        // when a stroke ends and changes them.
        val latestStrokes by rememberUpdatedState(strokes)
        val latestView by rememberUpdatedState(view)
        val latestChange by rememberUpdatedState(change)

        val ink = when {
            facts.disabled -> colors.textDisabled
            facts.readOnly -> colors.textSecondary
            else -> colors.textPrimary
        }.color
        val attributes = buildMap {
            put("size", shape.value)
            if (signed) put("signed", "true")
            if (facts.disabled) put("disabled", "true")
            if (facts.readOnly) put("readonly", "true")
            if (facts.invalid) put("invalid", "true")
        }

        Column(
            Modifier
                .pmMember("SignaturePad", attributes)
                .widthIn(max = space.s10 * PMRecipe.signaturePadWidth)
                .fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(space.s2),
            horizontalAlignment = Alignment.End,
        ) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .aspectRatio(aspect.toFloat())
                    .pmFieldBox(
                        invalid = facts.invalid,
                        disabled = facts.disabled,
                        readOnly = facts.readOnly,
                        focused = focused,
                        hovered = hovered,
                    )
                    .clip(theme.rounded(theme.radius.control))
                    .hoverable(interaction)
                    .focusRequester(focus)
                    .focusable(enabled = !facts.disabled, interactionSource = interaction)
                    .pointerInput(locked) {
                        if (locked) return@pointerInput
                        awaitEachGesture {
                            val down = awaitFirstDown(requireUnconsumed = false)
                            if (down.type == PointerType.Mouse && !currentEvent.buttons.isPrimaryPressed) {
                                return@awaitEachGesture
                            }
                            val box = this.size
                            fun sample(at: Offset, time: Long, pressure: Float?) = SignatureGeometry.sample(
                                at.x / box.width,
                                at.y / box.height,
                                time.toDouble(),
                                pressure?.toDouble(),
                                latestView,
                            )
                            val pen = down.type == PointerType.Stylus
                            fun pressureOf(value: Float) = if (pen && value > 0f) value else null
                            var stroke = SignatureGeometry.extend(
                                null,
                                sample(down.position, down.uptimeMillis, pressureOf(down.pressure)),
                            )
                            draft = stroke
                            down.consume()
                            while (true) {
                                val event = awaitPointerEvent()
                                val moved = event.changes.firstOrNull { it.id == down.id } ?: break
                                for (passed in moved.historical) {
                                    stroke = SignatureGeometry.extend(
                                        stroke,
                                        sample(passed.position, passed.uptimeMillis, pressureOf(moved.pressure)),
                                    )
                                }
                                stroke = SignatureGeometry.extend(
                                    stroke,
                                    sample(moved.position, moved.uptimeMillis, pressureOf(moved.pressure)),
                                )
                                draft = stroke
                                moved.consume()
                                if (!moved.pressed) break
                            }
                            draft = null
                            latestChange(latestStrokes + stroke.stroke)
                        }
                    }
                    .pmFieldError(facts)
                    // The surface's name and state; the line, the mark, the hint and the ink are paint.
                    .clearAndSetSemantics {
                        contentDescription = name
                        stateDescription = status
                        role = Role.Image
                        if (facts.disabled) disabled()
                    },
            ) {
                Baseline(if (signed || draft != null) null else say.hint, facts.disabled)
                Canvas(Modifier.matchParentSize()) {
                    if (view.width <= 0.0) return@Canvas
                    val scale = size.width / view.width.toFloat()
                    // One fill a stroke, as the web draws one path a stroke: a stroke that crosses
                    // another never cancels its ink.
                    for (stroke in drawn) drawPath(SignatureGeometry.outline(stroke.points, scale), ink)
                }
            }
            PMAnnouncement(status)
            if (!facts.readOnly) {
                Row(horizontalArrangement = Arrangement.spacedBy(space.s1)) {
                    PMButton(
                        label = say.undo,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        disabled = facts.disabled || !signed,
                        onClick = {
                            val next = strokes.dropLast(1)
                            change(next)
                            // The Button has just become disabled, so the emptied pad takes focus.
                            if (next.isEmpty()) focus.requestFocus()
                        },
                    )
                    PMButton(
                        label = say.clear,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        disabled = facts.disabled || !signed,
                        onClick = {
                            change(emptyList())
                            focus.requestFocus()
                        },
                    )
                }
            }
        }
    }

    /** The line the signature goes on: the mark at its start and, while the pad is empty, the hint after it. */
    @Composable
    private fun BoxScope.Baseline(hint: String?, disabled: Boolean) {
        val theme = PM.theme
        val colors = theme.colors
        val space = theme.defaultDensity.spacing
        val mark = (if (disabled) colors.textDisabled else colors.textMuted).color
        val line = (if (disabled) colors.borderSubtle else colors.borderDefault).color
        Row(
            Modifier
                .align(Alignment.BottomStart)
                .fillMaxWidth()
                .padding(start = space.s5, end = space.s5, bottom = space.s5)
                .drawBehind {
                    val width = PMGeometry.hairline.toPx()
                    drawRect(line, Offset(0f, size.height - width), Size(size.width, width))
                }
                .padding(bottom = space.s1),
            horizontalArrangement = Arrangement.spacedBy(space.s2),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            PMIconView(PMIconRole.Edit, PMControlSize.Sm, tint = mark)
            if (hint != null) {
                Text(
                    text = hint,
                    style = theme.text.sm.textStyle,
                    color = mark,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Clip,
                )
            }
        }
    }
}

/** A stroke being drawn: the stroke so far, and the time of its last sample in milliseconds. */
internal class SignatureDraft(val stroke: PMSignatureStroke, val time: Double)

/** The box the ink is drawn in, in units of the pad's height. */
internal class SignatureView(val width: Double, val height: Double)

/** One pointer sample in the value's units. `pressure` is null where no pen reports one. */
internal class SignatureSample(val x: Double, val y: Double, val time: Double, val pressure: Double?)

/**
 * The engine's signature conventions (`packages/engine/src/conventions/signature.ts`), ported: the
 * pad's shapes, the box the ink is drawn in, how a sample becomes a point, and the outline a stroke
 * is filled as.
 */
internal object SignatureGeometry {
    /** Width over height for each size. */
    fun aspect(size: PMControlSize): Double = when (size) {
        PMControlSize.Sm -> PMRecipe.signatureAspectSm
        PMControlSize.Md -> PMRecipe.signatureAspectMd
        PMControlSize.Lg -> PMRecipe.signatureAspectLg
    }.toDouble()

    /**
     * The box the ink is drawn in: the pad's own shape, widened only when the value holds ink past
     * its right or bottom edge, so a value drawn on a wider pad is shown whole and smaller.
     */
    fun view(strokes: List<PMSignatureStroke>, aspect: Double): SignatureView {
        var right = 0.0
        var bottom = 0.0
        for (stroke in strokes) {
            for (point in stroke.points) {
                right = max(right, point.x)
                bottom = max(bottom, point.y)
            }
        }
        val spare = if (right > aspect || bottom > 1.0) PMRecipe.signatureInk.toDouble() else 0.0
        val width = maxOf(aspect, right + spare, (bottom + spare) * aspect)
        return SignatureView(width, width / aspect)
    }

    /** A pointer at a share of the pad's width and height, in the units of `view`, held to its edges. */
    fun sample(across: Float, down: Float, time: Double, pressure: Double?, view: SignatureView): SignatureSample =
        SignatureSample(
            x = (across * view.width).coerceIn(0.0, view.width),
            y = (down * view.height).coerceIn(0.0, view.height),
            time = time,
            pressure = pressure,
        )

    /**
     * Adds one sample to a stroke, or starts one from it. A sample too near the last point is
     * skipped, and the time is kept from the last point drawn, so the speed is measured over the
     * distance drawn. Coordinates keep four decimal places and weights two.
     */
    fun extend(draft: SignatureDraft?, sample: SignatureSample): SignatureDraft {
        val x = rounded(sample.x, 4)
        val y = rounded(sample.y, 4)
        val last = draft?.stroke?.points?.lastOrNull()
        if (draft == null || last == null) {
            val weight = rounded(sample.pressure ?: PMRecipe.signatureRestWeight.toDouble(), 2)
            return SignatureDraft(PMSignatureStroke(listOf(PMSignaturePoint(x, y, weight))), sample.time)
        }
        val distance = hypot(x - last.x, y - last.y)
        if (distance < PMRecipe.signatureMinStep.toDouble()) return draft
        val speed = distance / max(1.0, sample.time - draft.time)
        val target = sample.pressure ?: (1.0 - speed / PMRecipe.signatureFast.toDouble()).coerceIn(0.0, 1.0)
        val keep = PMRecipe.signatureKeep.toDouble()
        val weight = rounded(last.weight * keep + target * (1.0 - keep), 2)
        return SignatureDraft(PMSignatureStroke(draft.stroke.points + PMSignaturePoint(x, y, weight)), sample.time)
    }

    /** Half the line's width at a point, in units of the pad's height. */
    fun radius(point: PMSignaturePoint): Double =
        PMRecipe.signatureInk.toDouble() / 2.0 *
            (PMRecipe.signatureThin.toDouble() + PMRecipe.signatureSpread.toDouble() * point.weight.coerceIn(0.0, 1.0))

    /**
     * A stroke's ink, `scale` pixels to a unit: the outline of a line whose width follows each
     * point's weight, each side a quadratic curve through the midpoints of its offsets and each end
     * a half circle. One point is a dot.
     */
    fun outline(points: List<PMSignaturePoint>, scale: Float): Path {
        val path = Path()
        val first = points.firstOrNull() ?: return path
        fun at(x: Double, y: Double) = Offset((x * scale).toFloat(), (y * scale).toFloat())
        if (points.size == 1) {
            path.addOval(Rect(at(first.x, first.y), (radius(first) * scale).toFloat()))
            return path
        }

        val left = ArrayList<Offset>(points.size)
        val right = ArrayList<Offset>(points.size)
        val radii = ArrayList<Float>(points.size)
        val angles = ArrayList<Double>(points.size)
        var tx = 1.0
        var ty = 0.0
        for (index in points.indices) {
            val point = points[index]
            val before = points[max(0, index - 1)]
            val after = points[min(points.size - 1, index + 1)]
            val dx = after.x - before.x
            val dy = after.y - before.y
            val length = hypot(dx, dy)
            // A point whose neighbours coincide keeps the direction the line had.
            if (length > 0.0) {
                tx = dx / length
                ty = dy / length
            }
            val r = radius(point)
            radii += (r * scale).toFloat()
            left += at(point.x - ty * r, point.y + tx * r)
            right += at(point.x + ty * r, point.y - tx * r)
            angles += atan2(ty, tx)
        }

        val last = points.last()
        path.moveTo(left.first().x, left.first().y)
        side(path, left)
        // Each cap is a half circle around the end it closes, from one side's offset to the
        // other's, turning away from the line.
        cap(path, at(last.x, last.y), radii.last(), angles.last() + PI / 2)
        side(path, right.asReversed())
        cap(path, at(first.x, first.y), radii.first(), angles.first() - PI / 2)
        path.close()
        return path
    }

    /** One side of a line, from the point after the current one to its end. */
    private fun side(path: Path, offsets: List<Offset>) {
        for (index in 1 until offsets.size - 1) {
            val control = offsets[index]
            val next = offsets[index + 1]
            path.quadraticTo(control.x, control.y, (control.x + next.x) / 2f, (control.y + next.y) / 2f)
        }
        val end = offsets.last()
        path.lineTo(end.x, end.y)
    }

    /** A half circle around `centre`, from `start` radians, turning back by half a turn. */
    private fun cap(path: Path, centre: Offset, radius: Float, start: Double) {
        path.arcToRad(Rect(centre, radius), start.toFloat(), (-PI).toFloat(), false)
    }

    private fun rounded(value: Double, places: Int): Double {
        val factor = 10.0.pow(places)
        return (value * factor).roundToLong() / factor
    }
}

/**
 * SignaturePad's states, from the spec's States table. The focused state is the surface's
 * keyboard focus, which no prop reaches.
 */
object SignaturePadStates : PMStates {
    override val member = "SignaturePad"

    /** A signature as the pad records it, the web fixture's: a running line of loops, a stroke under it and a dot. */
    private val signature = listOf(
        stroke(
            0.28, 0.32, 0.5, 0.259, 0.366, 0.35, 0.249, 0.458, 0.24, 0.259, 0.574, 0.17,
            0.292, 0.689, 0.12, 0.35, 0.783, 0.14, 0.426, 0.839, 0.23, 0.512, 0.85, 0.33,
            0.597, 0.816, 0.41, 0.668, 0.747, 0.47, 0.72, 0.659, 0.52, 0.746, 0.57, 0.57,
            0.75, 0.497, 0.63, 0.736, 0.455, 0.7, 0.713, 0.451, 0.77, 0.694, 0.484, 0.81,
            0.689, 0.548, 0.82, 0.706, 0.629, 0.81, 0.746, 0.711, 0.8, 0.81, 0.777, 0.8,
            0.89, 0.815, 0.8, 0.977, 0.818, 0.8, 1.059, 0.785, 0.8, 1.125, 0.725, 0.8,
            1.17, 0.65, 0.8, 1.189, 0.576, 0.81, 1.187, 0.517, 0.83, 1.169, 0.487, 0.86,
            1.147, 0.492, 0.89, 1.131, 0.529, 0.9, 1.131, 0.593, 0.89, 1.154, 0.67, 0.87,
            1.202, 0.744, 0.85, 1.272, 0.8, 0.83, 1.355, 0.828, 0.81, 1.441, 0.822, 0.8,
            1.519, 0.783, 0.78, 1.58, 0.72, 0.76, 1.618, 0.646, 0.75, 1.631, 0.577, 0.75,
            1.623, 0.526, 0.76, 1.603, 0.506, 0.79, 1.581, 0.519, 0.81, 1.569, 0.565, 0.78,
            1.575, 0.632, 0.7, 1.605, 0.709, 0.56, 1.66, 0.778, 0.39, 1.734, 0.827, 0.27,
            1.819, 0.845, 0.19,
        ),
        stroke(
            0.2, 0.86, 0.5, 0.39, 0.835, 0.35, 0.58, 0.811, 0.28, 0.77, 0.789, 0.33,
            0.96, 0.772, 0.4, 1.15, 0.76, 0.46, 1.34, 0.752, 0.5, 1.53, 0.75, 0.52,
            1.72, 0.751, 0.49, 1.91, 0.754, 0.38, 2.1, 0.76, 0.27,
        ),
        stroke(1.93, 0.36, 0.5),
    )

    /** A stroke from its points' x, y and weight, three numbers a point. */
    private fun stroke(vararg numbers: Double) = PMSignatureStroke(
        numbers.toList().chunked(3).map { (x, y, weight) -> PMSignaturePoint(x, y, weight) },
    )

    private val german = PMSignaturePadMessages(
        clear = "Löschen",
        undo = "Rückgängig",
        hint = "Hier unterschreiben",
        empty = "Nicht unterschrieben",
        signed = "Unterschrieben",
    )

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("empty — ready to sign", expect = mapOf("size" to "md", "signed" to "", "contains" to "Button")) {
                PMSignaturePad(label = "Signature")
            },
            PMStateEntry("signed — a signature drawn", expect = mapOf("signed" to "true")) {
                PMSignaturePad(label = "Signature", defaultValue = signature)
            },
            PMStateEntry("small — the shape a dense form takes", expect = mapOf("size" to "sm")) {
                PMSignaturePad(label = "Signature", size = PMControlSize.Sm)
            },
            PMStateEntry(
                "large — a pad handed to the person who signs",
                expect = mapOf("size" to "lg", "signed" to "true"),
            ) {
                PMSignaturePad(label = "Signature", defaultValue = signature, size = PMControlSize.Lg)
            },
            PMStateEntry("disabled", expect = mapOf("disabled" to "true", "signed" to "true")) {
                PMSignaturePad(label = "Signature", defaultValue = signature, disabled = true)
            },
            PMStateEntry(
                "read-only — a signature already given",
                expect = mapOf("readonly" to "true", "signed" to "true"),
            ) {
                PMSignaturePad(label = "Signature", defaultValue = signature, readOnly = true)
            },
            PMStateEntry("invalid — still to sign", expect = mapOf("invalid" to "true", "signed" to "")) {
                PMSignaturePad(label = "Signature", invalid = true)
            },
            PMStateEntry("localized — the words in German", expect = mapOf("signed" to "")) {
                PMSignaturePad(label = "Unterschrift", messages = german)
            },
            PMStateEntry("in a FormField, in error", expect = mapOf("invalid" to "true")) {
                // The context a FormField hands its control, so the entry's root is the pad.
                CompositionLocalProvider(
                    LocalPMField provides PMFieldContext(
                        label = "Signature",
                        error = "Sign to accept the delivery.",
                        required = false,
                        invalid = true,
                    ),
                ) { PMSignaturePad(label = "Signature") }
            },
        )
}
