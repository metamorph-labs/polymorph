// What the app's screens share: the load state of a data screen, the
// conversions between the core's values and the members', dates and money as a
// person reads them, an invoice's state as a word in its tone, the field for a
// new password, the pictures, and the screen a missing record shows.

package dev.polymorph.examples.fennel

import android.content.res.AssetManager
import android.graphics.BitmapFactory
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.painter.BitmapPainter
import androidx.compose.ui.graphics.painter.Painter
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCalendarDate
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBarMessages
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImageLoader
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPasswordInput
import dev.polymorph.ui.PMPasswordInputAutoComplete
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMProgressTone
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import kotlin.math.max
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * A data screen's load state. The screen loads once a launch, a failure says so with a retry,
 * and `empty` is the screen's own word that it has nothing to show.
 */
@Composable
fun loadStatus(app: Fennel, key: String, empty: Boolean = false, failed: String = Words.Load.FAILED): PMLoadStatus {
    val state by app.loads.state.collectAsState()
    val load = LoadsStore.status(state, key)
    LaunchedEffect(key, load) { app.loads.load(key) }
    return when (load) {
        Load.Loading -> PMLoadStatus.Loading
        Load.Failed -> PMLoadStatus.Failed(failed)
        Load.Ready -> if (empty || state.hold == Hold.Empty) PMLoadStatus.Empty else PMLoadStatus.Ready
    }
}

/**
 * Whether the launch holds data screens empty. DetailPage and Dashboard draw an empty status as
 * ready, so a screen built on one shows its own empty state, and reads this to show it under the
 * hold.
 */
@Composable
fun heldEmpty(app: Fennel): Boolean {
    val state by app.loads.state.collectAsState()
    return state.hold == Hold.Empty
}

fun LocalDate.calendar(): PMCalendarDate =
    PMCalendarDate(year = year.toDouble(), month = monthValue.toDouble(), day = dayOfMonth.toDouble())

fun PMCalendarDate.local(): LocalDate = LocalDate.of(year.toInt(), month.toInt(), day.toInt())

fun option(value: String, label: String, description: String? = null): PMSelectOptionEntry =
    PMSelectOptionEntry.Option(PMSelectOption(value = value, label = label, description = description))

/** A filter bar's words, with the count said in the screen's own words. */
fun filterWords(clear: String, filters: String, count: (shown: Int, total: Int) -> String): PMFilterBarMessages = PMFilterBarMessages(
    clear = clear,
    filters = filters,
    resultCount = { count(it.shown.toInt(), (it.total ?: it.shown).toInt()) },
)

/** Dates as a person reads them, as the web writes them (`en-GB`). */
object Dates {
    /** The locale members that format a date are given. */
    const val LOCALE = "en-GB"

    private val zone: ZoneId get() = ZoneId.systemDefault()
    private val day = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.UK)
    private val long = DateTimeFormatter.ofPattern("EEEE d MMMM", Locale.UK)
    private val time = DateTimeFormatter.ofPattern("HH:mm", Locale.UK)
    private val month = DateTimeFormatter.ofPattern("MMM", Locale.UK)

    fun day(date: LocalDate): String = day.format(date)

    fun day(at: Instant): String = day.format(at.atZone(zone))

    /** "Wednesday 9 December". */
    fun long(date: LocalDate): String = long.format(date)

    /** "3 Dec 2026 at 10:15". */
    fun moment(at: Instant): String = "${day(at)} at ${time.format(at.atZone(zone))}"

    /** "Dec". */
    fun month(date: LocalDate): String = month.format(date)
}

/** An amount in the account's currency. */
fun Account.money(amount: Double, whole: Boolean = false): String = Money.of(amount, business.currency, whole)

fun stateTone(state: InvoiceState): PMBadgeTone = when (state) {
    InvoiceState.Draft -> PMBadgeTone.Neutral
    InvoiceState.Sent -> PMBadgeTone.Info
    InvoiceState.Overdue -> PMBadgeTone.Danger
    InvoiceState.Paid -> PMBadgeTone.Success
}

/** An invoice's state as a word in its tone. */
@Composable
fun StatusBadge(state: InvoiceState) {
    PMBadge(Words.STATUS.getValue(state), tone = stateTone(state))
}

/**
 * A field for a new password: the input with its reveal toggle, how strong the password is, and
 * what would make it stronger. The strength is a bar with its level in words, never colour alone.
 */
