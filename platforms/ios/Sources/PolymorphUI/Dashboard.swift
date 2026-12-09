// Dashboard (`design/archetypes/dashboard.md`): the overview screen. The page
// header, the stat row, and the body's two weighted regions, in that order, in
// the page column at ListPage's thirteen of the largest space step, so the two
// overview archetypes match. It is not a widget canvas: the regions are named
// and fixed.
//
// The stat row takes data, not views: each `StatProps` is a Stat in a Card,
// in equal tracks, all of them from 44rem and two below it, because a stat's
// figure steps down to fit a half-width card, with the page gutter between
// them rather than a space step; one below it at the accessibility text sizes,
// where half a phone is narrower than a word of a stat's label. The body is the
// primary region and the secondary one at 2 to 1 from a 44rem body, stacked
// below it with the secondary second (`PMPageRegions`); with no secondary the
// primary takes the width. Each region is a column of the app's panels at the
// page gutter.
//
// The load status (`design/native/screen-contract.md`): the header renders in
// every state. `loading` draws Skeleton stats, as many as the row holds (two,
// the spec's least, while the app passes an empty row), and a panel of
// Skeleton rows in each region; `failed` a danger Alert in place of the stats
// and the regions, with `onRetry` when it is set; `empty` is `ready`, because
// each panel's members carry their own empty states.
//
// `backLabel` and `onBack` are the header's way back, drawn above the title
// when both are given. With `onRefresh` the page's scroll view takes the
// platform's pull to refresh, its spinner shown until `refreshing` is false
// again, and offered in every state but `loading` (`list-page.md`,
// Refreshing). A refresh keeps the stats and the panels.
//
// `Dashboard.Panel`, the named region, is drawn here as `PMDashboard.Panel`:
// a Card with the panel's title as the card's `title`, which Card draws in
// the section-heading recipe as a level-2 heading, so a panel and a titled
// card are one drawing.

import PolymorphTokens
import SwiftUI

public struct PMDashboard: PMDashboardRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.dynamicTypeSize) private var typeSize
  private let props: PMDashboardProps

  public init(props: PMDashboardProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let status = props.loadStatus
    let stats = props.stats ?? []
    let refresh = PMPageRefresh(
      onRefresh: props.onRefresh, refreshing: props.refreshing, status: status)

    PMPage(
      measure: PMRecipe.dashboardMeasure, member: "Dashboard", status: status, refresh: refresh
    ) {
      PMPageHeader(
        props: PMPageHeaderProps(
          title: props.title, backLabel: props.backLabel, onBack: props.onBack,
          description: props.description, actions: props.actions))
      switch status {
      case .ready, .empty:
        if !stats.isEmpty {
          statRow(count: stats.count) {
            ForEach(Array(stats.enumerated()), id: \.offset) { _, stat in
              PMCard(props: PMCardProps(children: AnyView(PMStat(props: stat).pmFillsRow())))
            }
          }
        }
        regions(primary: props.primary, secondary: props.secondary)
      case .loading:
        if let held = props.stats {
          let count = held.isEmpty ? Self.fewestStats : held.count
          statRow(count: count) {
            ForEach(0..<count, id: \.self) { index in
              PMCard(
                props: PMCardProps(
                  children: AnyView(PMDashboardStatSkeleton(first: index == 0).pmFillsRow())))
            }
          }
        }
        regions(
          primary: AnyView(PMPagePanel { PMPageSkeletonRows().padding(space.s6) }),
          secondary: props.secondary.map { _ in
            AnyView(PMPagePanel { PMPageSkeletonRows(rows: 3).padding(space.s6) })
          })
      case .failed(let message):
        PMPageFailure(message: message, onRetry: props.onRetry)
      }
    }
  }

  /// The stat row: `count` equal tracks from Grid's widest band and two below
  /// it (`dashboard.md`), the page gutter between them. A stat's figure steps
  /// down to fit a half-width card, so a phone holds two across. A label does
  /// not step down, and at the accessibility text sizes half a phone is
  /// narrower than one of its words, so there the row is one track below the
  /// widest band.
  private func statRow<Content: View>(count: Int, @ViewBuilder content: () -> Content)
    -> some View
  {
    PMGridLayout(
      ceiling: count, gap: theme.defaultDensity.space.s6, align: .stretch,
      floor: typeSize.isAccessibilitySize ? 1 : 2
    ) {
      content()
    }
  }

  /// The body: the primary region, and the secondary one beside it at a third
  /// of the width or under it.
  private func regions(primary: PMContent, secondary: PMContent?) -> some View {
    let space = theme.defaultDensity.space
    return PMPageRegions(tracks: .weighted(main: 2, side: 1), gap: space.s6) {
      VStack(alignment: .leading, spacing: space.s6) { primary }
        .frame(maxWidth: .infinity, alignment: .topLeading)
      if let secondary {
        VStack(alignment: .leading, spacing: space.s6) { secondary }
          .frame(maxWidth: .infinity, alignment: .topLeading)
      }
    }
  }

  /// The fewest stats a row holds, which a loading row shows while the app
  /// has none yet.
  static let fewestStats = 2
}

