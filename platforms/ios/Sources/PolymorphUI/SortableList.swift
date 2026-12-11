// SortableList (`design/components/sortable-list.md`): a list a person puts in
// order. It is the platform's own reorder: a SwiftUI `List` whose `ForEach`
// takes `onMove`, always in edit mode, so the system's reorder control stands
// at each row's end and a drag on it moves the row, as in the system's own
// lists. The web's handle at the row's start, its keys and its Move up and Move
// down Buttons are the web's form; here the control is the system's, and Move
// up and Move down are each row's VoiceOver actions.
//
// A row reads as List's item does: the `leading` mark, then the text column,
// which takes the free width (the `title` in `text.sm` `text.primary`, the
// `description` under it in `text.xs` `text.secondary`, `space.1` apart, two
// lines at most, both wrapping), then `meta` in `text.xs` `text.secondary` on
// one line, then `trailing`. It is `space.3` and `space.4` inside and at least
// the large control height and the hit target tall. Rows are separated by
// `border.subtle` hairlines, and the list draws no rule above its first row or
// below its last.
//
// A fixed row (`disabled` on the item), and every row of a disabled list,
// takes `moveDisabled`: the system draws no reorder control on it and offers
// no action, and it moves only as the rows around it do. A drop calls
// `onChange` once with every row's id in the new order; a row dropped where it
// was calls nothing. `value` makes the order the app's: an id no item has is
// passed over and an item it leaves out follows the rest. Without it the list
// holds the order, from the order of `items`. A move by a VoiceOver action
// takes the `sortablelist.reflow` binding, the `default` spring, which Reduce
// Motion removes; the system draws a drag's own motion.
//
// A SwiftUI `List` does not size to its rows, and this one sits in the page's
// scroll, so each row reports its height, the list takes their sum and does
// not scroll itself. The rendering harness draws no scroll view's content, so
// with scrolling off (`pmPageScrolls`) the rows are a stack with the same
// rows, without the system's reorder controls. A list with no row draws
// nothing: an EmptyState stands in its place.
//
// The list is one container named by `label`. Each row's leading mark, text
// and meta are one element, read in that order, with `messages.moveUp` and
// `messages.moveDown` as its actions, the one that cannot move it at an end
// left out; after each, `messages.moved` is announced with the row's title,
// its new position and the count. A trailing control stays its own element.
// The system's reorder control has UIKit's own name, and its drag tells
// VoiceOver where the row lands, so the handle's name, the instructions and
// the lift, drop and put-back sentences have no part here.

import PolymorphTokens
import SwiftUI

