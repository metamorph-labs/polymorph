// NumberInput (`design/components/number-input.md`): a field that holds,
// formats and steps a number. Input's container in every state
// (`pmFieldBox`), at Input's sizes and padding, with Input's affixes and, at
// its trailing end, the stepper pair: step down, then step up, each drawn the
// small control height wide and the field's height tall, touching, in the
// embedded-button recipe (`PMEmbeddedButton`). Each stepper sits in a slot
// the hit target wide, so their touch areas meet where they touch and do not
// overlap, and the pair takes two hit targets of the field's width, the
// Android measure `number-input.md` records. A stepper that cannot move, at
// `min` or `max`, is disabled and dimmed while the other keeps working. The
// pair sits inside the field's end padding, as the recipe and Input's clear
// button place an embedded control; the SwiftUI member sets it flush against
// the edge.
//
// Typing is a draft; the value is committed when the field loses focus, on the
// keyboard's action key, and when a Button or ProviderButton is pressed, before
// the press's own action, because a tap moves no focus (`PMEditing`), as the
// web commits on blur and Enter: the typed number is clamped to `min` and
// `max`, an empty field commits null, and text that does not read as a number
// restores the last committed value, so `onChange` only ever reports a number
// or null. The steppers snap to `step` (1, or 0.01 for a percent) and commit as
// they fire; an empty field steps to `min`, or to zero. `onBlur` fires after
// the commit. With a hardware keyboard, the up and down arrows step and Home
// and End go to `min` and `max`. TalkBack steps the field with its custom
// actions, named as the steppers are, by `messages` or else "Increase" and
// "Decrease"; the steppers are buttons TalkBack reaches and the keyboard's
// focus order leaves out, as the web leaves them out of the Tab order.
//
// `format` formats the shown text: `decimal` (up to three fraction digits),
// `percent` (the ratio multiplied by 100, whole by default) or `currency` in
// its ISO 4217 code (two fraction digits, none for the yen and the won),
// written as `currencyDisplay` says: for `symbol` the symbol of the dollar,
// euro, pound, yen, rupee and won, else the code; for `narrowSymbol` the
// narrow symbol the charts write; for `code` the code; and for `name` the code
// too, because the class library has no plural currency names, as the charts
// write it. `maximumFractionDigits` caps the fraction. Compose's common code has no
// locale-aware number formatter, so the text follows the English conventions,
// `,` between thousands and `.` before the fraction, in every locale: the
// locale's own separators are not honoured. Reading typed or pasted text takes
// the last `.` or `,` as the decimal point when the text has both, and a lone
// `,` as one unless three digits follow it, so `1,234.50` and `1.234,50` both
// read as 1234.5; every other separator and character but the digits and the
// sign is dropped. A currency's marks are taken out first (its symbol, narrow
// symbol and code), so a mark written with a `.`, such as "kr.", is not read
// as a separator.
//
// `locale` (a BCP 47 tag) writes and reads the text in that locale instead
// (`number-input.md`, "`locale` on iOS and Android"): the text is the
// platform's number format for the tag, as a chart's (`PMChartText`), so
// `de-DE` writes 184000 dollars as "184.000 $"; and typed text is read with
// the tag's own marks: its digits, its decimal mark once, its grouping mark
// only before the decimal mark, and its minus sign before the figure, the rest
// dropped after the currency's marks are taken out. The text the field wrote therefore reads
// back as the number it showed, and "1.5" in German is fifteen. Text with a
// second decimal mark, or a grouping mark after it, restores the committed
// value. Without `locale` the field writes English and reads either way, as
// above.
//
// `readOnly` shows the formatted value, selectable, with no steppers, because
// a value that cannot be edited cannot be stepped; a disabled field keeps its
// steppers, disabled, so the frame keeps its shape. Not honoured: the held
// stepper's repeat, which needs a repeat rate no token holds; `name`, `id`,
// `ariaRequired` and the `aria-describedby`/`aria-labelledby` ids, which have
// no Compose counterpart; and the phone's focus-zoom floor, a browser
// behaviour.

package dev.polymorph.ui

import androidx.compose.foundation.hoverable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsFocusedAsState
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.semantics.CustomAccessibilityAction
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.customActions
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import dev.polymorph.tokens.PMTextStyle
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.round

