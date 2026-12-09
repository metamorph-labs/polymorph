// A report's definition as controls (`screens/report/Controls.tsx` and `Filters.tsx`): the controls
// of its kind, then who it counts, a segment and a filter on each dimension. Every change hands a
// new definition to `set`, which the page keeps as a draft and runs at once. On a phone the
// controls stand in one column, and a filter is written in a Drawer from the foot of the screen,
// where the web opens a popover. These views hold no state: the report's route holds the filter
// being written.

import PolymorphUI
import SwiftUI

private typealias Define = Words.ReportPage.Define

private let measureOptions = options(MeasureKey.allCases.map { ($0.rawValue, Words.measureLabel($0)) })
private let metricOptions = options(MetricKey.allCases.map { ($0.rawValue, Words.metricLabel($0)) })
private let featureOptions = Catalog.features.map { PMComboboxOption(value: $0.key, label: $0.label) }

private func dimOptions(_ dims: [Dim]) -> [PMSelectOptionEntry] {
  options(dims.map { ($0.rawValue, Words.dimLabel($0)) })
}

/// A secondary line under a control, the size a note takes.
struct ReportNote: View {
  let text: String

  init(_ text: String) {
    self.text = text
  }

  var body: some View {
    PMText(text, size: .sm, tone: .secondary)
  }
}

/// The definition: the controls of the report's kind, then its filters.
struct ReportDefinition: View {
  let def: ReportDef
  let session: Session
  let set: @MainActor (ReportDef) -> Void
  /// Annotates a date, from a trend's controls.
  let onAnnotate: @MainActor () -> Void
  /// Opens the filter on a dimension in the drawer, or a new filter with nil.
  let onEditFilter: @MainActor (Dim?) -> Void

  var body: some View {
    PMStack(gap: .s6) {
      controls
      ReportFilters(def: def, segments: session.state.segments, set: set, onEdit: onEditFilter)
    }
  }

  @ViewBuilder
  private var controls: some View {
    switch def {
    case .trend(let trend):
      TrendControls(def: trend, session: session, set: { set(.trend($0)) }, onAnnotate: onAnnotate)
    case .funnel(let funnel):
      FunnelControls(def: funnel, session: session, set: { set(.funnel($0)) })
    case .retention(let retention):
      RetentionControls(def: retention, session: session, set: { set(.retention($0)) })
    case .breakdown(let breakdown):
      BreakdownControls(def: breakdown, session: session, set: { set(.breakdown($0)) })
    case .distribution(let distribution):
      DistributionControls(def: distribution, session: session, set: { set(.distribution($0)) })
    case .scatter(let scatter):
      ScatterControls(def: scatter, session: session, set: { set(.scatter($0)) })
    case .profile(let profile):
      ProfileControls(def: profile, session: session, set: { set(.profile($0)) })
    }
  }
}

// MARK: - Shared fields

/// The dates a report covers: a stretch that moves with the data, or two fixed days.
private struct RangeField: View {
  let range: RangeChoice
  let session: Session
  let set: @MainActor (RangeChoice) -> Void

  var body: some View {
    let data = session.data
    let preferences = session.state.settings.preferences
    PMStack(gap: .s5) {
      PMFormField(label: Define.range) {
        PMSelect(
          options: options(
            Preset.allCases.map { ($0.rawValue, Words.presetLabel($0)) } + [(ReportRange.custom, Define.custom)]),
          value: ReportRange.key(range),
          onChange: { key in
            if let key, let next = ReportRange.choose(key, from: range, lastDay: data.lastDay) { set(next) }
          })
      }
      if case .dates = range {
        let days = Time.resolveRange(range, data.lastDay)
        PMFormField(label: Define.customLabel) {
          PMDateRangePicker(
            value: PMDateRange(start: Days.calendarDate(days.start), end: Days.calendarDate(days.end)),
            onChange: { picked in
              if let picked { set(ReportRange.dates(Days.day(picked.start), Days.day(picked.end))) }
            },
            minValue: Days.calendarDate(data.firstDay), maxValue: Days.calendarDate(data.lastDay),
            locale: preferences.locale.rawValue, firstDayOfWeek: preferences.weekStart.firstDayOfWeek)
        }
      }
    }
  }
}

/// What a trend or a breakdown measures, with what the measure counts under it. A measure
/// Tidemark no longer has is named in the field's error.
private struct MeasureField: View {
  let measure: String
  let set: @MainActor (MeasureKey) -> Void