public struct PMSortableList: PMSortableListRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  /// The order the list holds while the app does not, as ids.
  @State private var own: [String]
  /// Each row's height as the list lays it out, by the row's id.
  @State private var heights: [String: CGFloat] = [:]
  private let props: PMSortableListProps

  public init(props: PMSortableListProps) {
    self.props = props
    _own = State(initialValue: props.items.map(\.id))
  }

  public var body: some View {
    let rows = Self.ordered(props.items, props.value ?? own)
    let disabled = props.disabled ?? false
    if !rows.isEmpty {
      Group {
        if scrolls {
          list(rows, disabled: disabled)
        } else {
          VStack(spacing: 0) {
            ForEach(Array(rows.enumerated()), id: \.element.id) { index, item in
              row(item, at: index, of: rows, disabled: disabled)
                .overlay(alignment: .top) {
                  if index > 0 { PMRule(theme.colors.borderSubtle) }
                }
            }
          }
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.label))
      .pmMember("SortableList", attributes(rows, disabled: disabled))
    }
  }

  /// The rows in the platform's list, in edit mode, as tall as its rows.
  private func list(_ rows: [PMSortableListItem], disabled: Bool) -> some View {
    let least = max(theme.defaultDensity.controlHeight.lg, theme.defaultDensity.hitTarget)
    let total = rows.reduce(0) { $0 + (heights[$1.id] ?? least) }
    return List {
      ForEach(Array(rows.enumerated()), id: \.element.id) { index, item in
        row(item, at: index, of: rows, disabled: disabled)
          .listRowInsets(EdgeInsets())
          .listRowBackground(Color.clear)
          .listRowSeparatorTint(theme.colors.borderSubtle.color)
          .listRowSeparator(index == rows.count - 1 ? .hidden : .visible, edges: .bottom)
          .listRowSeparator(.hidden, edges: .top)
          .moveDisabled(disabled || item.disabled == true)
          .pmReportsRowHeight { heights[item.id] = $0 }
      }
      .onMove { from, to in
        var order = rows.map(\.id)
        order.move(fromOffsets: from, toOffset: to)
        commit(order, rows)
      }
    }
    .listStyle(.plain)
    .scrollContentBackground(.hidden)
    .environment(\.defaultMinListRowHeight, 0)
    .contentMargins(.vertical, 0, for: .scrollContent)
    .scrollDisabled(true)
    .frame(height: total)
    #if os(iOS)
      .environment(\.editMode, .constant(.active))
    #endif
  }

  private func row(_ item: PMSortableListItem, at index: Int, of rows: [PMSortableListItem], disabled: Bool)
    -> some View
  {
    let movable = !disabled && item.disabled != true
    let messages = props.messages
    let up = messages?.moveUp ?? PMStrings.sortableListMoveUp
    let down = messages?.moveDown ?? PMStrings.sortableListMoveDown
    let attributes = ["part": "item", "id": item.id].merging(
      movable ? [:] : ["disabled": "true"], uniquingKeysWith: { a, _ in a })
    var actions: [PMAccessibilityAction] = []
    if movable && index > 0 {
      actions.append(PMAccessibilityAction(name: up) { move(item, by: -1, in: rows) })
    }
    if movable && index < rows.count - 1 {
      actions.append(PMAccessibilityAction(name: down) { move(item, by: 1, in: rows) })
    }
    return PMSortableRow(item: item, attributes: attributes, actions: actions)
  }

  /// A VoiceOver action's move: one place up or down, on the reflow spring,
  /// then the sentence that says where the row is.
  private func move(_ item: PMSortableListItem, by step: Int, in rows: [PMSortableListItem]) {
    guard let from = rows.firstIndex(where: { $0.id == item.id }), rows.indices.contains(from + step)
    else { return }
    var order = rows.map(\.id)
    order.swapAt(from, from + step)
    withAnimation(reduceMotion ? nil : theme.defaultMotion.spring.base.animation) {
      commit(order, rows)
    }
    let position = Double(from + step + 1)
    let count = Double(rows.count)
    let sentence =
      props.messages?.moved(item.title, position, count)
      ?? PMStrings.sortableListMoved(title: item.title, position: position, count: count)
    AccessibilityNotification.Announcement(sentence).post()
  }

  /// The new order, reported once when it differs from the order drawn.
  private func commit(_ order: [String], _ rows: [PMSortableListItem]) {
    guard order != rows.map(\.id) else { return }
    own = order
    props.onChange?(order)
  }

  /// The items in `order`: each id an item has, once, then every item the
  /// order leaves out, in the order of `items`.
  static func ordered(_ items: [PMSortableListItem], _ order: [String]) -> [PMSortableListItem] {
    var byId: [String: PMSortableListItem] = [:]
    for item in items where byId[item.id] == nil { byId[item.id] = item }
    var placed: [PMSortableListItem] = []
    for id in order {
      if let item = byId.removeValue(forKey: id) { placed.append(item) }
    }
    return placed + items.filter { byId.removeValue(forKey: $0.id) != nil }
  }

  private func attributes(_ rows: [PMSortableListItem], disabled: Bool) -> [String: String] {
    var attributes = ["order": rows.map(\.id).joined(separator: ",")]
    if disabled { attributes["disabled"] = "true" }
    return attributes
  }
}

/// A row: the leading mark, the text and the meta as one element with the
/// row's actions, then the trailing part, its own element.
private struct PMSortableRow: View {
  @Environment(\.pmTheme) private var theme
  let item: PMSortableListItem
  /// The row's identity, on its element alone: on the whole row it would
  /// name the trailing control's element too.
  let attributes: [String: String]
  let actions: [PMAccessibilityAction]

  var body: some View {
    let density = theme.defaultDensity
    let space = density.space
    let colors = theme.colors

    HStack(spacing: space.s3) {
      HStack(spacing: space.s3) {
        if let leading = item.leading {
          leading.fixedSize()
        }
        VStack(alignment: .leading, spacing: space.s1) {
          Text(item.title)
            .pmTextStyle(theme.text.sm)
            .foregroundStyle(colors.textPrimary.color)
          if let description = item.description {
            Text(description)
              .pmTextStyle(theme.text.xs)
              .foregroundStyle(colors.textSecondary.color)
              .lineLimit(PMRecipe.sortableListDescriptionLines)
          }
        }
        .multilineTextAlignment(.leading)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        if let meta = item.meta {
          Text(meta)
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(colors.textSecondary.color)
            .lineLimit(1)
            .fixedSize()
        }
      }
      .accessibilityElement(children: .combine)
      .pmAccessibilityActions(actions)
      .pmMember("SortableList", attributes)
      if let trailing = item.trailing {
        trailing.fixedSize()
      }
    }
    .padding(.vertical, space.s3)
    .padding(.horizontal, space.s4)
    .frame(maxWidth: .infinity, minHeight: max(density.controlHeight.lg, density.hitTarget), alignment: .leading)
  }
}

/// SortableList's states, from the spec's States table.
public struct SortableListStates: PMStates {
  public let member = "SortableList"

  public init() {}

  private static let columnOrder = "Column order"

  private static let columns = [
    PMSortableListItem(id: "name", title: "Name"),
    PMSortableListItem(id: "status", title: "Status"),
    PMSortableListItem(id: "owner", title: "Owner"),
    PMSortableListItem(id: "priority", title: "Priority"),
    PMSortableListItem(id: "updated", title: "Last updated"),
  ]

