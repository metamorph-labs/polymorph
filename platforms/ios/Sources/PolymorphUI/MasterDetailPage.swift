// MasterDetailPage (`design/archetypes/master-detail-page.md`): a list of items
// of one kind beside the selected one's detail. It fills the region that holds
// it rather than scrolling down it: the page header at the top, and the list
// and the detail filling the rest, each scrolling on its own. The page column
// is fifteen of the largest space step wide at most
// (`PMRecipe.masterDetailPageMeasure`), with the page insets (one step smaller
// below 40rem) and `space.5` between the header and the panes.
//
// The page measures its own width and takes one of two arrangements, as the
// web's and ConversationPage's do. The platform's split view is not used: the
// page lives in AppShell's content, which is a navigation stack on an iPhone,
// and a `NavigationSplitView` inside a navigation stack does not push its
// detail there.
//
// - **From 48rem** (`PMRecipe.masterDetailOnePaneBelow`): SplitPane's split,
//   the list the start pane and the detail the end pane, the list taking 0.32
//   of the width with floors of 240 points for the list and 420 for the
//   detail, the web's numbers, read from its source into `PMRecipe`. The page
//   has measured its room, so it asks SplitPane for the split whatever the
//   width class. The split's divider is named by `listLabel`. The detail
//   starts `space.5` off the seam; with no `detail` it is the `emptyState`,
//   centred.
// - **Below 48rem** (an iPhone): one pane. While `detail` is absent the list
//   fills it. While `detail` is given the detail fills it under the way back
//   (`PMPageBack`), Button's ghost/neutral/sm with the `back` glyph, named
//   `backLabel`, as DetailPage's, which stays put while the detail scrolls
//   under it and calls `onBack`, in which the app clears its selection. The
//   list stays in the view tree, hidden and out of the accessibility tree,
//   while the detail is drawn alone, so its scroll position and what it keeps
//   itself survive the way back. When the detail replaces the list, VoiceOver
//   moves to the way back, as it moves into a pushed screen.
//
// The list pane is a container named by `listLabel`, the web's region. The
// load status (`design/native/screen-contract.md`): the header renders in
// every state. `loading` draws Skeleton rows in the list pane; `failed` a
// danger Alert in place of the list, with `onRetry` when it is set; `empty` is
// `ready`, because the list draws its own empty state. The root carries
// `layout=split|single`, and `pane=list|detail` in the single arrangement.
//
// The page's own way back, to the page it was reached from, is the header's:
// `pageBackLabel` and `onPageBack`, drawn above the title when both are
// given, in either arrangement. With the detail drawn alone both ways back
// are drawn, the page's above the title and the list's above the detail.
// With `onRefresh` each pane's scroll view, the list's and the detail's,
// takes the platform's pull to refresh, and both call `onRefresh`; the
// spinner shows until `refreshing` is false again, and the page offers it in
// every state but `loading` (`list-page.md`, Refreshing). A refresh keeps
// both panes.

import PolymorphTokens
import SwiftUI

