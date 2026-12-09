// The controls of a report's kind (`screens/report/Controls.tsx`) and its filters
// (`screens/report/Filters.tsx`). Each change is a new definition, which the report screen keeps
// as a draft and runs at once. On a phone the controls stand in one column, and a filter is
// chosen in a drawer from the foot of the screen where the web opens a popover.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDateRangePicker
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMMonthInput
import dev.polymorph.ui.PMMultiSelect
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

private val words = Words.ReportPage.Define
private val ACCOUNT_DIMS = listOf(Dim.Plan, Dim.Country, Dim.Channel, Dim.Device)
private const val CUSTOM = "custom"
private const val AUTO = "auto"

private fun dimOptions(dims: List<Dim>) = options(dims.map { it.value to Words.dimLabel(it) })
private val metricOptions = options(MetricKey.entries.map { it.value to Words.metricLabel(it) })
private val measureOptions = options(MeasureKey.entries.map { it.value to Words.measureLabel(it) })
private val featureOptions = Catalog.FEATURES.map { PMComboboxOption(value = it.key, label = it.label) }

/** The controls of a report's kind. */
@Composable
fun Controls(session: Session, def: ReportDef, set: (ReportDef) -> Unit, onAnnotate: () -> Unit) {
    PMStack(gap = PMSpaceStep.S4) {
        when (def) {
            is TrendDef -> TrendControls(session, def, set, onAnnotate)
            is FunnelDef -> FunnelControls(session, def, set)
            is RetentionDef -> RetentionControls(session, def, set)
            is BreakdownDef -> BreakdownControls(session, def, set)
            is DistributionDef -> DistributionControls(session, def, set)
            is ScatterDef -> ScatterControls(session, def, set)
            is ProfileDef -> ProfileControls(session, def, set)
        }
    }
}

/** The dates a report covers: a named stretch that moves with the data, or two fixed days. */
@Composable
private fun RangeField(session: Session, def: ReportDef, set: (ReportDef) -> Unit) {
    val data = session.data
    val preferences = session.state.settings.preferences
    val range = def.range
    PMFormField(label = words.RANGE) {
        PMSelect(
            options = options(Preset.entries.map { it.value to Words.presetLabel(it) } + (CUSTOM to words.CUSTOM)),
            value = if (range is RangeChoice.Of) range.preset.value else CUSTOM,
            onChange = { value ->
                when {
                    value == null -> Unit
                    value != CUSTOM -> keyOf<Preset>(value)?.let { set(def.scoped(range = RangeChoice.Of(it))) }
                    else -> {
                        val days = Time.resolveRange(range, data.lastDay)
                        set(def.scoped(range = RangeChoice.Dates(Time.isoOfDay(days.start), Time.isoOfDay(days.end))))
                    }
                }
            },
        )
    }
    if (range is RangeChoice.Dates) {
        val days = Time.resolveRange(range, data.lastDay)
        PMFormField(label = words.CUSTOM_LABEL) {
            PMDateRangePicker(
                value = PMDateRange(start = calendarDate(days.start), end = calendarDate(days.end)),
                onChange = { picked -> picked?.let { set(def.scoped(range = RangeChoice.Dates(it.start.iso(), it.end.iso()))) } },
                minValue = calendarDate(data.firstDay),
                maxValue = calendarDate(data.lastDay),
                firstDayOfWeek = preferences.weekStart.firstDayOfWeek(),
                locale = preferences.locale.value,
            )
        }
    }
}

@Composable
private fun MeasureField(def: ReportDef, measure: String, onMeasure: (MeasureKey) -> Unit) {
    val key = Query.measureOf(measure)
    PMFormField(label = words.MEASURE, description = key?.let(Words::measureHelp)) {
        PMSelect(
            options = measureOptions,
            value = key?.value,
            invalid = key == null,
            onChange = { value -> value?.let { Query.measureOf(it) }?.let(onMeasure) },
        )
    }
}