object PMNumberInput : PMNumberInputRendering {
    @Composable
    override fun Render(props: PMNumberInputProps) {
        val theme = PM.theme
        val colors = theme.colors
        val strings = PMSpecDefault.strings
        val size = props.size ?: PMControlSize.Md
        val metrics = PMControlMetrics(size, theme)
        val facts = pmFieldFacts(props.ariaLabel, props.placeholder, props.disabled, props.invalid, props.readOnly)
        val numbers = remember(props.min, props.max, props.step, props.format, props.locale) {
            NumberRules(props.min, props.max, props.step, props.format, props.locale)
        }

        var own by remember { mutableStateOf(props.defaultValue) }
        // The controlled `value` when given (null inside it is the empty
        // field), otherwise the field's own.
        val value = props.value.or(own)
        // The text being typed, or null while the field shows the committed value.
        var draft by remember { mutableStateOf<String?>(null) }
        val shown = draft ?: value?.let { numbers.format(it) } ?: ""

        fun commit(next: Double?) {
            draft = null
            if (next != value) {
                own = next
                props.onChange?.invoke(next)
            }
        }
        // The draft read as a number, or the committed value while there is none.
        fun current(): Double? = when (val read = draft?.let { numbers.read(it) }) {
            is NumberRead.Number -> numbers.clamp(read.value)
            NumberRead.Empty -> null
            NumberRead.Unreadable, null -> value
        }
        fun commitDraft() {
            val text = draft ?: return
            when (val read = numbers.read(text)) {
                NumberRead.Empty -> commit(null)
                is NumberRead.Number -> commit(numbers.clamp(read.value))
                // Text that is not a number restores the last committed value.
                NumberRead.Unreadable -> draft = null
            }
        }
        // A press of a Button commits the number being typed before its action.
        PMHoldsCommit(draft != null) { commitDraft() }
        val live = !facts.disabled && !facts.readOnly
        fun stepBy(direction: Int) {
            if (live) commit(numbers.stepped(current(), direction))
        }
        val canDown = numbers.canStep(current(), -1)
        val canUp = numbers.canStep(current(), 1)

        val interaction = remember { MutableInteractionSource() }
        val focused by interaction.collectIsFocusedAsState()
        val hovered by interaction.collectIsHoveredAsState()
        val submit = LocalPMSubmitAction.current
        val step = metrics.text.textStyle.tabular(theme)
        val affix = (if (facts.disabled) colors.textDisabled else colors.textMuted).color
        val attributes = buildMap {
            put("size", size.value)
            if (facts.invalid) put("invalid", "true")
            if (facts.disabled) put("disabled", "true")
            if (facts.readOnly) put("readonly", "true")
        }
        // The app's names for the steppers, or the strings catalogue's.
        val increase = props.messages?.increment ?: strings.numberInputIncrement
        val decrease = props.messages?.decrement ?: strings.numberInputDecrement

        BasicTextField(
            value = shown,
            onValueChange = { draft = it },
            modifier = Modifier
                .pmMember("NumberInput", attributes)
                .pmFieldError(facts)
                .semantics {
                    if (live) {
                        customActions = listOf(
                            CustomAccessibilityAction(increase) { stepBy(1); true },
                            CustomAccessibilityAction(decrease) { stepBy(-1); true },
                        )
                    }
                }
                .fillMaxWidth()
                .pmHitTarget()
                .hoverable(interaction)
                .pmFocusEvents(props.onFocus) {
                    // The commit settles first, so touched validation reads the committed number.
                    commitDraft()
                    props.onBlur?.invoke()
                }
                .onPreviewKeyEvent { event ->
                    if (event.type != KeyEventType.KeyDown || !live) return@onPreviewKeyEvent false
                    when (event.key) {
                        Key.DirectionUp -> { stepBy(1); true }
                        Key.DirectionDown -> { stepBy(-1); true }
                        Key.MoveHome -> props.min?.let { commit(it); true } ?: false
                        Key.MoveEnd -> props.max?.let { commit(it); true } ?: false
                        else -> false
                    }
                },
            enabled = !facts.disabled,
            readOnly = facts.readOnly,
            textStyle = step.copy(color = facts.textColor),
            keyboardOptions = KeyboardOptions(
                autoCorrectEnabled = false,
                keyboardType = KeyboardType.Decimal,
                imeAction = ImeAction.Done,
            ),
            // Compose hides the keyboard on Done only for a field with no
            // handler, so a field with nothing to submit runs that default.
            keyboardActions = KeyboardActions(onDone = {
                commitDraft()
                if (submit != null) submit() else defaultKeyboardAction(ImeAction.Done)
            }),
            singleLine = true,
            interactionSource = interaction,
            cursorBrush = SolidColor(colors.accentText.color),
            decorationBox = { text ->
                Row(
                    modifier = Modifier
                        .pmFieldBox(
                            invalid = facts.invalid,
                            disabled = facts.disabled,
                            readOnly = facts.readOnly,
                            focused = focused,
                            hovered = hovered,
                        )
                        .heightIn(min = metrics.height)
                        .padding(horizontal = metrics.padding),
                    horizontalArrangement = Arrangement.spacedBy(metrics.gap),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    props.prefix?.let { Affix(it, metrics.text, affix) }
                    Box(Modifier.weight(1f).pmFieldName(facts.name), contentAlignment = Alignment.CenterStart) {
                        if (shown.isEmpty()) props.placeholder?.let { PMFieldPlaceholder(it, step) }
                        text()
                    }
                    props.suffix?.let { Affix(it, metrics.text, affix) }
                    if (!facts.readOnly) {
                        // Step down, then step up: the number line in the reading direction.
                        Row {
                            Stepper(PMIconRole.Down, decrease, size, metrics, !facts.disabled && canDown, Alignment.CenterEnd) { stepBy(-1) }
                            Stepper(PMIconRole.Up, increase, size, metrics, !facts.disabled && canUp, Alignment.CenterStart) { stepBy(1) }
                        }
                    }
                }
            },
        )
    }

