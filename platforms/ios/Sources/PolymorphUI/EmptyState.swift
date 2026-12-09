// EmptyState (`design/components/empty-state.md`): the message a view shows
// when there is nothing to show, for first runs, filters that match nothing
// and error-empty cases alike. Guidance, not an alarm: a muted glyph on a
// subtle wash whatever the case, a title that states the situation, what to do
// about it, and at most two actions, in a centred row that wraps.
//
// No entrance motion of its own: the fade belongs to whatever swapped the
// content out (ListPage's body), because a fade on first paint would animate a
// page load. Plain content, read in order, with no live region.

import PolymorphTokens
import SwiftUI

public struct PMEmptyState: PMEmptyStateRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMEmptyStateProps

  public init(props: PMEmptyStateProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let icon = props.icon ?? .inbox

    VStack(spacing: space.s4) {
      PMIconView(icon, size: .lg)
        .foregroundStyle(theme.colors.textMuted.color)
        .padding(space.s4)
        .background(theme.colors.neutralSubtle.color, in: .circle)

      // The web's heading at `headingLevel`: one a VoiceOver user can move to,
      // at the level the outline gives it; every level draws the same.
      Text(props.title)
        .pmTextStyle(theme.text.lg)
        .foregroundStyle(theme.colors.textPrimary.color)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityAddTraits(.isHeader)
        .accessibilityHeading(Self.heading(props.headingLevel ?? .headingLevel2))

      if let description = props.description {
        Text(description)
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(theme.colors.textSecondary.color)
          .fixedSize(horizontal: false, vertical: true)
          // A line length, not a width: five of the largest space step.
          .frame(maxWidth: space.s10 * PMRecipe.emptyStateMeasure)
      }

      if props.action != nil || props.secondaryAction != nil {
        // A wrapping row, centred: the second action goes under the first
        // where both do not fit on one line, as the web's wrapping Inline does.
        PMInlineLayout(gap: space.s3, align: .center, justify: .center, wrap: true) {
          props.action
          props.secondaryAction
        }
        // One space step beyond the gap, to set the actions apart from the text.
        .padding(.top, space.s2)
      }
    }
    .multilineTextAlignment(.center)
    .frame(maxWidth: .infinity)
    .padding(.vertical, space.s8)
    .padding(.horizontal, space.s6)
    .accessibilityElement(children: .contain)
    .pmMember(
      "EmptyState",
      [
        "icon": icon.rawValue,
        "headingLevel": String((props.headingLevel ?? .headingLevel2).rawValue),
      ])
  }

  private static func heading(_ level: PMEmptyStateHeadingLevel) -> AccessibilityHeadingLevel {
    switch level {
    case .headingLevel2: .h2
    case .headingLevel3: .h3
    case .headingLevel4: .h4
    }
  }
}

/// EmptyState's states, from the spec's States table. The actions are Buttons,
/// as the spec's convention names them: `soft`/`accent` and `ghost`.
public struct EmptyStateStates: PMStates {
  public let member = "EmptyState"

  public init() {}

  private static let title = "No tickets yet"
  private static let description = "Tickets your customers open by email or chat appear here."
  private static let create = "New ticket"
  private static let importLabel = "Import tickets"
  private static let noResults = "No results match"
  private static let clear = "Clear filters"

  private func button(
    _ label: String, _ appearance: PMButtonAppearance, icon: PMIconRole? = nil
  ) -> PMContent {
    AnyView(PMButton(props: PMButtonProps(label: label, appearance: appearance, icon: icon)))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("minimal", expect: ["icon": "inbox"]) {
        PMEmptyState(props: PMEmptyStateProps(title: Self.title))
      },
      PMStateEntry("standard", expect: ["icon": "inbox"]) {
        PMEmptyState(props: PMEmptyStateProps(title: Self.title, description: Self.description))
      },
      PMStateEntry(
        "inside a titled section, level 3", expect: ["icon": "inbox", "headingLevel": "3"]
      ) {
        PMEmptyState(props: PMEmptyStateProps(title: Self.title, headingLevel: .headingLevel3))
      },
      PMStateEntry("with action") {
        PMEmptyState(
          props: PMEmptyStateProps(
            title: Self.title, description: Self.description,
            action: button(Self.create, .softAccent, icon: .add)))
      },
      PMStateEntry("with both actions") {
        PMEmptyState(
          props: PMEmptyStateProps(
            title: Self.title, description: Self.description,
            action: button(Self.create, .softAccent, icon: .add),
            secondaryAction: button(Self.importLabel, .ghostNeutral)))
      },
      PMStateEntry("filtered dry", expect: ["icon": "search"]) {
        PMEmptyState(
          props: PMEmptyStateProps(
            title: Self.noResults, icon: .search,
            secondaryAction: button(Self.clear, .ghostNeutral)))
      },
    ]
  }
}