@Composable
private fun TrendControls(session: Session, def: TrendDef, set: (ReportDef) -> Unit, onAnnotate: () -> Unit) {
    val measure = Query.measureOf(def.measure)?.let(Query::measure)
    MeasureField(def, def.measure) { key ->
        val dims = Query.measure(key).dims
        set(def.copy(measure = key.value, dim = def.dim?.takeIf { it in dims }))
    }
    PMFormField(label = words.BREAKDOWN) {
        PMSelect(
            options = dimOptions(measure?.dims ?: ACCOUNT_DIMS),
            emptyOption = words.NONE,
            value = def.dim?.value,
            onChange = { value -> set(def.copy(dim = keyOf<Dim>(value))) },
        )
    }
    RangeField(session, def, set)
    PMFormField(label = words.GRAIN) {
        PMSegmentedControl(
            label = words.GRAIN,
            options = listOf(PMSegmentedControlOption(value = AUTO, label = words.AUTO)) +
                Grain.entries.map { PMSegmentedControlOption(value = it.value, label = Words.grainLabel(it)) },
            value = def.grain?.value ?: AUTO,
            onChange = { value -> set(def.copy(grain = keyOf<Grain>(value))) },
        )
    }
    PMFormField(label = words.DISPLAY) {
        PMSegmentedControl(
            label = words.DISPLAY,
            options = TrendDisplay.entries.map { PMSegmentedControlOption(value = it.value, label = words.display(it)) },
            value = def.display.value,
            onChange = { value -> keyOf<TrendDisplay>(value)?.let { set(def.copy(display = it)) } },
        )
    }
    PMStack(gap = PMSpaceStep.S3) {
        PMCheckbox(
            label = words.COMPARE,
            checked = if (def.compare && def.dim == null) PMCheckedState.Checked else PMCheckedState.Unchecked,
            disabled = def.dim != null,
            onCheckedChange = { set(def.copy(compare = it == PMCheckedState.Checked)) },
        )
        if (def.dim != null) Note(words.COMPARE_OFF)
        PMCheckbox(
            label = words.ANNOTATIONS,
            checked = if (def.annotations) PMCheckedState.Checked else PMCheckedState.Unchecked,
            onCheckedChange = { set(def.copy(annotations = it == PMCheckedState.Checked)) },
        )
        PMInline {
            PMButton(label = words.ANNOTATE, icon = PMIconRole.Add, appearance = PMButtonAppearance.GhostAccent, size = PMControlSize.Sm, onClick = onAnnotate)
        }
    }
}

@Composable
private fun FunnelControls(session: Session, def: FunnelDef, set: (ReportDef) -> Unit) {
    val change = { steps: List<FunnelStep> -> set(def.copy(steps = steps)) }
    val swap = { index: Int, by: Int ->
        val steps = def.steps.toMutableList()
        val moved = steps.removeAt(index)
        steps.add(index + by, moved)
        change(steps)
    }
    PMStack(gap = PMSpaceStep.S2) {
        PMHeading(children = words.STEPS, level = PMHeadingLevel.Level4)
        Note(words.STEPS_HELP)
    }
    def.steps.forEachIndexed { index, step ->
        val n = index + 1
        PMStack(gap = PMSpaceStep.S2) {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between) {
                PMText(text = words.step(n), tone = PMTextTone.Secondary)
                PMInline(gap = PMSpaceStep.S1, align = PMInlineAlign.Center) {
                    PMButton(
                        label = words.up(n),
                        icon = PMIconRole.Up,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        disabled = index == 0,
                        onClick = { swap(index, -1) },
                    )
                    PMButton(
                        label = words.down(n),
                        icon = PMIconRole.Down,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        disabled = index == def.steps.size - 1,
                        onClick = { swap(index, 1) },
                    )
                    PMButton(
                        label = words.remove(n),
                        icon = PMIconRole.Remove,
                        iconOnly = true,
                        appearance = PMButtonAppearance.GhostNeutral,
                        size = PMControlSize.Sm,
                        disabled = def.steps.size <= 2,
                        onClick = { change(def.steps.filterIndexed { at, _ -> at != index }) },
                    )
                }
            }
            PMSelect(
                ariaLabel = words.stepType(n),
                options = options(StepType.entries.map { it.value to words.stepTypeLabel(it) }),
                value = step.type.value,
                onChange = { value ->
                    keyOf<StepType>(value)?.let { type -> change(def.steps.mapIndexed { at, other -> if (at == index) FunnelStep(type, null) else other }) }
                },
            )
            if (step.type == StepType.Feature) {
                PMCombobox(
                    ariaLabel = words.stepFeature(n),
                    placeholder = words.ANY_FEATURE,
                    clearable = true,
                    options = featureOptions,
                    value = step.feature,
                    onChange = { feature -> change(def.steps.mapIndexed { at, other -> if (at == index) other.copy(feature = feature) else other }) },
                )
            }
        }
    }
    PMInline {
        PMButton(
            label = words.ADD_STEP,
            icon = PMIconRole.Add,
            appearance = PMButtonAppearance.OutlineNeutral,
            size = PMControlSize.Sm,
            disabled = def.steps.size >= 5,
            onClick = { change(def.steps + FunnelStep(StepType.Feature, null)) },
        )
    }
    PMFormField(label = words.WINDOW, description = words.WINDOW_HELP) {
        PMNumberInput(
            value = def.windowDays.toDouble(),
            min = 1.0,
            max = 365.0,
            suffix = words.WINDOW_SUFFIX,
            onChange = { value -> value?.let { set(def.copy(windowDays = it.toInt().coerceIn(1, 365))) } },
        )
    }
    PMFormField(label = words.COMPARE_BY) {
        PMSelect(
            options = dimOptions(ACCOUNT_DIMS),
            emptyOption = words.NO_COMPARE,
            value = def.dim?.value,
            onChange = { value -> set(def.copy(dim = keyOf<Dim>(value))) },
        )
    }
    RangeField(session, def, set)
}

