// VirtualList (`design/components/virtual-list.md`): a long list of items of
// one kind that builds only the rows on screen. It is SwiftUI's lazy stack in
// a vertical scroll view: the stack builds a row as it scrolls into view, so a
// list of ten thousand costs what a list of thirty does, and the scroll
// position, the scroll bar and the rows' heights are the platform's. The list
// fills the box it is given and scrolls inside it.
//
// A row is a List item (`PMList.Item`) built from the item's fields: the
// leading mark `leading` returns, the title, the description and the meta, the
// same recipe and the same press. A row with an `href` is a link, opened through
// the environment's `openURL` or handed to `onNavigate`; a row of a list that
// takes `onSelect` is a button that reports the row's id, and a link row
// reports it too before it opens; a row that is neither is read. The current
// row, an interactive one with `current`, is filled with the selected surface
// and has the selected trait. A `border.subtle` hairline is drawn above every
// row but the first, because a row's neighbour may not be built.
//
// When the last row appears, the list calls `onLoadMore`, while `hasMore` and
// not `loading`, once for each length of `items`. While `loading`, three
// placeholder rows follow the last row (Skeleton lines of `text.sm` at half
// the width over `text.xs` at three quarters, `space.3` and `space.4` inside,
// `space.2` apart, the large control height tall), and with no rows they are
// the list. The placeholders are one element named by `messages.loading`, and
// the words are announced when loading starts, as the web's status region says
// them. With no rows and nothing loading, the list draws `EmptyState` from
// `emptyState` in its place; with `emptyState` `nil` it draws nothing, because
// the page around it draws its own.
//
// Accessibility: the root is a container named by `label`, whose rows
// VoiceOver finds one by one and scrolls to with its own gestures, building
// each as it arrives. iOS has no list role and no place in a set for a view
// outside a scrolling `List`, so a row does not say "3 of 10,000", and the
// list is not marked busy (`PLATFORM_GAPS` in `packages/native/src/pending.ts`).
// A hardware keyboard scrolls the region with the system's keys, so it takes
// no focus of its own. The identifier carries `loading` and `empty`, the web's
// `data-loading` and `data-empty`. Nothing moves on its own: no row slides in,
// and the scroll is the reader's.
//
// The rendering harness draws no scroll view's content, so with scrolling off
// (`pmPageScrolls`) the list draws the rows a phone's screen holds at rest, its
// first, clipped at the foot of its box.

import PolymorphTokens
import SwiftUI