    /**
     * One stepper: the embedded button, the small control height wide, out of
     * the keyboard's focus order, drawn at `alignment` in its hit-target slot.
     * The pair's buttons are drawn at the slots' facing ends, so they touch as
     * the recipe draws them and each slot's spare width lies on its outer side.
     */
    @Composable
    private fun Stepper(
        glyph: PMIconRole,
        label: String,
        size: PMControlSize,
        metrics: PMControlMetrics,
        enabled: Boolean,
        alignment: Alignment,
        onClick: () -> Unit,
    ) {
        PMEmbeddedButton(
            label = label,
            width = PM.theme.defaultDensity.controlHeight.sm.dp,
            height = metrics.height,
            onClick = onClick,
            enabled = enabled,
            keyboardFocusable = false,
            alignment = alignment,
        ) { tint -> PMIconView(glyph, size, tint = tint) }
    }

    /** A prefix or suffix: adornment strength, never part of the value, and not spoken. */
    @Composable
    private fun Affix(text: String, step: PMTextStyle, color: Color) {
        Text(
            text = text,
            style = step.textStyle,
            color = color,
            maxLines = 1,
            softWrap = false,
            modifier = Modifier.clearAndSetSemantics {},
        )
    }
}

/** What typed text reads as: nothing, a number, or text that is not a number. */
private sealed interface NumberRead {
    data object Empty : NumberRead
    data class Number(val value: Double) : NumberRead
    data object Unreadable : NumberRead
}

/**
 * NumberInput's arithmetic and text: the limits, the step, and the format,
 * written out because Compose's common code has no number formatter, or, in a
 * `locale`, the platform's number format for it (`PMChartText`).
 */
