// NotificationCenter (`design/components/notification-center.md`), adapted on
// iOS: the bell in a product's toolbar, Button's icon-only ghost/neutral
// `notification` with its count, which opens the notifications in a popover
// that iOS presents as a sheet on iPhone, as tall as the list up to the sheet's
// cap. On iPad the popover hangs from the trigger's trailing bottom corner, as
// the web's panel aligns to the trigger's end, four `space-10` steps wide
// (`PMRecipe.popoverWidth`, Popover's). The app places the trigger where its
// toolbar is, in AppShell's topbar.
//
// The count is `unreadCount` when it is given, and otherwise the number of
// items not `read`. It is Button's count: "99+" past 99, nothing at zero, and
// `messages.unread` as the trigger's name while something is unread; at zero
// the trigger is named by `label`.
//
// The panel is the header (`label` as Heading level 2 at `md`, and, when
// `onReadAll` is given and something is unread, Button's ghost/accent `sm`
// command `messages.markAllRead`), a `border.subtle` hairline, and the body,
// which scrolls under the header. The body is a List named by `label`, a row
// per notification: the mark (the unread dot, Badge's accent dot whose words
// are `messages.unreadMark`, in a `space-3` slot that a read row keeps, then
// the author's Avatar at `md`, or the icon in a `space-7` `neutral.subtle`
// round well, `text.secondary`), the title, the description, the time as the
// row's meta, and, with `onRead`, the read control on an unread row (Button's
// ghost/neutral `sm` icon-only `confirm`, named `messages.markRead`) or its
// room on a read row, so the times stand in one column. A row with `href` is a
// link, routed through `onNavigate`; without one it is a button with
// `onSelect`, and text otherwise. Opening a row calls `onSelect` with its id
// and closes the panel; it does not call `onRead`. With `hasMore` and rows, a
// command under the list (`messages.more`, ghost/neutral `sm`) calls
// `onLoadMore`, and is busy while `loading`. With nothing loaded, `loading`
// draws three placeholder rows, one element named by `messages.loading`, and
// with nothing loading, EmptyState with the `notification` icon and
// `messages.empty` at heading level 3.
//
// The header and the rows start at the List's edge, `space-4` in, so the
// heading stands over the marks, and the header is `space-4` from the top.
// Each row and the hairline cross the panel.
//
// A rise in the count after the member appears is announced politely with
// `messages.unread`, unless it arrives as a load ends. iOS moves VoiceOver's
// focus itself when the element it is on leaves, so a read control that leaves
// hands no focus on. iOS has no busy state for a view, so the body is not
// marked busy while a window loads (`PLATFORM_GAPS` in
// `packages/native/src/pending.ts`). `open` with `onOpenChange` is the controlled pair;
// `defaultOpen` opens it on its own. The harness draws no presentation, so the
// states fixture draws the open panel in place under its trigger.

import PolymorphTokens
import SwiftUI

public struct PMNotificationCenter: PMNotificationCenterRendering {
  @Environment(\.pmTheme) private var theme
  @State private var presented: Bool
  /// What the member last announced: the unread sentence after a rise.
  @State private var said: String?
  private let props: PMNotificationCenterProps
  /// Draws the open panel in place under the trigger, as the states fixture does.
  private var inPlace = false

  public init(props: PMNotificationCenterProps) {
    self.props = props
    _presented = State(initialValue: props.defaultOpen ?? false)
  }

  fileprivate init(inPlace props: PMNotificationCenterProps) {
    self.init(props: props)
    inPlace = true
  }

