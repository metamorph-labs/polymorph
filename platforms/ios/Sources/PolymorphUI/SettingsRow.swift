// SettingsRow (`design/components/settings-row.md`): a label and a description
// beside one control, for settings screens. `PMSettingsRow.Group` is a section:
// its title is the overline heading (the section-heading recipe), and its rows
// share one Card-like surface, separated by rules that reach the surface's
// edges. No error surface: a setting applies at once and reports failure in a
// Toast; a screen that validates is a FormPage.
//
// The row labels its control, as the web sets `aria-labelledby` and
// `aria-describedby` on it. A field control (a Select, an Input) is its own
// element, named by the row's label and described by its description through
// the field context, as a FormField's is, so a control UIKit hosts is
// published once. Any other control is combined into one element with the
// row: named by the row's label, with the description as its hint and the
// control's own value and actions; a control that shows its own words (a
// Button's label, a Link's text, the label a Switch or Checkbox draws) keeps
// them as the name, and the row's label goes first in the hint, so a person
// who speaks the words they see names it (WCAG 2.5.3). A Text in the control
// slot is words, not a control: the row reads its label, then the words, as
// the system reads a labelled value. The control never grows; the text column takes the room. When the room beside
// the control is less than the text column's basis, twice `space-9`, the
// control moves under the text, at its start, `space-3` below, and is at most
// the row's width, as the web's row wraps: a large text size or a wide
// control stacks the row instead of pushing the control past the screen.
//
// Each row in a group draws the rule above it; the group lifts its rows by one
// rule's thickness under the surface's clip, so the first row's rule is hidden
// and the surface's own border is the outer edge. A row on its own draws none.

import PolymorphTokens
import SwiftUI

public struct PMSettingsRow: PMSettingsRowRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmRuledRows) private var ruled
  /// What the control reported: a field control, and a name of its own.
  @State private var control = PMFieldControl(reported: false)
  @State private var ownName: String?
  /// Whether the control is words to read (a Text), not a control.
  @State private var staticWords = false
  private let props: PMSettingsRowProps

  public init(props: PMSettingsRowProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space

    PMSettingsRowLayout(
      gap: space.s6, rowGap: space.s3, basis: space.s9 * PMRecipe.settingsRowTextBasis
    ) {
      VStack(alignment: .leading, spacing: space.s1) {
        Text(props.label)
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(theme.colors.textPrimary.color)
          // Read first in the row's element when the control is words.
          .accessibilityHidden(!readsWords)
        if let description = props.description {
          Text(description)
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(theme.colors.textSecondary.color)
            .frame(maxWidth: space.s10 * PMRecipe.settingsRowMeasure, alignment: .leading)
            .accessibilityHidden(true)
        }
      }
      .multilineTextAlignment(.leading)
      .fixedSize(horizontal: false, vertical: true)
      .frame(maxWidth: .infinity, alignment: .leading)

      props.control
        // A field control names itself by the row's label, as a FormField's does.
        .environment(\.pmField, namesItself ? field : nil)
    }
    .padding(.vertical, space.s4)
    .padding(.horizontal, space.s6)
    .overlay(alignment: .top) {
      if ruled {
        PMRule(theme.colors.borderSubtle)
      }
    }
    .modifier(
      PMRowElement(
        names: namesItself, label: readsWords ? nil : ownName ?? props.label, hint: hint))
    .onPreferenceChange(PMFieldControlKey.self) { control = $0 }
    .onPreferenceChange(PMStaticWordsKey.self) { staticWords = $0 }
    .onPreferenceChange(PMOwnNameKey.self) { ownName = $0 }
    .pmMember("SettingsRow", props.description == nil ? [:] : ["described": "true"])
  }

  /// Whether the control names itself: a field control other than a
  /// row-labelled one (Switch, Checkbox, which the row draws the label for).
  /// A field control UIKit hosts, a Select's menu button, cannot be combined
  /// into the row, so combining it would publish it twice.
  private var namesItself: Bool {
    control.reported && !control.rowLabelled
  }

  /// Whether the control is words and not a control (a Text): the row is read
  /// as the system reads a labelled value, its label, then the words, which
  /// a name in place of the label would drop.
  private var readsWords: Bool {
    staticWords && !control.reported && ownName == nil
  }

  /// The field the row is to a field control: its label and its description.
  private var field: PMFieldContext {
    PMFieldContext(label: props.label, hint: props.description, required: false, invalid: false)
  }

  /// The row's hint: the description, the web's `aria-describedby`, and the
  /// row's label before it when a control keeps its own words as its name.
  private var hint: String? {
    guard ownName != nil else { return props.description }
    return [props.label, props.description].compactMap { $0 }.joined(separator: ", ")
  }
}

