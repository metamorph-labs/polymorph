// Segments (`screens/SegmentsPage.tsx`, `screens/SegmentPage.tsx`): the store side of
// `SegmentsScreen`, and the form that writes a segment's rules. The web's table shows each
// segment's share of all accounts as a meter; a phone row says the count, and the form shows the
// meter beside the rules.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** One segment as the list shows it. */
data class SegmentRow(
    val id: String,
    val name: String,
    /** What it is for, and how many saved reports use it. */
    val detail: String,
    /** How many accounts it holds now. */
    val size: String,
    val menuLabel: String,
    val menu: List<PMMenuEntry>,
)

private const val KEY = "segments"

/** The saved reports that read a segment: as their filter, or as a group of a profile. */
private fun usedBy(state: AppState, segment: Segment): Int = state.reports.count { report ->
    val def = report.def
    def.segmentId == segment.id || (def is ProfileDef && def.by == ProfileBy.Segment && segment.id in def.groups)
}

@Composable
fun SegmentsRoute(store: TidemarkStore, session: Session) {
    val words = Words.Segments
    val state = session.state
    val format = session.format
    val context = session.context
    val scope = rememberCoroutineScope()
    var refreshing by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf<String?>(null) }
    val sizes = computed(state.segments, session.queryKey()) {
        state.segments.associate { it.id to (Query.segmentAccounts(context, it.id)?.cardinality() ?: 0) }
    }
    val status = loadStatus(store, session, KEY, empty = state.segments.isEmpty())
    val doomed = deleting?.let(state::segment)
    val open = { id: String -> store.router.open(Destination.SegmentForm(id)) }

    SegmentsScreen(
        model = SegmentsModel(
            loadStatus = if (status == PMLoadStatus.Ready && sizes == null) PMLoadStatus.Loading else status,
            words = words,
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(
                icon = PMIconRole.Filter,
                title = Words.Segments.Empty.TITLE,
                description = Words.Segments.Empty.BODY,
                action = { PMButton(label = words.NEW, appearance = PMButtonAppearance.SoftAccent, onClick = { store.router.open(Destination.SegmentForm(null)) }) },
            ),
            rows = state.segments.map { segment ->
                val size = sizes?.get(segment.id) ?: 0
                val reports = usedBy(state, segment)
                SegmentRow(
                    id = segment.id,
                    name = segment.name,
                    detail = listOfNotNull(segment.description.ifEmpty { null }, words.usedBy(reports).takeIf { reports > 0 }).joinToString(" "),
                    size = if (size == 0) words.NOBODY else format.value(size.toDouble(), ValueUnit.Count),
                    menuLabel = words.actionsFor(segment.name),
                    menu = listOf(
                        PMMenuEntry.Item(PMMenuItemEntry(label = words.EDIT, icon = PMIconRole.Edit) { open(segment.id) }),
                        PMMenuEntry.Item(
                            PMMenuItemEntry(label = words.ACCOUNTS, icon = PMIconRole.Team) {
                                val members = Query.segmentAccounts(context, segment.id)
                                val indexes = buildList { members?.stream()?.forEach { add(it) } }
                                openDrill(store, Drill(segment.name, indexes))
                            },
                        ),
                        PMMenuEntry.Item(
                            PMMenuItemEntry(label = words.TREND, icon = PMIconRole.Add) {
                                store.dispatch(Action.Draft("new:trend", Reports.blank(ReportKind.Trend, session.data.lastDay).scoped(segmentId = segment.id)))
                                store.router.openOn(Tab.Reports, Destination.NewReport(ReportKind.Trend))
                            },
                        ),
                        PMMenuEntry.Separator,
                        PMMenuEntry.Item(PMMenuItemEntry(label = words.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { deleting = segment.id }),
                    ),
                )
            },
            deleteOpen = doomed != null,
            deleteTitle = words.deleteTitle(doomed?.name ?: ""),
            deleteBody = words.deleteBody(doomed?.let { usedBy(state, it) } ?: 0),
        ),
        actions = object : SegmentsActions {
            override fun onRetry() = store.loads.retry(KEY)

            override fun onRefresh() {
                scope.launch {
                    refreshing = true
                    delay(maxOf(session.loadMillis, 400))
                    refreshing = false
                }
            }

            override fun onNew() = store.router.open(Destination.SegmentForm(null))

            override fun onOpen(segmentId: String) = open(segmentId)

            override fun onDeleteOpenChange(open: Boolean) {
                if (!open) deleting = null
            }

            override fun onDelete() {
                val segment = doomed ?: return
                deleting = null
                store.change(Action.DeleteSegment(segment.id), words.deleted(segment.name), Action.Restore(segments = state.segments))
            }
        },
    )
}