  public var body: some View {
    let open = props.open ?? presented
    let messages = props.messages ?? PMStrings.notificationCenterMessages
    let count = props.unreadCount.map { Int($0) } ?? props.items.filter { !$0.read }.count
    let trigger = PMButton(
      props: PMButtonProps(
        label: props.label, appearance: .ghostNeutral, icon: .notification, iconOnly: true,
        onClick: { setOpen(true) }, expanded: open,
        count: PMButtonCount(value: Double(count), label: messages.unread(props.label, Double(count)))))
    let panel = PMNotificationPanel(
      props: props, messages: messages, count: count, framed: inPlace
    ) { setOpen(false) }

    Group {
      if inPlace {
        VStack(alignment: .trailing, spacing: theme.defaultDensity.space.s1) {
          trigger
          if open { panel }
        }
        .frame(maxWidth: .infinity, alignment: .trailing)
      } else {
        trigger
          .modifier(
            PMAnchoredPresentation(
              isPresented: Binding(get: { open }, set: setOpen), compact: .sheet,
              anchor: .point(.bottomTrailing), edge: .top, scrolls: false
            ) { panel }
          )
      }
    }
    .accessibilityElement(children: .contain)
    .pmLiveAnnouncement(said, assertive: false)
    .onChange(of: PMNotificationSeen(count: count, loading: props.loading ?? false)) { before, now in
      if now.count > before.count && !before.loading {
        said = messages.unread(props.label, Double(now.count))
      } else if now.count < before.count {
        said = nil
      }
    }
    .pmMember("NotificationCenter", ["state": open ? "open" : "closed"])
  }

  private func setOpen(_ open: Bool) {
    presented = open
    props.onOpenChange?(open)
  }
}

/// The count and whether a window loads, observed together, so a rise that
/// arrives as a load ends is told from one that arrives on its own.
private struct PMNotificationSeen: Equatable {
  let count: Int
  let loading: Bool
}

/// The panel: the header, the hairline and the body. In a presentation the
/// body scrolls under the header; in place it is drawn whole on the anchored
/// panel's surface.
private struct PMNotificationPanel: View {
  @Environment(\.pmTheme) private var theme
  @PMCompactWidth private var compact
  let props: PMNotificationCenterProps
  let messages: PMNotificationCenterMessages
  let count: Int
  let framed: Bool
  let close: @MainActor () -> Void

  var body: some View {
    let space = theme.defaultDensity.space
    let widest = space.s10 * PMRecipe.popoverWidth
    VStack(alignment: .leading, spacing: 0) {
      header
        .padding(.horizontal, space.s4)
        .padding(.top, space.s4)
        .padding(.bottom, space.s3)
      PMRule(theme.colors.borderSubtle)
      if framed {
        content
      } else {
        PMPanelScroll { content }
      }
    }
    .frame(
      minWidth: 0, idealWidth: compact || framed ? nil : widest,
      maxWidth: compact && !framed ? .infinity : widest, alignment: .topLeading
    )
    .clipShape(RoundedRectangle(cornerRadius: framed ? theme.radius.lg : 0))
    .modifier(PMPanelFrame(visible: framed))
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(props.label))
    .pmMember("NotificationCenter", ["part": "panel"])
  }

  /// `label` as the panel's heading, and the read-all command while it does something.
  private var header: some View {
    let density = theme.defaultDensity
    return HStack(spacing: density.space.s3) {
      PMHeading(props: PMHeadingProps(level: .level2, size: .md, children: props.label))
        .frame(maxWidth: .infinity, alignment: .leading)
      if let readAll = props.onReadAll, count > 0 {
        PMButton(
          props: PMButtonProps(
            label: messages.markAllRead, appearance: .ghostAccent, size: .sm, onClick: readAll))
      }
    }
    .frame(minHeight: density.controlHeight.sm)
  }

  /// The rows, the placeholder rows or the empty state, and the more command.
  private var content: some View {
    let space = theme.defaultDensity.space
    let loading = props.loading ?? false
    return VStack(alignment: .leading, spacing: 0) {
      if !props.items.isEmpty {
        PMList(
          props: PMListProps(
            label: props.label,
            children: PMContent(ForEach(props.items, id: \.id) { item in row(item) })))
      } else if loading {
        placeholders
      } else {
        PMEmptyState(
          props: PMEmptyStateProps(
            title: messages.empty, icon: .notification, headingLevel: .headingLevel3))
      }
      if props.hasMore == true && !props.items.isEmpty {
        PMButton(
          props: PMButtonProps(
            label: messages.more, appearance: .ghostNeutral, size: .sm, loading: loading,
            onClick: props.onLoadMore))
        .padding(.vertical, space.s2)
        .frame(maxWidth: .infinity)
      }
    }
  }

  /// One notification as a List item: opening it calls `onSelect` and closes the panel.
  private func row(_ item: PMNotificationItem) -> PMList.Item {
    let select = props.onSelect
    let close = close
    var open: (@MainActor () -> Void)? = nil
    if item.href != nil || select != nil {
      open = {
        select?(item.id)
        close()
      }
    }
    return PMList.Item(
      props: PMListItemProps(
        title: item.title, description: item.description, meta: item.time, href: item.href,
        onNavigate: props.onNavigate, onSelect: open,
        leading: PMContent(PMNotificationMark(item: item, words: messages.unreadMark)),
        trailing: trailing(item)))
  }

  /// The read control on an unread row, its room on a read one, nothing without `onRead`.
  private func trailing(_ item: PMNotificationItem) -> PMContent? {
    guard let onRead = props.onRead else { return nil }
    if item.read {
      return PMContent(
        Color.clear
          .frame(width: theme.defaultDensity.controlHeight.sm, height: 0)
          .accessibilityHidden(true))
    }
    return PMContent(
      PMButton(
        props: PMButtonProps(
          label: messages.markRead, appearance: .ghostNeutral, size: .sm, icon: .confirm,
          iconOnly: true, onClick: { onRead(item.id) })))
  }

  /// Three rows of placeholders where the rows will be: a circle where the
  /// avatars stand, past the dot's slot, and a title's and a description's
  /// lines, one element named by `messages.loading`.
  private var placeholders: some View {
    let space = theme.defaultDensity.space
    return VStack(alignment: .leading, spacing: 0) {
      ForEach(0..<Self.placeholderRows, id: \.self) { _ in
        HStack(spacing: space.s3) {
          PMSkeleton(props: PMSkeletonProps(shape: .circle, size: .s7))
          VStack(alignment: .leading, spacing: space.s1) {
            PMSkeleton(props: PMSkeletonProps(textStep: .sm))
            PMSkeleton(props: PMSkeletonProps(textStep: .xs, width: .twoThirds))
          }
          .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, space.s3)
        .padding(.leading, space.s4 + space.s3 + space.s2)
        .padding(.trailing, space.s4)
      }
    }
    .accessibilityElement(children: .ignore)
    .accessibilityLabel(Text(messages.loading))
    .accessibilityAddTraits(.updatesFrequently)
    .pmMember("NotificationCenter", ["part": "placeholder"])
  }

  /// The placeholder rows drawn while the first window loads, as the web member draws them.
  private static var placeholderRows: Int { 3 }
}