  private static let tracks = [
    PMSortableListItem(id: "harbour", title: "Harbour Lights", description: "Mara Quinn", meta: "3:41"),
    PMSortableListItem(id: "paper", title: "Paper Moons", description: "The Lowlands", meta: "4:12"),
    PMSortableListItem(id: "slow", title: "Slow Weather", description: "Ines Achebe", meta: "5:03"),
    PMSortableListItem(id: "tidal", title: "Tidal", description: "Mara Quinn", meta: "2:58"),
  ]

  private static let steps = [
    PMSortableListItem(id: "brief", title: "Read the brief"),
    PMSortableListItem(id: "draft", title: "Write a first draft"),
    PMSortableListItem(id: "review", title: "Ask for a review"),
    PMSortableListItem(id: "ship", title: "Publish"),
  ]

  private static let people = ["Ada Okafor", "Bao Tran", "Carmen Ruiz"]

  private static let longTitle =
    "quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042"

  public var entries: [PMStateEntry] {
    let rota = Self.people.enumerated().map { index, person in
      PMSortableListItem(
        id: person, title: person,
        leading: AnyView(PMAvatar(props: PMAvatarProps(name: person, size: .sm))),
        trailing: AnyView(
          PMSwitch(props: PMSwitchProps(defaultChecked: index != 1, ariaLabel: "\(person) is available"))))
    }
    let priorities = [
      PMSortableListItem(id: "a", title: "Fix the sign-in loop"),
      PMSortableListItem(
        id: "b", title: "Move the billing export",
        description:
          "The export runs at night and times out for the largest accounts, so it moves to the queue that already runs the invoices, with a retry for each account.",
        trailing: AnyView(PMBadge(props: PMBadgeProps(tone: .warning, children: "Blocked")))),
      PMSortableListItem(id: "c", title: "Answer the survey"),
    ]
    let fixed = Self.columns.enumerated().map { index, column in
      PMSortableListItem(id: column.id, title: column.title, disabled: index == 0)
    }
    return [
      PMStateEntry(
        "default — the columns of a table, in the order a person set",
        expect: ["label": Self.columnOrder, "order": "name,status,owner,priority,updated"]
      ) {
        PMSortableList(props: PMSortableListProps(label: Self.columnOrder, items: Self.columns))
      },
      PMStateEntry("a playlist — a description and a meta on each row", expect: ["label": "Up next"]) {
        PMSortableList(props: PMSortableListProps(label: "Up next", items: Self.tracks))
      },
      PMStateEntry(
        "a rota — a leading Avatar and a trailing Switch on each row",
        // The leading Avatar is part of its row's element; the Switch keeps its own.
        expect: ["label": "On-call order", "contains": "Switch"]
      ) {
        PMSortableList(props: PMSortableListProps(label: "On-call order", items: rota))
      },
      PMStateEntry(
        "rows of different heights — a long description wraps to two lines",
        expect: ["label": "Priorities", "contains": "Badge"]
      ) {
        PMSortableList(props: PMSortableListProps(label: "Priorities", items: priorities))
      },
      PMStateEntry(
        "a fixed row — the first column cannot move",
        expect: ["contains": "SortableList[part=item id=name disabled=true]"]
      ) {
        PMSortableList(props: PMSortableListProps(label: "Columns, the first fixed", items: fixed))
      },
      PMStateEntry("disabled — no row moves", expect: ["disabled": "true"]) {
        PMSortableList(props: PMSortableListProps(label: Self.columnOrder, items: Self.columns, disabled: true))
      },
      PMStateEntry(
        "controlled — the application holds the order",
        expect: ["order": "updated,name,status,owner,priority"]
      ) {
        PMSortableList(
          props: PMSortableListProps(
            label: Self.columnOrder, items: Self.columns,
            value: ["updated", "name", "status", "owner", "priority"], onChange: { _ in }))
      },
      // A row is held only by the system's own drag, which no prop reaches;
      // Move up and Move down are every movable row's VoiceOver actions.
      PMStateEntry(
        "lifted — a row held, with its Move up and Move down", expect: ["label": "Checklist steps"]
      ) {
        PMSortableList(props: PMSortableListProps(label: "Checklist steps", items: Self.steps))
      },
      PMStateEntry(
        "a long title — it wraps, so the list does not widen the page", expect: ["label": "Exports"]
      ) {
        PMSortableList(
          props: PMSortableListProps(
            label: "Exports",
            items: [
              PMSortableListItem(id: "long", title: Self.longTitle, meta: "4.2 GB"),
              PMSortableListItem(id: "short", title: "Summary", meta: "12 KB"),
            ]))
      },
      PMStateEntry(
        "empty — an EmptyState stands in its place", expect: ["hidden": "true", "renders": "nothing"]
      ) {
        PMSortableList(props: PMSortableListProps(label: Self.columnOrder, items: []))
      },
    ]
  }
}