public struct PMMasterDetailPage: PMMasterDetailPageRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  @AccessibilityFocusState private var backSpoken: Bool
  private let props: PMMasterDetailPageProps

  public init(props: PMMasterDetailPageProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let maxWidth = space.s10 * PMRecipe.masterDetailPageMeasure

    GeometryReader { proxy in
      let width = min(proxy.size.width, maxWidth)
      let single = width < PMRecipe.masterDetailOnePaneBelow
      let stepped = PMPageColumn.isNarrow(width)
      let inset = stepped ? space.s6 : space.s7
      // The column inside the insets. The header and the panes are given its
      // width exactly, so content wider than the column (a row that cannot
      // shrink at the largest text sizes) runs past the pane's end and never
      // widens the page, which would push the title off the leading edge.
      let column = max(0, width - inset * 2)
      VStack(alignment: .leading, spacing: space.s5) {
        PMPageHeader(
          props: PMPageHeaderProps(
            title: props.title, backLabel: props.pageBackLabel, onBack: props.onPageBack,
            description: props.description, actions: props.actions)
        )
        .frame(width: column, alignment: .leading)
        Group {
          if single {
            pane
          } else {
            split
          }
        }
        .frame(width: column, alignment: .topLeading)
        .frame(maxHeight: .infinity, alignment: .topLeading)
      }
      .padding(.horizontal, inset)
      .padding(.vertical, stepped ? space.s5 : space.s6)
      .frame(width: width, height: proxy.size.height, alignment: .top)
      .frame(width: proxy.size.width, height: proxy.size.height, alignment: .top)
      .accessibilityElement(children: .contain)
      .pmMember("MasterDetailPage", Self.attributes(props, single: single, refresh: refresh))
      .onChange(of: single && props.detail != nil) { _, alone in
        if alone { backSpoken = true }
      }
    }
    .background(theme.colors.bgApp.color)
  }

  /// The page's refresh, which each pane's scroll view takes.
  private var refresh: PMPageRefresh? {
    PMPageRefresh(
      onRefresh: props.onRefresh, refreshing: props.refreshing, status: props.loadStatus)
  }

  private static func attributes(
    _ props: PMMasterDetailPageProps, single: Bool, refresh: PMPageRefresh?
  ) -> [String: String] {
    var found = ["status": props.loadStatus.kind, "layout": single ? "single" : "split"]
    if single { found["pane"] = props.detail == nil ? "list" : "detail" }
    return PMPageRefresh.attributes(found, refresh)
  }

  /// The split: the list in SplitPane's start pane, the detail or the empty
  /// state in its end pane, `space.5` off the seam.
  private var split: some View {
    PMSplitPane(
      props: PMSplitPaneProps(
        start: AnyView(listPane),
        label: props.listLabel,
        end: AnyView(
          detailPane
            .padding(.leading, theme.defaultDensity.space.s5)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)),
        defaultRatio: props.defaultRatio ?? Double(PMRecipe.masterDetailListShare),
        onCommit: props.onCommit,
        startMin: Double(PMRecipe.masterDetailListMin),
        endMin: Double(PMRecipe.masterDetailDetailMin))
    )
    .environment(\.pmSplitPaneLayout, .split)
  }

  /// The one pane: the list, or the detail under the way back with the list
  /// kept in the tree, hidden.
  private var pane: some View {
    let alone = props.detail != nil
    return ZStack(alignment: .topLeading) {
      listPane
        .opacity(alone ? 0 : 1)
        .accessibilityHidden(alone)
        .allowsHitTesting(!alone)
      if let detail = props.detail {
        VStack(alignment: .leading, spacing: 0) {
          PMPageBack(label: props.backLabel, onBack: props.onBack)
            .modifier(PMMasterDetailSpoken(spoken: $backSpoken))
            .padding(.bottom, theme.defaultDensity.space.s3)
          scrolling(detail, viewport: true)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
        .background(theme.colors.bgApp.color)
      }
    }
  }

  /// The list pane: the list, or the load state's stand-in in its place,
  /// scrolling on its own and named by `listLabel`.
  private var listPane: some View {
    scrolling(listContent)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.listLabel))
  }

  /// What the list pane holds in the load state.
  private var listContent: PMContent {
    switch props.loadStatus {
    case .ready, .empty:
      props.list
    case .loading:
      AnyView(PMPageSkeletonRows().padding(.vertical, theme.defaultDensity.space.s4))
    case .failed(let message):
      AnyView(PMPageFailure(message: message, onRetry: props.onRetry))
    }
  }

  /// The detail beside the list, scrolling on its own, or the empty state,
  /// centred, while nothing is picked.
  @ViewBuilder
  private var detailPane: some View {
    if let detail = props.detail {
      scrolling(detail, viewport: true)
    } else {
      PMEmptyState(props: props.emptyState)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }

  /// `content` in a vertical scroll view, which takes the page's pull to
  /// refresh, or at rest where the harness draws no scroll view: from its
  /// top, cut at the pane's end, as the scroll view shows it before it
  /// scrolls.
  ///
  /// The detail's scroll view gives a member in it that fills its box, a
  /// LogView, its own height (`pmScrollViewport`), as the web's detail gives
  /// a child its block size, so the log scrolls itself and opens at its end.
  @ViewBuilder
  private func scrolling(_ content: PMContent, viewport: Bool = false) -> some View {
    let column = VStack(alignment: .leading, spacing: 0) { content }
      .frame(maxWidth: .infinity, alignment: .topLeading)
    if scrolls {
      GeometryReader { proxy in
        ScrollView {
          column
            .environment(\.pmScrollViewport, viewport ? proxy.size.height : nil)
            .pmPageScrollContent()
        }
        .modifier(PMPageRefreshable(refresh: refresh))
      }
    } else {
      column
        .frame(minHeight: 0, maxHeight: .infinity, alignment: .top)
        .clipped()
    }
  }
}