/// A row's mark: the unread dot in its slot, then the author's Avatar, or the
/// icon in its well.
private struct PMNotificationMark: View {
  @Environment(\.pmTheme) private var theme
  let item: PMNotificationItem
  let words: String

  var body: some View {
    let space = theme.defaultDensity.space
    HStack(spacing: space.s2) {
      // The slot is drawn on a read row too, so every mark stands in one column.
      Color.clear
        .frame(width: space.s3, height: space.s3)
        .overlay {
          if !item.read {
            PMBadge(props: PMBadgeProps(tone: .accent, dot: true, children: words))
          }
        }
      if let author = item.author {
        PMAvatar(props: PMAvatarProps(name: author, src: item.avatar, size: .md))
      } else if let icon = item.icon {
        PMIconView(icon, size: .md)
          .foregroundStyle(theme.colors.textSecondary.color)
          .frame(width: space.s7, height: space.s7)
          .background(theme.colors.neutralSubtle.color, in: RoundedRectangle(cornerRadius: theme.radius.pill))
          .accessibilityHidden(true)
      }
    }
  }
}

/// NotificationCenter's states, from the spec's States table: the closed
/// trigger with its count, and the open panel drawn in place under it,
/// because the harness renders no presentation.
public struct NotificationCenterStates: PMStates {
  public let member = "NotificationCenter"

  public init() {}

  /// Four notifications, newest first: a mention, an assignment, a finished export, a comment.
  static let items: [PMNotificationItem] = [
    PMNotificationItem(
      id: "mention", title: "Ada Okafor mentioned you in Billing",
      description: "“Can you check the March invoice before Friday?”", time: "2m", read: false,
      author: "Ada Okafor", href: "/notifications/mention"),
    PMNotificationItem(
      id: "assigned", title: "Bao Tran assigned you a ticket",
      description: "Invoice shows the wrong currency", time: "1h", read: false,
      author: "Bao Tran", href: "/notifications/assigned"),
    PMNotificationItem(
      id: "export", title: "Your export is ready", description: "tickets-march.csv, 2.4 MB",
      time: "3h", read: false, icon: .download, href: "/notifications/export"),
    PMNotificationItem(
      id: "comment", title: "Carmen Ruiz replied to your comment", time: "1d", read: true,
      author: "Carmen Ruiz", href: "/notifications/comment"),
  ]