@Composable
private fun RetentionControls(session: Session, def: RetentionDef, set: (ReportDef) -> Unit) {
    val data = session.data
    PMFormField(label = words.EVERY) {
        PMSegmentedControl(
            label = words.EVERY,
            options = listOf(Every.Month, Every.Week).map { PMSegmentedControlOption(value = it.value, label = words.every(it)) },
            value = def.every.value,
            onChange = { value -> keyOf<Every>(value)?.let { set(def.copy(every = it)) } },
        )
    }
    PMFormField(label = words.FROM, description = words.FROM_HELP) {
        PMMonthInput(
            value = def.from,
            min = Time.isoOfDay(data.firstDay).take(7),
            max = Time.isoOfDay(data.lastDay).take(7),
            locale = session.state.settings.preferences.locale.value,
            onChange = { value -> value?.let { set(def.copy(from = it)) } },
        )
    }
    PMFormField(label = words.COHORTS) {
        PMSelect(
            options = options(listOf(4, 6, 9, 12).map { it.toString() to words.cohortCount(it) }),
            value = def.cohorts.toString(),
            onChange = { value -> value?.toIntOrNull()?.let { set(def.copy(cohorts = it)) } },
        )
    }
    PMFormField(label = words.COMING_BACK) {
        PMCombobox(
            placeholder = words.ANY_FEATURE,
            clearable = true,
            options = featureOptions,
            value = def.feature,
            onChange = { feature -> set(def.copy(feature = feature)) },
        )
    }
}

@Composable
private fun BreakdownControls(session: Session, def: BreakdownDef, set: (ReportDef) -> Unit) {
    val measure = Query.measureOf(def.measure)?.let(Query::measure)
    val dims = measure?.dims ?: ACCOUNT_DIMS
    MeasureField(def, def.measure) { key ->
        val next = Query.measure(key).dims
        set(def.copy(measure = key.value, dim = if (def.dim in next) def.dim else Dim.Plan, then = def.then?.takeIf { it in next }))
    }
    PMFormField(label = words.BY) {
        PMSelect(
            options = dimOptions(dims),
            value = def.dim.value,
            onChange = { value -> keyOf<Dim>(value)?.let { set(def.copy(dim = it, then = if (def.then == it) null else def.then)) } },
        )
    }
    RangeField(session, def, set)
    PMFormField(label = words.SHAPE) {
        PMSegmentedControl(
            label = words.SHAPE,
            options = BreakdownDisplay.entries.map { PMSegmentedControlOption(value = it.value, label = words.shape(it)) },
            value = def.display.value,
            onChange = { value -> keyOf<BreakdownDisplay>(value)?.let { set(def.copy(display = it)) } },
        )
    }
    if (def.display == BreakdownDisplay.Treemap) {
        PMFormField(label = words.THEN) {
            PMSelect(
                options = dimOptions(dims.filter { it != def.dim }),
                emptyOption = words.NO_THEN,
                value = def.then?.value,
                onChange = { value -> set(def.copy(then = keyOf<Dim>(value))) },
            )
        }
    }
}