private class NumberRules(
    private val lowest: Double?,
    private val highest: Double?,
    step: Double?,
    private val format: PMNumberFormat?,
    locale: String?,
) {
    private val style = format?.style ?: PMNumberFormatStyle.Decimal
    private val code = format?.currency?.uppercase().orEmpty()

    /** The locale's formatter and marks, when the field has a `locale`. */
    private val localeText = locale?.let { PMChartText(it, PMSpecDefault.chartMessages) }
    private val figures = locale?.let(::PMNumberMarks)

    /** The field's format as a chart's, which the locale's formatter writes. */
    private val valueFormat = PMValueFormat(
        style = when (style) {
            PMNumberFormatStyle.Decimal -> PMValueFormatStyle.Decimal
            PMNumberFormatStyle.Percent -> PMValueFormatStyle.Percent
            PMNumberFormatStyle.Currency -> PMValueFormatStyle.Currency
        },
        currency = format?.currency,
        currencyDisplay = when (format?.currencyDisplay) {
            PMNumberFormatCurrencyDisplay.Symbol -> PMValueFormatCurrencyDisplay.Symbol
            PMNumberFormatCurrencyDisplay.NarrowSymbol -> PMValueFormatCurrencyDisplay.NarrowSymbol
            PMNumberFormatCurrencyDisplay.Code -> PMValueFormatCurrencyDisplay.Code
            PMNumberFormatCurrencyDisplay.Name -> PMValueFormatCurrencyDisplay.Name
            null -> null
        },
        maximumFractionDigits = format?.maximumFractionDigits,
    )

    /** How the field writes its currency, spaced from the digits when it ends in a letter. */
    private val mark: String = when (format?.currencyDisplay) {
        PMNumberFormatCurrencyDisplay.NarrowSymbol -> PMChartText.narrowSymbol(code)
        PMNumberFormatCurrencyDisplay.Code, PMNumberFormatCurrencyDisplay.Name -> code
        PMNumberFormatCurrencyDisplay.Symbol, null -> SYMBOLS[code] ?: code
    }.let { if (it.lastOrNull()?.isLetter() == true) it + NO_BREAK else it }

    /** Every way the field writes its currency, the longest first, which a typed figure may carry. */
    private val marks: List<String> = listOfNotNull(SYMBOLS[code], PMChartText.narrowSymbol(code), code)
        .filter { it.isNotEmpty() }
        .distinct()
        .sortedByDescending { it.length }

    /** The step: as given, else 0.01 for a percent, which is a ratio, else 1. */
    val step: Double = step?.takeIf { it > 0 } ?: if (style == PMNumberFormatStyle.Percent) PERCENT_STEP else 1.0

    /** `number` within the limits. */
    fun clamp(number: Double): Double =
        min(highest ?: Double.POSITIVE_INFINITY, max(lowest ?: Double.NEGATIVE_INFINITY, number))

    /**
     * The value a stepper gives from `base` in `direction`: the next multiple
     * of the step that way, then clamped. A value on the step moves a whole
     * step; one between steps snaps to the next. An empty field steps to
     * `min`, or to zero.
     */
    fun stepped(base: Double?, direction: Int): Double {
        if (base == null) return clamp(lowest ?: 0.0)
        val ratio = base / step
        val onStep = abs(ratio - round(ratio)) < EPSILON
        val index = when {
            onStep -> round(ratio) + direction
            direction > 0 -> ceil(ratio)
            else -> floor(ratio)
        }
        return clamp(snapped(index * step))
    }

    /** Whether a stepper can move `base` at all. */
    fun canStep(base: Double?, direction: Int): Boolean = base == null || stepped(base, direction) != base

    /** `number` rounded to the step's own fraction digits, so a step of 0.1 never reports 0.30000000000000004. */
    private fun snapped(number: Double): Double {
        val scale = TEN.pow(fractionDigits(step))
        return round(number * scale) / scale
    }

    /** How many fraction digits `number` is written with. */
    private fun fractionDigits(number: Double): Int {
        val written = number.toString()
        if (written.contains('E') || written.contains('e')) return MOST_FRACTION_DIGITS
        return written.substringAfter('.', "").trimEnd('0').length
    }

    /** `number` as the field shows it. */
    fun format(number: Double): String {
        localeText?.let { return it.number(number, valueFormat) }
        val most = format?.maximumFractionDigits?.toInt()
        val (least, cap) = when (style) {
            PMNumberFormatStyle.Decimal -> 0 to (most ?: DECIMAL_FRACTION_DIGITS)
            PMNumberFormatStyle.Percent -> 0 to (most ?: 0)
            PMNumberFormatStyle.Currency -> {
                val digits = if (code in WHOLE_CURRENCIES) 0 else CURRENCY_FRACTION_DIGITS
                val top = most ?: digits
                min(digits, top) to top
            }
        }
        val shown = if (style == PMNumberFormatStyle.Percent) number * PERCENT else number
        val (negative, body) = digits(shown, least, cap)
        val sign = if (negative) MINUS else ""
        return when (style) {
            PMNumberFormatStyle.Decimal -> sign + body
            PMNumberFormatStyle.Percent -> sign + body + PERCENT_SIGN
            PMNumberFormatStyle.Currency -> sign + mark + body
        }
    }

    /**
     * Typed or pasted text as a number. The last `.` or `,` is the decimal
     * point when it is written once and the text has both (`1,234.50`,
     * `1.234,50`), when it is a lone `.`, and when it is a lone `,` that is
     * not followed by exactly three digits (`1,5`, but `1,234`); every other
     * `.` and `,` groups digits and is dropped, with every character but the
     * digits and the sign.
     */
    fun read(typed: String): NumberRead {
        if (typed.isBlank()) return NumberRead.Empty
        figures?.let { return readIn(it, typed) }
        val text = if (style == PMNumberFormatStyle.Currency) marks.fold(typed) { text, mark -> text.replace(mark, "") } else typed
        val last = maxOf(text.lastIndexOf('.'), text.lastIndexOf(','))
        val point = when {
            last < 0 -> -1
            // A separator written more than once groups: `1,234,567`, `1.234.567`.
            text.count { it == text[last] } > 1 -> -1
            text.contains('.') && text.contains(',') -> last
            text[last] == '.' -> last
            text.substring(last + 1).count { it in '0'..'9' } != GROUP -> last
            else -> -1
        }
        val kept = text.withIndex()
            .filter { (index, it) -> it in '0'..'9' || it == '-' || index == point }
            .joinToString("") { (index, it) -> if (index == point) POINT else it.toString() }
        val number = kept.toDoubleOrNull() ?: return NumberRead.Unreadable
        return NumberRead.Number(if (style == PMNumberFormatStyle.Percent) number / PERCENT else number)
    }

    /**
     * Typed or pasted text as a number in the field's `locale`, read with the
     * locale's marks (`figures`): its digits, any script's, its decimal mark
     * once and its minus sign before the figure; its grouping mark is dropped
     * before the decimal mark and refused after it, and every other character
     * is dropped, once the currency's marks, the locale's symbol among them,
     * are taken out.
     */
    private fun readIn(figures: PMNumberMarks, typed: String): NumberRead {
        val own = if (style == PMNumberFormatStyle.Currency) listOfNotNull(figures.symbol(code)) else emptyList()
        val text = if (style == PMNumberFormatStyle.Currency) {
            (own + marks).distinct().sortedByDescending { it.length }.fold(typed) { text, mark -> text.replace(mark, "") }
        } else {
            typed
        }
        val kept = StringBuilder()
        var point = false
        for (char in text) {
            when {
                char.isDigit() -> kept.append(char.digitToInt())
                char == figures.decimal -> {
                    if (point) return NumberRead.Unreadable
                    point = true
                    kept.append(POINT)
                }
                char == figures.grouping -> if (point) return NumberRead.Unreadable
                // A sign before the figure; a hyphen after it, as in a currency's name, is a word's.
                (char == figures.minus || char in MINUS_SIGNS) && kept.isEmpty() -> kept.append(MINUS)
            }
        }
        val number = kept.toString().toDoubleOrNull() ?: return NumberRead.Unreadable
        return NumberRead.Number(if (style == PMNumberFormatStyle.Percent) number / PERCENT else number)
    }

    /**
     * The magnitude of `number` rounded half away from zero to `cap` fraction
     * digits, with `,` between thousands and at least `least` fraction digits,
     * and whether it is negative once rounded.
     */
    private fun digits(number: Double, least: Int, cap: Int): Pair<Boolean, String> {
        val scale = TEN.pow(cap)
        val rounded = floor(abs(number) * scale + HALF).toLong()
        val unit = scale.toLong()
        val whole = (rounded / unit).toString().reversed().chunked(GROUP).joinToString(GROUPING).reversed()
        val fraction = (rounded % unit).toString().padStart(cap, '0').take(cap).trimEnd('0').padEnd(least, '0')
        val body = if (fraction.isEmpty()) whole else "$whole$POINT$fraction"
        return (number < 0 && rounded != 0L) to body
    }

    private companion object {
        const val PERCENT_STEP = 0.01
        const val PERCENT = 100.0
        const val TEN = 10.0
        const val HALF = 0.5
        const val EPSILON = 1e-9
        const val GROUP = 3
        const val DECIMAL_FRACTION_DIGITS = 3
        const val CURRENCY_FRACTION_DIGITS = 2
        const val MOST_FRACTION_DIGITS = 10
        const val GROUPING = ","
        const val POINT = "."
        const val MINUS = "-"
        const val PERCENT_SIGN = "%"
        const val NO_BREAK = " "

        /** The minus signs a figure is written with in any locale: the hyphen-minus and the minus sign. */
        const val MINUS_SIGNS = "-−"

        /** The currencies with no minor unit in use. */
        val WHOLE_CURRENCIES = setOf("JPY", "KRW")

        /** The currencies shown by their symbol; any other by its code. */
        val SYMBOLS = mapOf("USD" to "$", "EUR" to "€", "GBP" to "£", "JPY" to "¥", "INR" to "₹", "KRW" to "₩")
    }
}