private val FIELD_OPTIONS = options(RuleField.entries.map { it.value to Words.fieldLabel(it) })

/**
 * A segment's rules. The count under them follows every change, so a person sees who the rules
 * hold before saving.
 */
@Composable
fun SegmentFormRoute(store: TidemarkStore, session: Session, segmentId: String?) {
    val words = Words.Segment
    val state = session.state
    val data = session.data
    val format = session.format
    val existing = segmentId?.let(state::segment)
    val back = { store.router.back(); Unit }
    if (segmentId != null && existing == null) {
        PMDetailPage(loadStatus = PMLoadStatus.Ready, title = Words.Segment.Missing.TITLE, backLabel = AppWords.backTo(words.BACK), onBack = back) {
            PMEmptyState(
                icon = PMIconRole.Filter,
                title = Words.Segment.Missing.TITLE,
                description = Words.Segment.Missing.BODY,
                action = { PMButton(label = Words.Segment.Missing.ACTION, appearance = PMButtonAppearance.SoftAccent, onClick = back) },
            )
        }
        return
    }
    var name by rememberSaveable(segmentId) { mutableStateOf(existing?.name ?: "") }
    var description by rememberSaveable(segmentId) { mutableStateOf(existing?.description ?: "") }
    var match by rememberSaveable(segmentId) { mutableStateOf(existing?.match ?: Match.All) }
    var rules by rememberSaveable(segmentId, saver = RulesSaver) { mutableStateOf(existing?.rules ?: listOf(Rules.ruleFor(RuleField.Plan))) }
    var tried by rememberSaveable(segmentId) { mutableStateOf(false) }

    // A rule still waiting for its value is left out of the count.
    val members = computed(match, rules, data) { Query.accountsMatching(data, match, rules.filter { it.value.isNotEmpty() }) }
    val trimmed = name.trim()
    val taken = state.segments.any { it.id != segmentId && it.name.equals(trimmed, ignoreCase = true) }
    val nameError = when {
        trimmed.isEmpty() -> words.NAME_ERROR
        taken -> words.NAME_TAKEN
        else -> null
    }
    val errors = listOfNotNull(nameError?.let { PMErrorSummaryError(label = it, fieldId = "segment-name") }) +
        rules.mapIndexedNotNull { index, rule -> if (rule.value.isEmpty()) PMErrorSummaryError(label = words.valueError(index + 1), fieldId = "segment-rule-${index + 1}") else null }
    val change = { index: Int, next: Rule -> rules = rules.mapIndexed { at, rule -> if (at == index) next else rule } }
    val save = {
        tried = true
        if (errors.isEmpty()) {
            store.dispatch(Action.SaveSegment(Segment(existing?.id ?: store.nextId("s"), trimmed, description.trim(), match, rules)))
            store.notify(words.saved(trimmed))
            store.router.back()
        }
    }
    val size = members?.cardinality() ?: 0
    val total = data.accounts.size
    val sample = members?.let { found -> data.accounts.filter { found.get(it.index) }.take(5).map { it.name } }.orEmpty()

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = existing?.let { words.editTitle(it.name) } ?: words.NEW_TITLE,
        description = words.DESCRIPTION,
        backLabel = AppWords.backTo(words.BACK),
        onBack = back,
        onSubmit = save,
        actions = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = words.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = back)
                PMButton(label = words.SAVE, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (tried && errors.isNotEmpty()) PMErrorSummary(title = words.ERRORS, errors = errors)
            PMFormField(id = "segment-name", label = words.NAME, error = if (tried) nameError else null, required = true) {
                PMInput(value = name, onChange = { name = it }, placeholder = words.NAME_PLACEHOLDER, maxLength = 60.0)
            }
            PMFormField(label = words.ABOUT) {
                PMTextarea(value = description, onChange = { description = it }, rows = 2.0, placeholder = words.ABOUT_PLACEHOLDER, maxLength = 160.0)
            }
            PMFormField(label = words.MATCH) {
                PMRadioGroup(
                    options = Match.entries.map { PMRadioOption(value = it.value, label = words.matchLabel(it)) },
                    value = match.value,
                    onChange = { value -> keyOf<Match>(value)?.let { match = it } },
                )
            }
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(children = words.RULES, level = PMHeadingLevel.Level2)
                rules.forEachIndexed { index, rule -> RuleRow(index, rule, rules.size, tried, { change(index, it) }) { rules = rules.filterIndexed { at, _ -> at != index } } }
                PMInline {
                    PMButton(
                        label = words.ADD,
                        icon = PMIconRole.Add,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        size = PMControlSize.Sm,
                        disabled = rules.size >= 6,
                        onClick = { rules = rules + Rules.ruleFor(RuleField.Country) },
                    )
                }
            }
            PMCard(title = words.SIZE) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMMeter(
                        label = words.SIZE_METER,
                        value = size.toDouble(),
                        max = total.toDouble(),
                        valueText = "${words.sizeText(size, total)} (${format.percent(size.toDouble() / total)})",
                    )
                    Note(if (size == 0) words.NOBODY else "${words.SAMPLE}: ${sample.joinToString(", ")}")
                }
            }
        }
    }
}