@Composable
private fun DistributionControls(session: Session, def: DistributionDef, set: (ReportDef) -> Unit) {
    PMFormField(label = words.METRIC) {
        PMSelect(options = metricOptions, value = def.metric.value, onChange = { value -> keyOf<MetricKey>(value)?.let { set(def.copy(metric = it)) } })
    }
    PMFormField(label = words.BINS) {
        PMSelect(
            options = options(listOf(8, 12, 20, 30).map { it.toString() to words.binCount(it) }),
            emptyOption = words.AUTO_BINS,
            value = def.bins?.toString(),
            onChange = { value -> set(def.copy(bins = value?.toIntOrNull())) },
        )
    }
    RangeField(session, def, set)
}

@Composable
private fun ScatterControls(session: Session, def: ScatterDef, set: (ReportDef) -> Unit) {
    PMFormField(label = words.X) {
        PMSelect(options = metricOptions, value = def.x.value, onChange = { value -> keyOf<MetricKey>(value)?.let { set(def.copy(x = it)) } })
    }
    PMFormField(label = words.Y) {
        PMSelect(options = metricOptions, value = def.y.value, onChange = { value -> keyOf<MetricKey>(value)?.let { set(def.copy(y = it)) } })
    }
    PMFormField(label = words.SIZE) {
        PMSelect(options = metricOptions, emptyOption = words.NO_SIZE, value = def.size?.value, onChange = { value -> set(def.copy(size = keyOf<MetricKey>(value))) })
    }
    PMFormField(label = words.GROUP) {
        PMRadioGroup(
            options = ScatterGroup.entries.map { PMRadioOption(value = it.value, label = words.group(it)) },
            value = def.group.value,
            onChange = { value -> keyOf<ScatterGroup>(value)?.let { set(def.copy(group = it)) } },
        )
    }
    RangeField(session, def, set)
}

@Composable
private fun ProfileControls(session: Session, def: ProfileDef, set: (ReportDef) -> Unit) {
    val segments = session.state.segments
    val groupOptions = when (val by = def.by) {
        ProfileBy.Segment -> segments.map { PMMultiSelectOption(value = it.id, label = it.name) }
        is ProfileBy.Of -> Query.dimValues(by.dim).map { PMMultiSelectOption(value = it.key, label = it.label) }
    }
    val axesError = if (def.axes.size < 3 || def.axes.size > 6) words.AXES_ERROR else null
    PMFormField(label = words.PROFILE_BY) {
        PMSelect(
            options = options(listOf("segment" to words.SEGMENTS) + ACCOUNT_DIMS.map { it.value to Words.dimLabel(it) }),
            value = when (val by = def.by) {
                ProfileBy.Segment -> "segment"
                is ProfileBy.Of -> by.dim.value
            },
            onChange = { value ->
                val by = if (value == "segment") ProfileBy.Segment else keyOf<Dim>(value)?.let { ProfileBy.Of(it) }
                if (by != null && by != def.by) {
                    val groups = when (by) {
                        ProfileBy.Segment -> segments.take(3).map { it.id }
                        is ProfileBy.Of -> Query.dimValues(by.dim).take(3).map { it.key }
                    }
                    set(def.copy(by = by, groups = groups))
                }
            },
        )
    }
    PMFormField(label = words.PROFILE_GROUPS, description = words.PROFILE_GROUPS_HELP) {
        PMMultiSelect(options = groupOptions, value = def.groups, max = 3.0, onChange = { groups -> set(def.copy(groups = groups)) })
    }
    RangeField(session, def, set)
    PMFormField(label = words.AXES, error = axesError) {
        PMCheckboxGroup(
            options = AxisKey.entries.map { PMCheckboxGroupOption(value = it.value, label = Words.Report.axis(it), description = Words.Report.axisHelp(it)) },
            value = def.axes.map { it.value },
            // The axes keep the order the list names them in, whatever order they were ticked in.
            onChange = { axes -> set(def.copy(axes = AxisKey.entries.filter { it.value in axes })) },
        )
    }
}

/** A filter's values in words: `Plan: Team, Business +1`. */
private fun summary(filter: Filter): String {
    val labels = filter.values.map { key -> Query.dimValues(filter.dim).firstOrNull { it.key == key }?.label ?: key }
    val text = labels.take(2).joinToString(", ")
    val rest = labels.size - 2
    return Words.ReportPage.Filters.isText(Words.dimLabel(filter.dim), if (rest > 0) "$text +$rest" else text)
}

/**
 * Who and what a report counts: one segment, and a filter on each dimension. A filter keeps the
 * events or accounts whose value is one of those ticked.
 */