/** NumberInput's states, from the spec's States table. */
object NumberInputStates : PMStates {
    override val member = "NumberInput"

    private const val agents = "Agents on this plan"
    private const val deal = "Deal value"
    private const val DEAL = 184000.0

    /** A deal's value in whole dollars. */
    private val wholeDollars = PMNumberFormat(currency = "USD", maximumFractionDigits = 0.0, style = PMNumberFormatStyle.Currency)

    override val entries: List<PMStateEntry>
        get() = listOf(
            PMStateEntry("rest md", expect = mapOf("size" to "md", "label" to agents)) {
                PMNumberInput(ariaLabel = agents, placeholder = "0")
            },
            PMStateEntry("with value", expect = mapOf("size" to "md", "label" to agents)) {
                PMNumberInput(ariaLabel = agents, defaultValue = 5.0, min = 1.0, step = 1.0)
            },
            PMStateEntry("at the rail — step down disabled") {
                PMNumberInput(ariaLabel = agents, defaultValue = 1.0, min = 1.0)
            },
            PMStateEntry("currency — the per-seat price") {
                PMNumberInput(
                    ariaLabel = "Price per seat",
                    defaultValue = 29.0,
                    format = PMNumberFormat(currency = "USD", style = PMNumberFormatStyle.Currency),
                )
            },
            PMStateEntry("a currency written as its code — the same price where the product writes codes") {
                PMNumberInput(
                    ariaLabel = "Price per seat",
                    defaultValue = 29.0,
                    format = PMNumberFormat(
                        currency = "USD",
                        currencyDisplay = PMNumberFormatCurrencyDisplay.Code,
                        style = PMNumberFormatStyle.Currency,
                    ),
                )
            },
            PMStateEntry("percent — the CSAT target, stepping by 0.01") {
                PMNumberInput(
                    ariaLabel = "CSAT target",
                    defaultValue = 0.9,
                    format = PMNumberFormat(style = PMNumberFormatStyle.Percent),
                )
            },
            PMStateEntry("locale — en-US, the product’s own, whatever the device’s", expect = mapOf("label" to deal)) {
                PMNumberInput(ariaLabel = deal, defaultValue = DEAL, format = wholeDollars, locale = "en-US")
            },
            PMStateEntry("locale — de-DE", expect = mapOf("label" to deal)) {
                PMNumberInput(ariaLabel = deal, defaultValue = DEAL, format = wholeDollars, locale = "de-DE")
            },
            PMStateEntry("locale — en-IN", expect = mapOf("label" to deal)) {
                PMNumberInput(ariaLabel = deal, defaultValue = DEAL, format = wholeDollars, locale = "en-IN")
            },
            PMStateEntry("affixed — the first-response target in hours") {
                PMNumberInput(ariaLabel = "First response within", defaultValue = 4.0, suffix = "hrs")
            },
            PMStateEntry("sm", expect = mapOf("size" to "sm")) {
                PMNumberInput(ariaLabel = agents, size = PMControlSize.Sm)
            },
            PMStateEntry("lg, a large number grouped", expect = mapOf("size" to "lg")) {
                PMNumberInput(ariaLabel = "Monthly tickets", defaultValue = 1234567.0, size = PMControlSize.Lg)
            },
            PMStateEntry("invalid", expect = mapOf("invalid" to "true")) {
                PMNumberInput(ariaLabel = agents, invalid = true)
            },
            PMStateEntry("disabled — the steppers disabled with it", expect = mapOf("disabled" to "true")) {
                PMNumberInput(ariaLabel = agents, defaultValue = 5.0, disabled = true)
            },
            PMStateEntry("readOnly — no steppers", expect = mapOf("readonly" to "true")) {
                PMNumberInput(ariaLabel = agents, defaultValue = 5.0, readOnly = true)
            },
            PMStateEntry("readOnly currency — the formatted text", expect = mapOf("readonly" to "true")) {
                PMNumberInput(
                    ariaLabel = "Price per seat",
                    defaultValue = 1234.5,
                    format = PMNumberFormat(currency = "USD", style = PMNumberFormatStyle.Currency),
                    readOnly = true,
                )
            },
        )
}