  var body: some View {
    let key = Query.measureOf(measure)
    PMFormField(
      label: Define.measure, description: key.map(Words.measureHelp),
      error: key == nil ? Words.Report.Errors.measure(measure) : nil
    ) {
      PMSelect(
        options: measureOptions, invalid: key == nil, value: key?.rawValue,
        onChange: { value in
          if let next = value.flatMap(Query.measureOf) { set(next) }
        })
    }
  }
}

/// The feature a step or a return counts, or any feature when cleared.
private struct FeatureField: View {
  let feature: String?
  let label: String?
  let set: @MainActor (String?) -> Void

  var body: some View {
    PMCombobox(
      options: featureOptions, value: feature, onChange: { set($0) }, clearable: true,
      placeholder: Define.anyFeature, ariaLabel: label)
  }
}

// MARK: - Each kind

private struct TrendControls: View {
  let def: TrendDef
  let session: Session
  let set: @MainActor (TrendDef) -> Void
  let onAnnotate: @MainActor () -> Void

  var body: some View {
    let dims = Query.measureOf(def.measure).map { Query.measure($0).dims } ?? reportAccountDims
    PMStack(gap: .s5) {
      MeasureField(measure: def.measure) { set(def.measuring($0)) }
      PMFormField(label: Define.breakdown) {
        PMSelect(
          options: dimOptions(dims), emptyOption: Define.none, value: def.dim?.rawValue,
          onChange: { value in
            var next = def
            next.dim = value.flatMap(Dim.init(rawValue:))
            set(next)
          })
      }
      RangeField(range: def.range, session: session) { range in
        var next = def
        next.range = range
        set(next)
      }
      PMFormField(label: Define.grain) {
        PMSegmentedControl(
          options: [PMSegmentedControlOption(value: Define.auto, label: Define.auto)]
            + Grain.allCases.map { PMSegmentedControlOption(value: $0.rawValue, label: Words.grainLabel($0)) },
          label: Define.grain, value: def.grain?.rawValue ?? Define.auto,
          onChange: { value in
            var next = def
            next.grain = Grain(rawValue: value)
            set(next)
          })
      }
      PMFormField(label: Define.display) {
        PMSegmentedControl(
          options: TrendDisplay.allCases.map { PMSegmentedControlOption(value: $0.rawValue, label: Define.display($0)) },
          label: Define.display, value: def.display.rawValue,
          onChange: { value in
            guard let display = TrendDisplay(rawValue: value) else { return }
            var next = def
            next.display = display
            set(next)
          })
      }
      PMStack(gap: .s3) {
        PMCheckbox(
          label: Define.compare, checked: def.compare && def.dim == nil ? .checked : .unchecked,
          onCheckedChange: { checked in
            var next = def
            next.compare = checked == .checked
            set(next)
          },
          disabled: def.dim != nil)
        if def.dim != nil { ReportNote(Define.compareOff) }
        PMCheckbox(
          label: Define.annotations, checked: def.annotations ? .checked : .unchecked,
          onCheckedChange: { checked in
            var next = def
            next.annotations = checked == .checked
            set(next)
          })
        PMInline {
          PMButton(
            label: Define.annotate, appearance: .ghostAccent, size: .sm, icon: .add, onClick: onAnnotate)
        }
      }
    }
  }
}

private struct FunnelControls: View {
  let def: FunnelDef
  let session: Session
  let set: @MainActor (FunnelDef) -> Void

  var body: some View {
    PMStack(gap: .s5) {
      PMStack(gap: .s2) {
        PMHeading(Define.steps, level: .level3, size: .md)
        ReportNote(Define.stepsHelp)
      }
      PMStack(gap: .s3) {
        ForEach(Array(def.steps.enumerated()), id: \.offset) { index, step in
          stepCard(index, step)
        }
      }
      PMInline {
        PMButton(
          label: Define.addStep, appearance: .outlineNeutral, size: .sm, icon: .add,
          disabled: def.steps.count >= FunnelDef.mostSteps, onClick: { set(def.addingStep()) })
      }
      PMFormField(label: Define.window, description: Define.windowHelp) {
        PMNumberInput(
          value: Double(def.windowDays),
          onChange: { value in
            guard let value else { return }
            var next = def
            next.windowDays = min(365, max(1, Int(value.rounded())))
            set(next)
          },
          min: 1, max: 365, step: 1, suffix: Define.windowSuffix)
      }
      PMFormField(label: Define.compareBy) {
        PMSelect(
          options: dimOptions(reportAccountDims), emptyOption: Define.noCompare, value: def.dim?.rawValue,
          onChange: { value in
            var next = def
            next.dim = value.flatMap(Dim.init(rawValue:))
            set(next)
          })
      }
      RangeField(range: def.range, session: session) { range in
        var next = def
        next.range = range
        set(next)
      }
    }
  }

