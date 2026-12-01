// ListPage (`design/archetypes/list-page.md`): the records screen. The page
// header, the summary band, the filter row and the body panel, in that order,
// in a scroll view. The order is the archetype's, so a screen cannot assemble
// it another way.
//
// The body is a panel in Card's surface recipe, and the load status decides
// what is in it (`design/native/screen-contract.md`, "The four load states"):
// `ready` draws `children`, `loading` rows of Skeletons, `empty` the
// `emptyState` the page cannot be built without, and `failed` a danger Alert
// with the message, offering `onRetry` when it is set. The header, the summary
// and the filters render in every state, so the page's own numbers outlive a
// filter that matches nothing. The body swaps with a fade at the surface's
// duration; nothing moves focus.
//
// `body` says what the body region is. `panel`, the default, is that panel.
// `bare` draws no surface and no inset, so the region is the page's content
// box and a Grid of Cards sits on the page background, as a list of cards
// does in the platform's own apps. Cards do not nest (`card.md`), and the
// panel is Card's surface. Every load state of a bare body is drawn on the
// page too: the Skeletons, the empty state and the failed Alert.
//
// `backLabel` and `onBack` are the header's way back, drawn above the title
// when both are given. With `onRefresh` the page's scroll view takes the
// platform's pull to refresh, its spinner shown until `refreshing` is false
// again, and offered in every state but `loading` (`list-page.md`,
// Refreshing). A refresh keeps the body the load status draws.
//
// The page column, the panel, the failed Alert, the skeleton rows, the way
// back and the refresh are what the page archetypes share
// (`PolymorphUI+Pages.swift`).

import PolymorphTokens
import SwiftUI

public struct PMListPage: PMListPageRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMListPageProps

  public init(props: PMListPageProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let status = props.loadStatus
    let refresh = PMPageRefresh(
      onRefresh: props.onRefresh, refreshing: props.refreshing, status: status)

    PMPage(
      measure: PMRecipe.listPageMeasure, member: "ListPage", status: status, refresh: refresh
    ) {
      PMPageHeader(
        props: PMPageHeaderProps(
          title: props.title, backLabel: props.backLabel, onBack: props.onBack,
          description: props.description, actions: props.actions))
      if let summary = props.summary {
        summary
      }
      if let filters = props.filters {
        PMInline(props: PMInlineProps(gap: .s3, wrap: true, children: filters))
      }
      if props.body == .bare {
        // No surface and no inset: the region is the page's content box.
        region(status, inset: space.s0)
          .frame(maxWidth: .infinity, alignment: .topLeading)
          .transition(.opacity)
      } else {
        PMPagePanel {
          region(status, inset: space.s4)
        }
      }
    }
  }

  /// What the body holds in each load state. `inset` is the room the panel
  /// gives the Skeletons and the Alert, which a bare body does not have.
  @ViewBuilder
  private func region(_ status: PMLoadStatus, inset: CGFloat) -> some View {
    switch status {
    case .ready:
      props.children
    case .loading:
      PMPageSkeletonRows()
        .padding(inset)
    case .empty:
      PMEmptyState(props: props.emptyState)
    case .failed(let message):
      PMPageFailure(message: message, onRetry: props.onRetry)
        .padding(inset)
    }
  }
}

/// ListPage's states: the four load states the screen contract names, the
/// summary band, and the filtered-dry empty state with its secondary action.
/// Each names what its body holds (`contains`): the table, the Skeletons,
/// the empty state or the Alert, and the Cards of a bare body.
public struct ListPageStates: PMStates {
  public let member = "ListPage"

  public init() {}

  private static let title = "Tickets"
  private static let description = "Everything customers have asked, newest first."
  private static let create = "New ticket"
  private static let clear = "Clear filters"
  private static let atlas = "Billing migration"
  private static let beacon = "Status page"
  private static let projects = "Back to projects"