@Composable
fun Filters(session: Session, def: ReportDef, set: (ReportDef) -> Unit) {
    val words = Words.ReportPage.Filters
    // The dimension being edited, or `null` while a new filter is being added; closed is `false`.
    var editing by rememberSaveable { mutableStateOf<String?>(null) }
    var open by rememberSaveable { mutableStateOf(false) }
    val taken = def.filters.map { it.dim }.toSet()
    val free = Dim.entries.filter { it !in taken }
    val measure = when (def) {
        is TrendDef -> Query.measureOf(def.measure)?.let(Query::measure)
        is BreakdownDef -> Query.measureOf(def.measure)?.let(Query::measure)
        else -> null
    }
    val featureLost = measure != null && Dim.Feature in taken && Dim.Feature !in measure.dims
    PMStack(gap = PMSpaceStep.S3) {
        PMSelect(
            ariaLabel = words.SEGMENT,
            options = options(session.state.segments.map { it.id to it.name }),
            emptyOption = words.EVERYONE,
            value = def.segmentId,
            onChange = { segmentId -> set(def.scoped(segmentId = segmentId)) },
        )
        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
            def.filters.forEach { filter ->
                PMButton(
                    label = summary(filter),
                    ariaLabel = words.edit(Words.dimLabel(filter.dim)),
                    icon = PMIconRole.Filter,
                    trailingIcon = PMIconRole.Down,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    size = PMControlSize.Sm,
                    onClick = {
                        editing = filter.dim.value
                        open = true
                    },
                )
            }
            if (free.isNotEmpty()) {
                PMButton(
                    label = words.ADD,
                    icon = PMIconRole.Add,
                    appearance = PMButtonAppearance.GhostAccent,
                    size = PMControlSize.Sm,
                    onClick = {
                        editing = null
                        open = true
                    },
                )
            }
        }
        if (def.filters.isEmpty() && def.segmentId == null) Note(words.NONE)
        if (featureLost) Note(words.FEATURE_NOTE)
    }
    if (open) {
        val filter = def.filters.firstOrNull { it.dim.value == editing }
        FilterDrawer(
            filter = filter,
            free = free,
            onApply = { next ->
                set(def.scoped(filters = if (filter == null) def.filters + next else def.filters.map { if (it.dim == next.dim) next else it }))
                open = false
            },
            onRemove = filter?.let { { set(def.scoped(filters = def.filters.filter { it.dim != filter.dim })); open = false } },
            onClose = { open = false },
        )
    }
}

/** One filter: a dimension and the values of it to keep. */
@Composable
private fun FilterDrawer(filter: Filter?, free: List<Dim>, onApply: (Filter) -> Unit, onRemove: (() -> Unit)?, onClose: () -> Unit) {
    val words = Words.ReportPage.Filters
    var dim by rememberSaveable { mutableStateOf(filter?.dim ?: free.firstOrNull() ?: Dim.Plan) }
    var values by rememberSaveable { mutableStateOf(filter?.values ?: emptyList()) }
    PMDrawer(
        open = true,
        onOpenChange = { if (!it) onClose() },
        title = if (filter == null) words.ADD else words.edit(Words.dimLabel(filter.dim)),
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.Between, align = PMInlineAlign.Center) {
                if (onRemove != null) {
                    PMButton(label = words.remove(Words.dimLabel(dim)), appearance = PMButtonAppearance.GhostDanger, onClick = onRemove)
                } else {
                    PMButton(label = Words.Common.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                }
                PMButton(label = words.APPLY, appearance = PMButtonAppearance.SolidAccent, disabled = values.isEmpty(), onClick = { onApply(Filter(dim, values)) })
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            if (filter == null) {
                PMFormField(label = words.DIM) {
                    PMSelect(
                        options = options(free.map { it.value to Words.dimLabel(it) }),
                        value = dim.value,
                        onChange = { value ->
                            keyOf<Dim>(value)?.let {
                                dim = it
                                values = emptyList()
                            }
                        },
                    )
                }
            }
            PMFormField(label = words.VALUES, description = if (values.isEmpty()) words.PICK_ONE else null) {
                PMCheckboxGroup(
                    options = Query.dimValues(dim).map { PMCheckboxGroupOption(value = it.key, label = it.label) },
                    value = values,
                    onChange = { values = it },
                )
            }
        }
    }
}