  /// One step: its number and its moves, then what it is.
  private func stepCard(_ index: Int, _ step: FunnelStep) -> some View {
    let n = index + 1
    return PMCard(
      title: Define.step(n), headingLevel: .headingLevel4,
      trailing: {
        PMInline(gap: .s1, align: .center) {
          PMButton(
            label: Define.up(n), appearance: .ghostNeutral, size: .sm, icon: .up, iconOnly: true,
            disabled: index == 0, onClick: { set(def.movingStep(index, by: -1)) })
          PMButton(
            label: Define.down(n), appearance: .ghostNeutral, size: .sm, icon: .down, iconOnly: true,
            disabled: index == def.steps.count - 1, onClick: { set(def.movingStep(index, by: 1)) })
          PMButton(
            label: Define.remove(n), appearance: .ghostNeutral, size: .sm, icon: .remove, iconOnly: true,
            disabled: def.steps.count <= FunnelDef.fewestSteps, onClick: { set(def.removingStep(index)) })
        }
      },
      size: .sm
    ) {
      PMStack(gap: .s2) {
        PMSelect(
          options: options(StepType.allCases.map { ($0.rawValue, Define.stepTypeLabel($0)) }),
          value: step.type.rawValue,
          onChange: { value in
            if let type = value.flatMap(StepType.init(rawValue:)) { set(def.typingStep(index, type)) }
          },
          ariaLabel: Define.stepType(n))
        if step.type == .feature {
          FeatureField(feature: step.feature, label: Define.stepFeature(n)) { set(def.featuringStep(index, $0)) }
        }
      }
    }
  }
}

private struct RetentionControls: View {
  let def: RetentionDef
  let session: Session
  let set: @MainActor (RetentionDef) -> Void

  var body: some View {
    let data = session.data
    PMStack(gap: .s5) {
      PMFormField(label: Define.every) {
        PMSegmentedControl(
          options: [Every.month, Every.week].map { PMSegmentedControlOption(value: $0.rawValue, label: Define.every($0)) },
          label: Define.every, value: def.every.rawValue,
          onChange: { value in
            guard let every = Every(rawValue: value) else { return }
            var next = def
            next.every = every
            set(next)
          })
      }
      PMFormField(label: Define.from, description: Define.fromHelp) {
        PMMonthInput(
          value: def.from,
          onChange: { value in
            guard let value else { return }
            var next = def
            next.from = value
            set(next)
          },
          min: String(Time.isoOfDay(data.firstDay).prefix(7)), max: String(Time.isoOfDay(data.lastDay).prefix(7)),
          locale: session.state.settings.preferences.locale.rawValue)
      }
      PMFormField(label: Define.cohorts) {
        PMSelect(
          options: options([4, 6, 9, 12].map { (String($0), Define.cohortCount($0)) }), value: String(def.cohorts),
          onChange: { value in
            guard let count = value.flatMap(Int.init) else { return }
            var next = def
            next.cohorts = count
            set(next)
          })
      }
      PMFormField(label: Define.comingBack) {
        FeatureField(feature: def.feature, label: nil) { feature in
          var next = def
          next.feature = feature
          set(next)
        }
      }
    }
  }
}

private struct BreakdownControls: View {
  let def: BreakdownDef
  let session: Session
  let set: @MainActor (BreakdownDef) -> Void

  var body: some View {
    let dims = Query.measureOf(def.measure).map { Query.measure($0).dims } ?? reportAccountDims
    PMStack(gap: .s5) {
      MeasureField(measure: def.measure) { set(def.measuring($0)) }
      PMFormField(label: Define.by) {
        PMSelect(
          options: dimOptions(dims), value: def.dim.rawValue,
          onChange: { value in
            if let dim = value.flatMap(Dim.init(rawValue:)) { set(def.splitting(by: dim)) }
          })
      }
      RangeField(range: def.range, session: session) { range in
        var next = def
        next.range = range
        set(next)
      }
      PMFormField(label: Define.shape) {
        PMSegmentedControl(
          options: BreakdownDisplay.allCases.map { PMSegmentedControlOption(value: $0.rawValue, label: Define.shape($0)) },
          label: Define.shape, value: def.display.rawValue,
          onChange: { value in
            guard let display = BreakdownDisplay(rawValue: value) else { return }
            var next = def
            next.display = display
            set(next)
          })
      }
      if def.display == .treemap {
        PMFormField(label: Define.then) {
          PMSelect(
            options: dimOptions(dims.filter { $0 != def.dim }), emptyOption: Define.noThen, value: def.then?.rawValue,
            onChange: { value in
              var next = def
              next.then = value.flatMap(Dim.init(rawValue:))
              set(next)
            })
        }
      }
    }
  }
}