extension View {
  /// A stat card's content takes the height the row offers it, its own at the
  /// top, so the cards of a row are one height, as the web's grid stretches
  /// its items: a Card is as high as its content, and the row's `stretch`
  /// offers the row's height, which only a content that takes it fills.
  fileprivate func pmFillsRow() -> some View {
    frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
  }
}

extension PMDashboard {
  /// A named region: a Card whose `title` is the panel's, drawn above the
  /// content in the section-heading recipe and spoken as written, as a
  /// level-2 heading.
  public struct Panel: View {
    private let props: PMDashboardPanelProps

    public init(props: PMDashboardPanelProps) {
      self.props = props
    }

    public var body: some View {
      PMCard(props: PMCardProps(title: props.title, children: props.children))
    }
  }
}

/// A stat while it loads: the label's line and the value's, the first tile's
/// label named "Loading" for assistive technology and the rest hidden.
private struct PMDashboardStatSkeleton: View {
  @Environment(\.pmTheme) private var theme
  let first: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: theme.defaultDensity.space.s2) {
      PMSkeleton(
        props: PMSkeletonProps(
          textStep: .xs, width: .width9, label: first ? PMStrings.loading : nil))
      PMSkeleton(props: PMSkeletonProps(textStep: .textStep3xl, width: .width10))
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

/// Dashboard's states: the spec's four compositions, the four load states the
/// screen contract names, and the two weighted regions at a landscape iPad's
/// width. Each names what its body holds (`contains`). LineChart has no
/// SwiftUI view yet, so the volume panel of the web's fixture is left out;
/// the Table in a panel is drawn as the list a phone shows.
public struct DashboardStates: PMStates {
  public let member = "Dashboard"

  public init() {}

  private static let title = "Overview"
  private static let description = "The last seven days."
  private static let failure = "The overview could not be loaded. Check your connection."
  private static let onCall = "Ada Lovelace, until Friday."
  private static let backlog = "1,204 conversations."
  private static let tickets = [
    ("Webhook retries stop after the first 5xx", "4m ago"),
    ("SSO login loops back to the sign-in page", "26m ago"),
  ]
  private static let stats = [
    PMStatProps(
      label: "Open tickets", value: "128",
      delta: PMStatDelta(value: "8%", direction: .down, positive: true)),
    PMStatProps(label: "First response", value: "14m", icon: .time),
    PMStatProps(
      label: "Satisfaction", value: "91%", delta: PMStatDelta(value: "3pts", direction: .down)),
  ]

  private static func text(_ string: String) -> PMContent {
    AnyView(Text(string))
  }

  private static func table(layout: PMDataTableLayout) -> PMContent {
    AnyView(
      PMTable(
        props: PMTableProps(
          label: "Recent tickets",
          children: AnyView(
            Group {
              PMTable.Row(
                props: PMTableRowProps(
                  children: AnyView(
                    Group {
                      PMTable.Header(props: PMTableHeaderProps(children: text("Ticket")))
                      PMTable.Header(
                        props: PMTableHeaderProps(numeric: true, children: text("Updated")))
                    })))
              ForEach(Array(tickets.enumerated()), id: \.offset) { _, ticket in
                PMTable.Row(
                  props: PMTableRowProps(
                    children: AnyView(
                      Group {
                        PMTable.Cell(props: PMTableCellProps(children: text(ticket.0)))
                        PMTable.Cell(
                          props: PMTableCellProps(numeric: true, children: text(ticket.1)))
                      })))
              }
            }))
      )
      .environment(\.pmDataTableLayout, layout))
  }

  private static func panel(_ title: String?, _ content: PMContent) -> PMContent {
    AnyView(PMDashboard.Panel(props: PMDashboardPanelProps(title: title, children: content)))
  }

  private static func paragraph(_ string: String) -> PMContent {
    AnyView(PMText(props: PMTextProps(children: text(string))))
  }

  private static func full(
    _ status: PMLoadStatus, layout: PMDataTableLayout = .list
  ) -> PMDashboard {
    PMDashboard(
      props: PMDashboardProps(
        loadStatus: status,
        onRetry: {},
        title: title,
        primary: panel("Recent tickets", table(layout: layout)),
        description: description,
        stats: stats,
        secondary: AnyView(
          Group {
            panel("On call", paragraph(onCall))
            panel("Backlog", paragraph(backlog))
          })))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "three stats, a table and a narrow column",
        expect: ["status": "ready", "contains": "Stat,Card,Table"]
      ) {
        Self.full(.ready).pmFixtureScreenTop()
      },
      PMStateEntry("four stats", expect: ["status": "ready", "contains": "Stat,Table"]) {
        PMDashboard(
          props: PMDashboardProps(
            loadStatus: .ready,
            title: Self.title,
            primary: Self.panel("Recent tickets", Self.table(layout: .list)),
            stats: Self.stats + [PMStatProps(label: "Escalations", value: "17")])
        )
        .pmFixtureScreenTop()
      },
      PMStateEntry(
        "no second column — the primary takes the width",
        expect: ["status": "ready", "contains": "Stat,Table"]
      ) {
        PMDashboard(
          props: PMDashboardProps(
            loadStatus: .ready, title: Self.title,
            primary: Self.panel("Recent tickets", Self.table(layout: .list)),
            stats: Array(Self.stats.prefix(2)))
        )
        .pmFixtureScreenTop()
      },
      PMStateEntry(
        "a panel with no title, and no stats at all",
        expect: ["status": "ready", "contains": "Card,Table"]
      ) {
        PMDashboard(
          props: PMDashboardProps(
            loadStatus: .ready, title: Self.title,
            primary: Self.panel(nil, Self.table(layout: .list)))
        )
        .pmFixtureScreenTop()
      },
      PMStateEntry("loading", expect: ["status": "loading", "contains": "Skeleton"]) {
        Self.full(.loading).pmFixtureScreenTop()
      },
      PMStateEntry("empty — as ready", expect: ["status": "empty", "contains": "Stat,Table"]) {
        Self.full(.empty).pmFixtureScreenTop()
      },
      PMStateEntry("failed", expect: ["status": "failed", "contains": "Alert"]) {
        Self.full(.failed(message: Self.failure))
          .pmFixtureScreenTop()
      },
      PMStateEntry(
        "on an iPad — the stat row and the regions side by side",
        expect: ["status": "ready", "contains": "Stat,Table"]
      ) {
        Self.full(.ready, layout: .table)
          .pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
      // iOS draws no Refresh control: the page's scroll view takes the pull,
      // and the identifier says that the page offers it.
      PMStateEntry(
        "a way back and a refresh — back above the title, Refresh after the actions",
        expect: [
          "status": "ready", "refresh": "ready",
          "contains": "Button[variant=ghost tone=neutral size=sm],Stat,Table",
        ]
      ) {
        PMDashboard(
          props: PMDashboardProps(
            loadStatus: .ready, title: "Atlas",
            primary: Self.panel("Recent tickets", Self.table(layout: .list)),
            backLabel: "Back to projects", onBack: {}, onRefresh: {}, stats: Self.stats)
        )
        .pmFixtureScreenTop()
      },
      PMStateEntry(
        "refreshing — the numbers stay while the Refresh control is busy",
        expect: ["status": "ready", "refresh": "running", "contains": "Stat,Table"]
      ) {
        PMDashboard(
          props: PMDashboardProps(
            loadStatus: .ready, title: Self.title,
            primary: Self.panel("Recent tickets", Self.table(layout: .list)),
            onRefresh: {}, refreshing: true, stats: Self.stats)
        )
        .pmFixtureScreenTop()
      },
    ]
  }
}