/// Where VoiceOver goes when the detail replaces the list: the way back. The
/// binding is held only while VoiceOver runs, because `ImageRenderer` draws
/// nothing of a view that carries one.
private struct PMMasterDetailSpoken: ViewModifier {
  @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
  let spoken: AccessibilityFocusState<Bool>.Binding

  func body(content: Content) -> some View {
    if voiceOver {
      content.accessibilityFocused(spoken)
    } else {
      content
    }
  }
}

/// MasterDetailPage's states: the spec's five entries, the split at a
/// landscape iPad's width and the one pane at a phone's, and the load states
/// the screen contract names, in a support inbox of six tickets. The page
/// fills its region, so every entry is drawn in the spec's harness, a box six
/// of the largest space step high (`PMFixtureSpan.page`).
public struct MasterDetailPageStates: PMStates {
  public let member = "MasterDetailPage"

  public init() {}

  private struct Ticket {
    let subject: String
    let from: String
    let time: String
    let status: String
    let tone: PMBadgeTone
  }

  private static let tickets = [
    Ticket(
      subject: "Login loop after password reset", from: "Ada Okafor", time: "2m", status: "Open",
      tone: .accent),
    Ticket(
      subject: "Invoice shows the wrong currency", from: "Bao Tran", time: "1h",
      status: "Waiting", tone: .warning),
    Ticket(
      subject: "Export finishes but the file is empty", from: "Carmen Ruiz", time: "3h",
      status: "Open", tone: .accent),
    Ticket(
      subject: "Cannot invite a teammate", from: "Dev Patel", time: "1d", status: "Closed",
      tone: .neutral),
    Ticket(
      subject: "Webhook retries stop after one failure", from: "Ewa Nowak", time: "2d",
      status: "Open", tone: .accent),
    Ticket(
      subject: "Two-factor codes arrive late", from: "Femi Adeyemi", time: "4d",
      status: "Waiting", tone: .warning),
  ]

  private static let failure = "The tickets could not be loaded. Check your connection."
  private static let opened = "Bao Tran · opened an hour ago"
  private static let body =
    "The March invoice for the Lisbon workspace is in US dollars. The workspace bills in euros, "
    + "and the previous invoices were right."

  /// The six tickets, `times` over, the one at `current` marked current.
  private static func list(current: Int?, times: Int = 1) -> PMContent {
    let rows = Array(repeating: tickets, count: times).flatMap { $0 }
    return AnyView(
      PMList(
        props: PMListProps(
          label: "Tickets",
          children: AnyView(
            ForEach(Array(rows.enumerated()), id: \.offset) { index, ticket in
              PMList.Item(
                props: PMListItemProps(
                  title: ticket.subject,
                  description: ticket.from,
                  meta: ticket.time,
                  onSelect: {},
                  current: index == current,
                  trailing: AnyView(
                    PMBadge(props: PMBadgeProps(tone: ticket.tone, children: ticket.status)))))
            }))))
  }

  /// The second ticket's detail: a heading, its meta, its body and its actions.
  private static func detail() -> PMContent {
    AnyView(
      PMStack(
        props: PMStackProps(
          gap: .s4,
          children: AnyView(
            Group {
              PMHeading(props: PMHeadingProps(children: "Invoice shows the wrong currency"))
              PMInline(
                props: PMInlineProps(
                  gap: .s2,
                  align: .center,
                  children: AnyView(
                    Group {
                      PMBadge(props: PMBadgeProps(tone: .warning, children: "Waiting"))
                      PMText(
                        props: PMTextProps(
                          size: .sm, tone: .secondary, children: AnyView(Text(Self.opened))))
                    })))
              PMText(props: PMTextProps(children: AnyView(Text(Self.body))))
              PMInline(
                props: PMInlineProps(
                  gap: .s3,
                  children: AnyView(
                    Group {
                      PMButton(
                        props: PMButtonProps(label: "Reply", appearance: .softAccent, icon: .mail))
                      PMButton(
                        props: PMButtonProps(label: "Close ticket", appearance: .ghostNeutral))
                    })))
            }))))
  }