private struct DistributionControls: View {
  let def: DistributionDef
  let session: Session
  let set: @MainActor (DistributionDef) -> Void

  var body: some View {
    PMStack(gap: .s5) {
      PMFormField(label: Define.metric) {
        PMSelect(
          options: metricOptions, value: def.metric.rawValue,
          onChange: { value in
            guard let metric = value.flatMap(MetricKey.init(rawValue:)) else { return }
            var next = def
            next.metric = metric
            set(next)
          })
      }
      PMFormField(label: Define.bins) {
        PMSelect(
          options: options([8, 12, 20, 30].map { (String($0), Define.binCount($0)) }), emptyOption: Define.autoBins,
          value: def.bins.map(String.init),
          onChange: { value in
            var next = def
            next.bins = value.flatMap(Int.init)
            set(next)
          })
      }
      RangeField(range: def.range, session: session) { range in
        var next = def
        next.range = range
        set(next)
      }
    }
  }
}

private struct ScatterControls: View {
  let def: ScatterDef
  let session: Session
  let set: @MainActor (ScatterDef) -> Void

  var body: some View {
    PMStack(gap: .s5) {
      PMFormField(label: Define.x) {
        PMSelect(
          options: metricOptions, value: def.x.rawValue,
          onChange: { value in
            guard let metric = value.flatMap(MetricKey.init(rawValue:)) else { return }
            var next = def
            next.x = metric
            set(next)
          })
      }
      PMFormField(label: Define.y) {
        PMSelect(
          options: metricOptions, value: def.y.rawValue,
          onChange: { value in
            guard let metric = value.flatMap(MetricKey.init(rawValue:)) else { return }
            var next = def
            next.y = metric
            set(next)
          })
      }
      PMFormField(label: Define.size) {
        PMSelect(
          options: metricOptions, emptyOption: Define.noSize, value: def.size?.rawValue,
          onChange: { value in
            var next = def
            next.size = value.flatMap(MetricKey.init(rawValue:))
            set(next)
          })
      }
      PMFormField(label: Define.group) {
        PMRadioGroup(
          options: ScatterGroup.allCases.map { PMRadioOption(value: $0.rawValue, label: Define.group($0)) },
          value: def.group.rawValue,
          onChange: { value in
            guard let group = ScatterGroup(rawValue: value) else { return }
            var next = def
            next.group = group
            set(next)
          })
      }
      RangeField(range: def.range, session: session) { range in
        var next = def
        next.range = range
        set(next)
      }
    }
  }
}

private struct ProfileControls: View {
  let def: ProfileDef
  let session: Session
  let set: @MainActor (ProfileDef) -> Void

  var body: some View {
    let segments = session.state.segments
    let groups: [PMMultiSelectOption] =
      switch def.by {
      case .segment: segments.map { PMMultiSelectOption(value: $0.id, label: $0.name) }
      case .of(let dim): Query.dimValues(dim).map { PMMultiSelectOption(value: $0.key, label: $0.label) }
      }
    let axesError = def.axes.count < 3 || def.axes.count > 6 ? Define.axesError : nil
    PMStack(gap: .s5) {
      PMFormField(label: Define.profileBy) {
        PMSelect(
          options: options([("segment", Define.segments)] + reportAccountDims.map { ($0.rawValue, Words.dimLabel($0)) }),
          value: def.byKey,
          onChange: { value in
            if let by = value.flatMap(ProfileDef.by) { set(def.comparing(by, segments: segments)) }
          })
      }
      PMFormField(label: Define.profileGroups, description: Define.profileGroupsHelp) {
        PMMultiSelect(
          options: groups, value: def.groups,
          onChange: { chosen in
            var next = def
            next.groups = chosen
            set(next)
          },
          max: Double(ProfileDef.mostGroups))
      }
      RangeField(range: def.range, session: session) { range in
        var next = def
        next.range = range
        set(next)
      }
      PMFormField(label: Define.axes, error: axesError) {
        PMCheckboxGroup(
          options: AxisKey.allCases.map {
            PMCheckboxGroupOption(value: $0.rawValue, label: Words.Report.axis($0), description: Words.Report.axisHelp($0))
          },
          value: def.axes.map(\.rawValue), onChange: { set(def.measuring($0)) }, invalid: axesError != nil)
      }
    }
  }
}