  private func page(
    _ status: PMLoadStatus, summary: PMContent? = nil, filtered: Bool = false,
    cards: Bool = false, back: Bool = false, refreshing: Bool? = nil
  ) -> some View {
    let empty =
      filtered
      ? PMEmptyStateProps(
        title: "No tickets match these filters",
        icon: .search,
        secondaryAction: AnyView(
          PMButton(props: PMButtonProps(label: Self.clear, appearance: .ghostNeutral))))
      : PMEmptyStateProps(title: "No tickets yet")
    var onBack: (@MainActor () -> Void)?
    if back { onBack = {} }
    var onRefresh: (@MainActor () -> Void)?
    if refreshing != nil { onRefresh = {} }
    return PMListPage(
      props: PMListPageProps(
        loadStatus: status,
        onRetry: {},
        title: Self.title,
        emptyState: empty,
        description: Self.description,
        actions: AnyView(PMButton(props: PMButtonProps(label: Self.create, icon: .add))),
        backLabel: back ? Self.projects : nil,
        onBack: onBack,
        onRefresh: onRefresh,
        refreshing: refreshing,
        summary: summary,
        filters: AnyView(
          Group {
            PMBadge(props: PMBadgeProps(variant: .outline, children: "Open"))
            PMBadge(props: PMBadgeProps(variant: .outline, children: "High"))
          }),
        body: cards ? .bare : nil,
        children: cards ? self.cards() : PMPageSamples.table())
    )
  }

  private func summary() -> PMContent {
    AnyView(
      PMGrid(
        props: PMGridProps(
          columns: .columns4,
          gap: .s6,
          children: AnyView(
            Group {
              PMCard(
                props: PMCardProps(
                  children: AnyView(PMStat(props: PMStatProps(label: "Open", value: "128")))))
              PMCard(
                props: PMCardProps(
                  children: AnyView(PMStat(props: PMStatProps(label: "Waiting", value: "36")))))
            }))))
  }

  /// A collection of cards, the records of a bare body.
  private func cards() -> PMContent {
    AnyView(
      PMGrid(
        props: PMGridProps(
          columns: .columns2,
          gap: .s6,
          children: AnyView(
            Group {
              PMCard(
                props: PMCardProps(
                  title: "Atlas",
                  children: AnyView(PMText(props: PMTextProps(children: PMContent(Text(Self.atlas)))))))
              PMCard(
                props: PMCardProps(
                  title: "Beacon",
                  children: AnyView(PMText(props: PMTextProps(children: PMContent(Text(Self.beacon)))))))
            }))))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry("ready", expect: ["status": "ready", "contains": "DataTable"]) {
        page(.ready)
      },
      PMStateEntry("loading", expect: ["status": "loading", "contains": "Skeleton"]) {
        page(.loading)
      },
      PMStateEntry("empty", expect: ["status": "empty", "contains": "EmptyState"]) {
        page(.empty)
      },
      PMStateEntry("failed", expect: ["status": "failed", "contains": "Alert"]) {
        page(.failed(message: PMPageSamples.failure))
      },
      PMStateEntry("with a summary", expect: ["status": "ready", "contains": "Stat,DataTable"]) {
        page(.ready, summary: summary())
      },
      PMStateEntry(
        "empty with a summary", expect: ["status": "empty", "contains": "Stat,EmptyState"]
      ) {
        page(.empty, summary: summary())
      },
      PMStateEntry(
        "filtered dry",
        expect: ["status": "empty", "contains": "EmptyState,Button[variant=ghost tone=neutral]"]
      ) {
        page(.empty, filtered: true)
      },
      PMStateEntry("a collection of cards", expect: ["status": "ready", "contains": "Card"]) {
        page(.ready, cards: true)
      },
      PMStateEntry(
        "a collection of cards, empty", expect: ["status": "empty", "contains": "EmptyState"]
      ) {
        page(.empty, cards: true)
      },
      // The pull to refresh draws nothing at rest: the identifier says the
      // page offers it, and the system's spinner shows only from a pull.
      PMStateEntry(
        "a way back and a refresh — back above the title, Refresh after the actions",
        expect: [
          "status": "ready", "refresh": "ready",
          "contains": "Button[variant=ghost tone=neutral size=sm],DataTable",
        ]
      ) {
        page(.ready, back: true, refreshing: false)
      },
      PMStateEntry(
        "refreshing — the rows stay while the Refresh control is busy",
        expect: ["status": "ready", "refresh": "running", "contains": "DataTable"]
      ) {
        page(.ready, refreshing: true)
      },
    ]
  }
}