  private static func page(
    _ status: PMLoadStatus = .ready, list: PMContent = list(current: nil),
    detail: PMContent? = nil, actions: Bool = false, pageBack: Bool = false,
    refreshing: Bool? = nil
  ) -> some View {
    var onPageBack: (@MainActor () -> Void)?
    if pageBack { onPageBack = {} }
    var onRefresh: (@MainActor () -> Void)?
    if refreshing != nil { onRefresh = {} }
    return PMMasterDetailHarness {
      PMMasterDetailPage(
        props: PMMasterDetailPageProps(
          loadStatus: status,
          onRetry: {},
          title: "Support",
          list: list,
          listLabel: "Tickets",
          emptyState: PMEmptyStateProps(
            title: "No ticket selected", icon: .inbox,
            description: "Pick a ticket in the list to read it here."),
          backLabel: "All tickets",
          onBack: {},
          description: "Every ticket customers have opened, newest first.",
          actions: actions
            ? AnyView(PMButton(props: PMButtonProps(label: "New ticket", icon: .add))) : nil,
          detail: detail,
          pageBackLabel: pageBack ? "Back to projects" : nil,
          onPageBack: onPageBack,
          onRefresh: onRefresh,
          refreshing: refreshing))
    }
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "an item selected — the list beside its detail",
        expect: ["status": "ready", "layout": "split", "contains": "SplitPane,List,Heading"]
      ) {
        Self.page(list: Self.list(current: 1), detail: Self.detail(), actions: true)
          .pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
      PMStateEntry(
        "nothing selected — the list beside the empty state",
        expect: ["status": "ready", "layout": "split", "contains": "SplitPane,List,EmptyState"]
      ) {
        Self.page().pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
      PMStateEntry(
        "a long list — the list pane scrolls and the detail stays",
        expect: ["status": "ready", "layout": "split", "contains": "List,Heading"]
      ) {
        Self.page(list: Self.list(current: 1, times: 5), detail: Self.detail())
          .pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
      PMStateEntry(
        "narrow, an item selected — the detail alone under the way back",
        expect: [
          "layout": "single", "pane": "detail",
          "contains": "Button[variant=ghost tone=neutral size=sm],Heading",
        ]
      ) {
        Self.page(list: Self.list(current: 1), detail: Self.detail())
      },
      PMStateEntry(
        "narrow, nothing selected — the list alone",
        expect: ["layout": "single", "pane": "list", "contains": "List"]
      ) {
        Self.page()
      },
      PMStateEntry(
        "loading — Skeleton rows in the list pane",
        expect: ["status": "loading", "contains": "Skeleton"]
      ) {
        Self.page(.loading)
      },
      PMStateEntry(
        "empty — as ready, the list draws its own", expect: ["status": "empty", "contains": "List"]
      ) {
        Self.page(.empty)
      },
      PMStateEntry(
        "failed — the Alert in place of the list",
        expect: ["status": "failed", "contains": "Alert"]
      ) {
        Self.page(.failed(message: Self.failure))
      },
      // iOS draws no Refresh control: each pane's scroll view takes the pull,
      // and the identifier says that the page offers it.
      PMStateEntry(
        "a way back and a refresh — the page’s way back above the title, Refresh after the actions",
        expect: [
          "status": "ready", "layout": "split", "refresh": "ready",
          "contains": "PageHeader,Button[variant=ghost tone=neutral size=sm],SplitPane,List,Heading",
        ]
      ) {
        Self.page(
          list: Self.list(current: 1), detail: Self.detail(), actions: true, pageBack: true,
          refreshing: false
        )
        .pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
      PMStateEntry(
        "refreshing — both panes stay while the Refresh control is busy",
        expect: [
          "status": "ready", "layout": "split", "refresh": "running",
          "contains": "SplitPane,List,Heading",
        ]
      ) {
        Self.page(list: Self.list(current: 1), detail: Self.detail(), refreshing: true)
          .pmFixtureWidth(PMFixtureWindow.landscapeIPad)
      },
    ]
  }
}

/// The spec's harness: a box six of the largest space step high, in place of
/// the region the page fills.
private struct PMMasterDetailHarness<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  @ViewBuilder let content: () -> Content

  var body: some View {
    content()
      .frame(height: theme.defaultDensity.space.s10 * PMFixtureSpan.page)
  }
}