// MARK: - Filters

/// Who a report counts: one segment, and a filter on each dimension. A filter is a Button that
/// opens it in the drawer; another adds one.
private struct ReportFilters: View {
  let def: ReportDef
  let segments: [Segment]
  let set: @MainActor (ReportDef) -> Void
  let onEdit: @MainActor (Dim?) -> Void

  private typealias Filters = Words.ReportPage.Filters

  var body: some View {
    PMStack(gap: .s4) {
      PMHeading(Filters.title, level: .level3, size: .md)
      PMFormField(label: Filters.segment) {
        PMSelect(
          options: options(segments.map { ($0.id, $0.name) }), emptyOption: Filters.everyone,
          value: def.segmentId,
          onChange: { segmentId in
            var next = def
            next.segmentId = segmentId
            set(next)
          })
      }
      if !def.filters.isEmpty || !def.freeDims.isEmpty {
        PMInline(gap: .s2, align: .center, wrap: true) {
          ForEach(def.filters, id: \.dim) { filter in
            PMButton(
              label: reportFilterSummary(filter), appearance: .outlineNeutral, size: .sm, icon: .filter,
              trailingIcon: .down, onClick: { onEdit(filter.dim) },
              ariaLabel: Filters.edit(Words.dimLabel(filter.dim)))
          }
          if !def.freeDims.isEmpty {
            PMButton(
              label: Filters.add, appearance: .ghostAccent, size: .sm, icon: .add, onClick: { onEdit(nil) })
          }
        }
      }
      if !def.narrowed { ReportNote(Filters.none) }
      if def.featureFilterLosesEvents { ReportNote(Filters.featureNote) }
    }
  }
}

/// The drawer a filter is written in: the dimension of a new filter, and the values to keep. It
/// shows while `edit` is set.
struct ReportFilterDrawer: View {
  let edit: ReportFilterEdit?
  let free: [Dim]
  let onChange: @MainActor (ReportFilterEdit) -> Void
  let onApply: @MainActor (Filter) -> Void
  let onRemove: @MainActor (Dim) -> Void
  let onClose: @MainActor () -> Void

  private typealias Filters = Words.ReportPage.Filters

  var body: some View {
    let title =
      edit.map { $0.editing == nil ? Filters.add : Filters.edit(Words.dimLabel($0.dim)) } ?? Filters.add
    PMDrawer(
      title: title, side: .bottom, open: edit != nil,
      onOpenChange: { open in if !open { onClose() } },
      footer: {
        if let edit {
          PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
            if let editing = edit.editing {
              PMButton(
                label: Filters.remove(Words.dimLabel(editing)), appearance: .ghostDanger,
                onClick: { onRemove(editing) })
            }
            PMInline(gap: .s2, align: .center) {
              PMButton(label: Words.Common.cancel, appearance: .ghostNeutral, onClick: onClose)
              PMButton(
                label: Filters.apply, appearance: .solidAccent, disabled: edit.filter == nil,
                onClick: { if let filter = edit.filter { onApply(filter) } })
            }
          }
        }
      }
    ) {
      if let edit {
        PMStack(gap: .s5) {
          if edit.editing == nil {
            PMFormField(label: Filters.dim) {
              PMSelect(
                options: dimOptions(free), value: edit.dim.rawValue,
                onChange: { value in
                  if let dim = value.flatMap(Dim.init(rawValue:)) { onChange(edit.on(dim)) }
                })
            }
          }
          PMFormField(label: Filters.values, description: edit.values.isEmpty ? Filters.pickOne : nil) {
            PMCheckboxGroup(
              options: Query.dimValues(edit.dim).map { PMCheckboxGroupOption(value: $0.key, label: $0.label) },
              value: edit.values,
              onChange: { values in
                var next = edit
                next.values = values
                onChange(next)
              },
              ariaLabel: AppWords.Report.filterValues)
          }
        }
      }
    }
  }
}