  /// The mention and the export unread, so the open panel shows read and unread rows together.
  static let someRead: [PMNotificationItem] = items.enumerated().map { at, item in
    var marked = item
    marked.read = at != 0 && at != 2
    return marked
  }

  static let allRead: [PMNotificationItem] = items.map { item in
    var marked = item
    marked.read = true
    return marked
  }

  /// The same notifications with no address: each row is picked.
  static let picked: [PMNotificationItem] = someRead.map { item in
    var bare = item
    bare.href = nil
    return bare
  }

  static let long = PMNotificationItem(
    id: "long",
    title: "ticket-export-2026-eu-west-1-production-customer-support-archive-part-0001-of-0042",
    description:
      "The export of every ticket in the production workspace finished, and the archive is split into forty-two parts.",
    time: "5m", read: false, icon: .download, href: "/notifications/long")

  private static let label = "Notifications"

  /// The member with every handler, the rows' links going to the app's router.
  private static func center(
    _ items: [PMNotificationItem], open: Bool = false, unreadCount: Double? = nil,
    reads: Bool = true, loading: Bool? = nil, hasMore: Bool? = nil
  ) -> some View {
    var read: (@MainActor (String) -> Void)? = nil
    var readAll: (@MainActor () -> Void)? = nil
    var more: (@MainActor () -> Void)? = nil
    if reads {
      read = { _ in }
      readAll = {}
    }
    if hasMore == true { more = {} }
    let props = PMNotificationCenterProps(
      label: label, items: items, unreadCount: unreadCount, onRead: read, onReadAll: readAll,
      onSelect: { _ in }, onNavigate: { _ in }, defaultOpen: open, loading: loading,
      hasMore: hasMore, onLoadMore: more)
    return Group {
      if open {
        PMNotificationCenter(inPlace: props)
      } else {
        PMNotificationCenter(props: props)
      }
    }
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "closed", expect: ["state": "closed", "contains": "Button[count=3 expanded=false]"]
      ) {
        Self.center(Self.items)
      },
      PMStateEntry(
        "open — links, two read controls",
        expect: [
          "state": "open",
          "contains": "NotificationCenter[part=panel],List[part=item interactive=true]",
        ]
      ) {
        Self.center(Self.someRead, open: true)
      },
      PMStateEntry(
        "everything read — no read-all, no read control",
        expect: ["state": "open", "contains": "Button[count=]"]
      ) {
        Self.center(Self.allRead, open: true)
      },
      PMStateEntry(
        "more unread than loaded — the count reads 99+",
        expect: ["state": "closed", "contains": "Button[count=99+]"]
      ) {
        Self.center(Self.items, unreadCount: 128)
      },
      PMStateEntry(
        "picked rows — the titles are buttons",
        expect: ["state": "open", "contains": "List[part=item interactive=true]"]
      ) {
        Self.center(Self.picked, open: true)
      },
      PMStateEntry("no read controls — the dots only", expect: ["state": "open", "contains": "List[part=item interactive=true]"]) {
        Self.center(Self.someRead, open: true, reads: false)
      },
      PMStateEntry("empty", expect: ["state": "open", "contains": "EmptyState"]) {
        Self.center([], open: true)
      },
      PMStateEntry("loading — the placeholder rows", expect: ["state": "open", "contains": "NotificationCenter[part=placeholder]"]) {
        Self.center([], open: true, loading: true)
      },
      PMStateEntry(
        "a list with more to load — the more command", expect: ["state": "open"]
      ) {
        Self.center(Self.someRead, open: true, hasMore: true)
      },
      PMStateEntry(
        "the next window loading — the more command is busy",
        expect: ["state": "open", "contains": "Button[state=loading]"]
      ) {
        Self.center(Self.someRead, open: true, loading: true, hasMore: true)
      },
      PMStateEntry("long words — they wrap", expect: ["state": "open"]) {
        Self.center([Self.long] + Self.someRead, open: true)
      },
    ]
  }
}