/// The row as accessibility reads it. A field control is its own element,
/// named by the row's label through the field context, and the row's text is
/// hidden. Any other control is combined into the row: one element named by
/// the row's label, or by the control's own words when it draws them, with the
/// hint after it.
private struct PMRowElement: ViewModifier {
  let names: Bool
  /// The element's name, or `nil` to keep what the row's parts read, in order.
  let label: String?
  let hint: String?

  func body(content: Content) -> some View {
    if names {
      content.accessibilityElement(children: .contain)
    } else if let label {
      content
        .accessibilityElement(children: .combine)
        .accessibilityLabel(Text(label))
        .pmAccessibilityHint(hint)
    } else {
      content
        .accessibilityElement(children: .combine)
        .pmAccessibilityHint(hint)
    }
  }
}

/// The row's two parts, the text column and the control: side by side, the
/// control at its natural size at the end and centred on the row, or, when the
/// room beside it is less than `basis`, the control under the text at the
/// start, at most the row's width.
struct PMSettingsRowLayout: Layout {
  let gap: CGFloat
  let rowGap: CGFloat
  let basis: CGFloat

  private func arrange(_ width: CGFloat, _ subviews: Subviews) -> (
    stacked: Bool, text: CGSize, control: CGSize
  ) {
    guard subviews.count == 2 else { return (false, .zero, .zero) }
    let natural = subviews[1].sizeThatFits(.unspecified)
    if width - natural.width - gap < basis {
      let text = subviews[0].sizeThatFits(ProposedViewSize(width: width, height: nil))
      let control = subviews[1].sizeThatFits(
        ProposedViewSize(width: min(natural.width, width), height: nil))
      return (true, text, CGSize(width: min(control.width, width), height: control.height))
    }
    let text = subviews[0].sizeThatFits(
      ProposedViewSize(width: width - natural.width - gap, height: nil))
    return (false, text, natural)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard subviews.count == 2 else { return .zero }
    let width =
      proposal.width.flatMap { $0.isFinite ? $0 : nil }
      ?? subviews[0].sizeThatFits(.unspecified).width + gap
        + subviews[1].sizeThatFits(.unspecified).width
    let (stacked, text, control) = arrange(width, subviews)
    let height =
      stacked ? text.height + rowGap + control.height : max(text.height, control.height)
    return CGSize(width: width, height: height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    guard subviews.count == 2 else { return }
    let (stacked, text, control) = arrange(bounds.width, subviews)
    if stacked {
      subviews[0].place(
        at: CGPoint(x: bounds.minX, y: bounds.minY), anchor: .topLeading,
        proposal: ProposedViewSize(width: bounds.width, height: text.height))
      subviews[1].place(
        at: CGPoint(x: bounds.minX, y: bounds.minY + text.height + rowGap), anchor: .topLeading,
        proposal: ProposedViewSize(control))
    } else {
      subviews[0].place(
        at: CGPoint(x: bounds.minX, y: bounds.midY), anchor: .leading,
        proposal: ProposedViewSize(width: bounds.width - control.width - gap, height: text.height))
      subviews[1].place(
        at: CGPoint(x: bounds.maxX, y: bounds.midY), anchor: .trailing,
        proposal: ProposedViewSize(control))
    }
  }
}

private struct PMRuledRowsKey: EnvironmentKey {
  static let defaultValue = false
}

extension EnvironmentValues {
  /// Whether a SettingsRow draws the rule above it: inside a group, where rows
  /// are separated; a row on its own draws none.
  fileprivate var pmRuledRows: Bool {
    get { self[PMRuledRowsKey.self] }
    set { self[PMRuledRowsKey.self] = newValue }
  }
}

extension PMSettingsRow {
  /// A section of settings: the overline title, then the rows on one surface.
  public struct Group: View {
    @Environment(\.pmTheme) private var theme
    private let props: PMSettingsRowGroupProps