/** One rule: what it reads, how it compares and the value it compares with. */
@Composable
private fun RuleRow(index: Int, rule: Rule, count: Int, tried: Boolean, onChange: (Rule) -> Unit, onRemove: () -> Unit) {
    val words = Words.Segment
    val n = index + 1
    val shape = Rules.shapeOf(rule.field)
    val values = Rules.valuesOf(rule.field)
    val missing = tried && rule.value.isEmpty()
    PMStack(gap = PMSpaceStep.S2) {
        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between) {
            PMText(text = words.rule(n), tone = PMTextTone.Secondary)
            PMButton(
                label = words.remove(n),
                icon = PMIconRole.Remove,
                iconOnly = true,
                appearance = PMButtonAppearance.GhostNeutral,
                size = PMControlSize.Sm,
                disabled = count == 1,
                onClick = onRemove,
            )
        }
        PMSelect(
            ariaLabel = words.field(n),
            options = FIELD_OPTIONS,
            value = rule.field.value,
            onChange = { value -> keyOf<RuleField>(value)?.let { onChange(Rules.ruleFor(it)) } },
        )
        if (shape != FieldShape.Flag) {
            PMSelect(
                ariaLabel = words.op(n),
                options = options(
                    Rules.opsOf(rule.field).map {
                        it.value to if (shape == FieldShape.Feature) Words.featureOpLabel(it) else Words.opLabel(it)
                    },
                ),
                value = rule.op.value,
                onChange = { value -> keyOf<RuleOp>(value)?.let { onChange(rule.copy(op = it)) } },
            )
        }
        when {
            values == null -> PMNumberInput(
                id = "segment-rule-$n",
                ariaLabel = words.value(n),
                min = 0.0,
                invalid = missing,
                value = rule.value.toDoubleOrNull(),
                onChange = { value -> onChange(rule.copy(value = value?.let { if (it % 1.0 == 0.0) it.toLong().toString() else it.toString() } ?: "")) },
            )
            values.size > 6 -> PMCombobox(
                id = "segment-rule-$n",
                ariaLabel = words.value(n),
                invalid = missing,
                options = values.map { PMComboboxOption(value = it.value, label = it.label) },
                value = rule.value.ifEmpty { null },
                onChange = { value -> onChange(rule.copy(value = value ?: "")) },
            )
            else -> PMSelect(
                id = "segment-rule-$n",
                ariaLabel = words.value(n),
                options = options(values.map { it.value to it.label }),
                value = rule.value,
                onChange = { value -> value?.let { onChange(rule.copy(value = it)) } },
            )
        }
    }
}

/** Keeps the rules being written across a rotation, as `field|op|value` lines. */
private val RulesSaver = androidx.compose.runtime.saveable.Saver<androidx.compose.runtime.MutableState<List<Rule>>, String>(
    save = { state -> state.value.joinToString("\n") { "${it.field.value}|${it.op.value}|${it.value}" } },
    restore = { text ->
        mutableStateOf(
            text.lines().filter(String::isNotEmpty).mapNotNull { line ->
                val (field, op, value) = line.split("|", limit = 3).let { Triple(it[0], it.getOrNull(1), it.getOrNull(2) ?: "") }
                val f = keyOf<RuleField>(field) ?: return@mapNotNull null
                val o = keyOf<RuleOp>(op) ?: return@mapNotNull null
                Rule(f, o, value)
            },
        )
    },
)