public struct PMVirtualList: PMVirtualListRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  /// Whether the last row is on screen, so a change of `loading` or `hasMore`
  /// can ask for more without a scroll.
  @State private var endShown = false
  /// The length of `items` the list last asked more for: it asks once for each.
  @State private var asked: Int?
  private let props: PMVirtualListProps

  public init(props: PMVirtualListProps) {
    self.props = props
  }

  public var body: some View {
    let loading = props.loading ?? false
    let messages = props.messages ?? PMStrings.virtualListMessages
    let empty = !loading && props.items.isEmpty

    Group {
      if empty, let emptyState = props.emptyState {
        PMEmptyState(props: emptyState)
          .frame(maxWidth: .infinity, alignment: .top)
      } else if scrolls {
        ScrollView(.vertical) {
          LazyVStack(alignment: .leading, spacing: 0) {
            rows(props.items)
            if loading { placeholders(messages) }
          }
        }
        .scrollBounceBehavior(.basedOnSize)
      } else {
        // What the list shows at rest at its top: the rows a phone's screen
        // holds, the first of them, drawn from the top of the box.
        let rest = Int((PMFixtureWindow.phoneHeight / theme.defaultDensity.controlHeight.lg).rounded(.up))
        VStack(alignment: .leading, spacing: 0) {
          rows(Array(props.items.prefix(rest)))
          if loading { placeholders(messages) }
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(minWidth: 0, maxWidth: .infinity, minHeight: 0, maxHeight: .infinity, alignment: .top)
        .clipped()
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    // A list with nothing in it is one element of its own, because UIKit
    // publishes no container that holds nothing a reader can reach.
    .accessibilityElement(children: empty && props.emptyState == nil ? .ignore : .contain)
    .accessibilityLabel(Text(props.label))
    .pmLiveAnnouncement(loading ? messages.loading : nil, assertive: false)
    .onChange(of: props.loading) { ask() }
    .onChange(of: props.hasMore) { ask() }
    .pmMember("VirtualList", attributes(loading: loading, empty: empty && props.emptyState != nil))
  }

  /// The rows, each a List item, the last one watched for the end of the list.
  private func rows(_ items: [PMVirtualListItem]) -> some View {
    let last = props.items.last?.id
    return ForEach(Array(items.enumerated()), id: \.element.id) { index, item in
      row(item)
        .overlay(alignment: .top) {
          if index > 0 { PMRule(theme.colors.borderSubtle) }
        }
        .modifier(PMVirtualListEnd(watched: item.id == last, shown: $endShown, ask: ask))
    }
  }

  /// One row: the item's fields as a List item's, its press reporting its id.
  private func row(_ item: PMVirtualListItem) -> PMList.Item {
    let select = props.onSelect
    return PMList.Item(
      props: PMListItemProps(
        title: item.title, description: item.description, meta: item.meta, href: item.href,
        onNavigate: props.onNavigate, onSelect: select.map { pick in { pick(item.id) } },
        current: item.current, leading: props.leading?(item)))
  }

  /// Three rows of placeholder lines, a title's over a description's, named
  /// by `messages.loading`; ruled above each when rows precede them.
  private func placeholders(_ messages: PMVirtualListMessages) -> some View {
    let density = theme.defaultDensity
    let space = density.space
    let ruled = !props.items.isEmpty
    return VStack(alignment: .leading, spacing: 0) {
      ForEach(0..<Self.placeholderRows, id: \.self) { index in
        VStack(alignment: .leading, spacing: space.s2) {
          PMSkeleton(props: PMSkeletonProps(textStep: .sm, width: .half))
          PMSkeleton(props: PMSkeletonProps(textStep: .xs, width: .threeQuarters))
        }
        .padding(.vertical, space.s3)
        .padding(.horizontal, space.s4)
        .frame(maxWidth: .infinity, minHeight: density.controlHeight.lg, alignment: .leading)
        .overlay(alignment: .top) {
          if ruled || index > 0 { PMRule(theme.colors.borderSubtle) }
        }
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(Text(messages.loading))
  }

  /// Asks for more rows: once the last row is on screen, while `hasMore` and
  /// not `loading`, once for each length of `items`.
  private func ask() {
    guard endShown, props.hasMore == true, props.loading != true, let more = props.onLoadMore,
      asked != props.items.count
    else { return }
    asked = props.items.count
    more()
  }

  /// The placeholder rows drawn while rows load, as the web member draws them.
  private static var placeholderRows: Int { 3 }

  /// The web's `data-loading` and `data-empty`.
  private func attributes(loading: Bool, empty: Bool) -> [String: String] {
    var attributes: [String: String] = [:]
    if loading { attributes["loading"] = "true" }
    if empty { attributes["empty"] = "true" }
    return attributes
  }
}

/// The last row's watch: whether it is on screen, and a request for more when
/// it arrives.
private struct PMVirtualListEnd: ViewModifier {
  let watched: Bool
  @Binding var shown: Bool
  let ask: @MainActor () -> Void

  func body(content: Content) -> some View {
    if watched {
      content
        .onAppear {
          shown = true
          ask()
        }
        .onDisappear { shown = false }
    } else {
      content
    }
  }
}

/// VirtualList's states, from the spec's States table. A list fills its box,
/// so each entry with more rows than a screen renders in a box four
/// `space.10`s tall, as the web fixture's harness is, and the narrow one in a
/// column three wide.
public struct VirtualListStates: PMStates {
  public let member = "VirtualList"

  public init() {}

  private static let senders = [
    "Ada Okafor", "Bao Tran", "Carmen Ruiz", "Dev Patel", "Elif Sahin", "Femi Adeyemi",
  ]
  private static let subjects = [
    "Invoice 4821 is overdue",
    "Your export is ready to download",
    "Re: the quarterly review, with the numbers from finance and two questions about the forecast",
    "Shift swap for Saturday",
    "Welcome to the team",
    "Build 812 failed on main",
    "Contract renewal: three changes to the terms we agreed in March",
  ]

  /// An inbox of `count` messages: a sender, a subject and how long ago it arrived.
  static func inbox(_ count: Int) -> [PMVirtualListItem] {
    (0..<count).map { at in
      PMVirtualListItem(
        id: "m\(at)", title: senders[at % senders.count],
        description: subjects[at % subjects.count], meta: "\(at % 59 + 1)m")
    }
  }

  /// Records of an audit log, which are only read.
  static let audit: [PMVirtualListItem] = (0..<500).map { at in
    PMVirtualListItem(
      id: "a\(at)", title: "Role changed for \(senders[at % senders.count])",
      description: at % 2 == 0 ? "Member to owner, by an administrator" : "Owner to member",
      meta: "14:" + (at % 60 < 10 ? "0" : "") + String(at % 60))
  }

  /// Rows whose heights differ: no description, one line, and a title that wraps.
  static let uneven: [PMVirtualListItem] = (0..<1000).map { at in
    PMVirtualListItem(
      id: "u\(at)",
      title: at % 5 == 0
        ? "export-2026-eu-west-1-production-customer-support-archive-part-\(at)-of-1000"
        : "Result \(at + 1)",
      description: at % 3 == 0 ? nil : subjects[at % subjects.count])
  }

  private static let empty = PMEmptyStateProps(
    title: "No messages", description: "Messages you receive will appear here.")

  private static func avatar(_ item: PMVirtualListItem) -> PMContent {
    PMContent(PMAvatar(props: PMAvatarProps(name: item.title)))
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "an inbox — ten thousand rows that are picked, in a box",
        expect: [
          "label": "Inbox", "loading": "", "empty": "",
          "contains": "List[part=item interactive=true],Avatar",
        ]
      ) {
        VirtualListBox {
          PMVirtualList(
            props: PMVirtualListProps(
              label: "Inbox", items: Self.inbox(10_000), emptyState: Self.empty, onSelect: { _ in },
              leading: Self.avatar))
        }
      },
      PMStateEntry(
        "rows that navigate — the current one is marked",
        expect: ["contains": "List[part=item interactive=true current=true]"]
      ) {
        VirtualListBox {
          PMVirtualList(
            props: PMVirtualListProps(
              label: "Messages",
              items: Self.inbox(200).enumerated().map { at, item in
                var linked = item
                linked.href = "#\(item.id)"
                linked.current = at == 0
                return linked
              },
              emptyState: Self.empty))
        }
      },
      PMStateEntry(
        "rows that are read — a log of records",
        expect: ["label": "Audit log", "contains": "List[part=item interactive=]"]
      ) {
        VirtualListBox {
          PMVirtualList(props: PMVirtualListProps(label: "Audit log", items: Self.audit, emptyState: nil))
        }
      },
      PMStateEntry(
        "rows of unequal height — measured as they are drawn",
        expect: ["label": "Search results"]
      ) {
        VirtualListBox {
          PMVirtualList(
            props: PMVirtualListProps(
              label: "Search results", items: Self.uneven, emptyState: nil, onSelect: { _ in }))
        }
      },
      PMStateEntry(
        "loading more — placeholder rows after the last row",
        expect: ["loading": "true", "empty": ""]
      ) {
        PMVirtualList(
          props: PMVirtualListProps(
            label: "Inbox", items: Self.inbox(6), emptyState: Self.empty, onSelect: { _ in },
            hasMore: true, loading: true, onLoadMore: {}))
      },
      PMStateEntry("loading — no rows yet", expect: ["loading": "true", "empty": ""]) {
        PMVirtualList(
          props: PMVirtualListProps(
            label: "Inbox", items: [], emptyState: Self.empty, hasMore: true, loading: true))
      },
      PMStateEntry(
        "empty — nothing to show", expect: ["empty": "true", "loading": "", "contains": "EmptyState"]
      ) {
        PMVirtualList(props: PMVirtualListProps(label: "Inbox", items: [], emptyState: Self.empty))
      },
      PMStateEntry("narrow — a phone’s column", expect: ["label": "Inbox"]) {
        VirtualListBox(narrow: true) {
          PMVirtualList(
            props: PMVirtualListProps(
              label: "Inbox", items: Self.inbox(10_000), emptyState: Self.empty, onSelect: { _ in },
              leading: Self.avatar))
        }
      },
    ]
  }
}

/// A box four `space.10`s tall for the list to fill, the web fixture's
/// harness; narrow, three `space.10`s wide, the narrowest phone's column.
private struct VirtualListBox<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  var narrow = false
  @ViewBuilder let content: () -> Content

  var body: some View {
    let step = theme.defaultDensity.space.s10
    content()
      .frame(width: narrow ? step * PMFixtureSpan.log : nil, height: step * PMFixtureSpan.region)
      .frame(maxWidth: .infinity, alignment: .leading)
  }
}