    public init(props: PMSettingsRowGroupProps) {
      self.props = props
    }

    public var body: some View {
      let space = theme.defaultDensity.space
      let shape = RoundedRectangle(cornerRadius: theme.radius.surface)

      VStack(alignment: .leading, spacing: space.s2) {
        // Capitals are drawn only: the title is spoken as written.
        Text(props.title)
          .textCase(theme.overlineCase.textCase)
          .pmTextStyle(theme.text.xs)
          .foregroundStyle(theme.colors.textSecondary.color)
          .accessibilityLabel(Text(props.title))
          .accessibilityAddTraits(.isHeader)
          .accessibilityHeading(.h2)

        VStack(spacing: 0) {
          props.children
        }
        .environment(\.pmRuledRows, true)
        .padding(.top, -PMRule.thickness)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(theme.colors.bgSurface.color)
        .clipShape(shape)
        .overlay { shape.strokeBorder(theme.colors.borderSubtle.color, lineWidth: 1) }
        .pmInsetShadow(theme.insetTop, in: shape)
        .pmShadow(theme.shadows.resting)
      }
      .accessibilityElement(children: .contain)
      // The part's identity: the member's name with the part, as the harness
      // reads one identifier per root.
      .pmMember("SettingsRow", ["part": "group"])
    }
  }
}

/// SettingsRow's states, from the spec: a group of three rows (two Switches
/// and a Button), a row without a description, and a row on its own. A Switch
/// is named by the row; a Button that shows its label keeps it as its name.
public struct SettingsRowStates: PMStates {
  public let member = "SettingsRow"

  public init() {}

  private static let group = "Notifications"
  private static let email = "Email digests"
  private static let emailNote = "A summary of open tickets every morning."
  private static let mobile = "Mobile push"
  private static let export = "Export data"
  private static let exportNote = "A CSV of every ticket in this workspace."
  private static let download = "Download"

  private func toggle(on: Bool = false) -> PMContent {
    AnyView(PMSwitch(props: PMSwitchProps(defaultChecked: on)))
  }

  private func button(_ label: String) -> PMContent {
    AnyView(PMButton(props: PMButtonProps(label: label, appearance: .outlineNeutral, size: .sm)))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("row", expect: ["described": "true", "label": Self.email]) {
        PMSettingsRow(
          props: PMSettingsRowProps(
            label: Self.email, control: toggle(on: true), description: Self.emailNote))
      },
      PMStateEntry("row without description", expect: ["label": Self.mobile]) {
        PMSettingsRow(props: PMSettingsRowProps(label: Self.mobile, control: toggle()))
      },
      PMStateEntry("group of three rows", expect: ["part": "group"]) {
        PMSettingsRow.Group(
          props: PMSettingsRowGroupProps(
            title: Self.group,
            children: AnyView(
              Group {
                PMSettingsRow(
                  props: PMSettingsRowProps(
                    label: Self.email, control: toggle(on: true), description: Self.emailNote))
                PMSettingsRow(
                  props: PMSettingsRowProps(label: Self.mobile, control: toggle()))
                PMSettingsRow(
                  props: PMSettingsRowProps(
                    label: Self.export, control: button(Self.download),
                    description: Self.exportNote))
              })))
      },
    ]
  }
}