@Composable
fun PasswordField(label: String, value: String, onChange: (String) -> Unit, error: String?) {
    val strength = Passwords.strengthOf(value)
    val level = Words.Password.LEVELS[strength.score]
    PMStack(gap = PMSpaceStep.S3) {
        PMFormField(label = label, required = true, error = error) {
            PMPasswordInput(
                toggleLabel = Words.Password.SHOW,
                value = value,
                onChange = onChange,
                invalid = error != null,
                autoComplete = PMPasswordInputAutoComplete.NewPassword,
            )
        }
        PMStack(gap = PMSpaceStep.S2) {
            PMProgress(
                value = strength.score * 25.0,
                label = Words.Password.says(level),
                tone = if (strength.score == 1) PMProgressTone.Danger else PMProgressTone.Accent,
            )
            PMText(Words.Password.says(level), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            PMStack(gap = PMSpaceStep.S1) {
                listOf(
                    strength.length to Words.Password.HINT_LENGTH,
                    strength.mixed to Words.Password.HINT_MIXED,
                    strength.digit to Words.Password.HINT_DIGIT,
                    strength.symbol to Words.Password.HINT_SYMBOL,
                ).forEach { (met, hint) ->
                    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                        PMIcon(
                            name = if (met) PMIconRole.Confirm else PMIconRole.Indeterminate,
                            size = PMControlSize.Sm,
                            label = if (met) Words.Password.MET else Words.Password.OPEN,
                        )
                        PMText(hint, size = PMTextSize.Sm, tone = if (met) PMTextTone.Primary else PMTextTone.Secondary)
                    }
                }
            }
        }
    }
}

/** What a screen shows when the record it names is not there, with the way back. */
@Composable
fun Missing(title: String, body: String, back: String, onBack: () -> Unit) {
    PMListPage(
        loadStatus = PMLoadStatus.Empty,
        title = title,
        backLabel = Words.Shell.BACK,
        onBack = onBack,
        emptyState = PMEmptyStateProps(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = back, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Back, onClick = onBack) },
        ),
    ) {}
}

/** The web's drawings, rasterised by `art.mjs` into `assets/art/`, by the address `art:<name>`. */
object Pictures {
    fun art(name: String): String = "art:$name"

    /** The words a screen reader reads for each drawing: the web's alt text. */
    val ALT = mapOf(
        "invoice-editor" to "An invoice for Tidewater Coffee with three lines, tax and a total of 2,841 euros and 30 cents.",
        "dashboard" to Words.Welcome.PICTURE_ALT,
        "reminders" to "A schedule of four reminders for one invoice: three sent, and a late fee notice that goes out tomorrow.",
        "pay-page" to "A phone showing what a client sees: the amount, the lines and two ways to pay, with a note that it was paid by card.",
        "time" to "A week of tracked hours for four projects with a running timer, and a button that bills the hours to an invoice.",
        "tax-summary" to "A tax summary for one quarter: invoiced, paid, VAT collected and expenses, with exports as PDF and CSV.",
        "paid-stack" to "Three invoices in a loose stack, the top one stamped paid.",
    )

    /** The width over the height every product drawing is made at. */
    const val RATIO = 1200.0 / 750.0

    private const val EDGE = 1200

    /**
     * The app's image loader. It decodes in an effect, after the composition is applied, and keeps
     * each picture for the app's life, because `PMImageLoader.decoding` leaves a first screen's
     * pictures blank. A picture it cannot read is `null`, which a member draws as failed.
     */
    fun loader(assets: AssetManager): PMImageLoader {
        val kept = ConcurrentHashMap<String, ImageBitmap>()
        val refused = ConcurrentHashMap.newKeySet<String>()
        fun read(src: String): ImageBitmap? {
            if (!src.startsWith("art:")) return null
            val bytes = assets.open("art/${src.removePrefix("art:")}.webp").use { it.readBytes() }
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
            var sample = 1
            while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= EDGE) sample *= 2
            return BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })?.asImageBitmap()
        }
        return PMImageLoader { src ->
            val picture by produceState(kept[src], src) {
                if (value == null && src !in refused) {
                    value = withContext(Dispatchers.IO) { runCatching { read(src) }.getOrNull() }?.also { kept[src] = it } ?: run {
                        refused += src
                        null
                    }
                }
            }
            val now = picture
            when {
                now != null -> remember(now) { BitmapPainter(now) }
                src in refused -> null
                else -> Unloaded
            }
        }
    }

    /** A picture still being read: a painter with no size, which a member draws as loading. */
    private object Unloaded : Painter() {
        override val intrinsicSize = Size.Unspecified

        override fun DrawScope.onDraw() {}
    }
}
