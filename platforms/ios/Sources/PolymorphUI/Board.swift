// Board (`design/components/board.md`): named columns of cards a person moves
// within a column and from one column to another. Each column is a lane, a
// `bg.subtle` area at `radius.lg` with `space.3` inside, holding its header and
// a SwiftUI `List` of its cards. On a phone, in a compact width class, in a
// board narrower than `36rem` (`PMRecipe.boardStackBelow`) and for a
// `vertical` board, the lanes are stacked, `space.5` apart, each as wide as
// the board. Otherwise they stand side by side in a horizontal scroll view,
// sharing the board's width equally, each at least `space.10 × 2 + space.7`
// and at most `space.10 × 4` wide, and the board scrolls sideways when they do
// not fit; the lanes are as tall as the tallest.
//
// The moves are the platform's own. Each column's `List` is always in edit
// mode, as SortableList's is, so the system's reorder control stands at each
// movable card's end and a drag on it moves the card within its column, by
// the `ForEach`'s `onMove`. A long press on a card lifts it in the system's
// drag (`draggable`), which carries the card's id and the board's own mark as
// a `Transferable` of a type of its own (`UTType.pmBoardCard`), a dynamic type
// that no Info.plist declares and that conforms to `.data` alone, readable by
// the app's own process only, so no other app and no text field takes it. A
// board takes only a card it lifted: with two boards on a screen, a card
// dropped on the other is refused, though that board's column makes room for
// it while it passes. Another column's `List` takes the drop between its
// cards, by the `ForEach`'s `onInsert`, which UIKit draws as the room the
// cards make; the column's header, the room around its list and the empty
// line of a column with no card take it too, and put the card at the column's
// end. SwiftUI's `Transferable` drop on a `ForEach`
// (`dropDestination(for:action:)`) is not used, because it receives nothing
// beside `onMove`; `onInsert` with the type's item provider does.
//
// Every move has a way without a drag. A card's context menu, opened by a long
// press, a secondary click or the keyboard's menu key, lists Move up, Move
// down and Move to each other column that takes cards, and VoiceOver offers
// the same as the card's actions; one that cannot move the card, at the top
// or the bottom of its column, is left out. A card moved to another column
// keeps its place there, or goes to the end of a column that has fewer cards,
// as the web's keys do. Each move calls `onChange` once, with every column's
// ids and the move, and is announced with `messages.moved`: the card's title,
// its column's title, its position and the column's count. A move by an
// action takes the `sortablelist.reflow` binding, the `default` spring, which
// Reduce Motion removes; the system draws a drag's own motion. A card dropped
// where it was calls nothing.
//
// A card is a SortableList row on a surface of its own: `bg.surface` with a
// `border.subtle` hairline at `radius.md`, `space.3` apart, drawn as the list
// row's background, so the reorder control sits inside it at its end. Inside,
// `space.3` and `space.4`, the `leading` mark, the text column (the `title` in
// `text.sm` `text.primary`, the `description` under it in `text.xs`
// `text.secondary`, two lines at most) and `meta` in `text.xs`
// `text.secondary`, as a List item lays them out; then `trailing`, beside the
// text where the text keeps `space.10 × 2`, else on a line of its own at the
// card's end. A card that opens (`href` or `onSelect`) is a row whose tap
// opens it, as a List item's is: the tap calls `onSelect`, then routes an
// `href` through `onNavigate`, else the environment's `openURL`. Its press
// covers the card but the trailing part, where a control takes its own press;
// a tap on a trailing mark that is not a control opens the card. A press
// draws the border in `border.default`. The open is the card's default action
// for VoiceOver, and the moves are its actions beside it. A card that only
// reads is one element of text and takes no tap.
//
// A fixed card (`disabled`), every card of a column no card enters
// (`disabled` on the column) and every card of a disabled board takes
// `moveDisabled`: the system draws no reorder control on it, it is not
// dragged and it offers no move. A closed column takes no drop and is not
// offered as a place to move to.
//
// The header is the column's title in the overline style (`text.xs`, in the
// system's overline case, `text.secondary`), a heading at `headingLevel` for VoiceOver,
// whose value is the count; the count beside it in `text.xs` `text.muted`
// with tabular figures, from `messages.count`; and the column's `trailing`
// control at its end. A column with no card shows `messages.empty` in
// `text.sm` `text.muted`, centred in a dashed `border.default` area of the
// large control height at `radius.md`, where a card can land; while a card is
// over a column, the column's lane is outlined in dashed `border.strong`. A
// board with no column draws nothing: an EmptyState stands in its place.
//
// A SwiftUI `List` does not size to its rows, and each column's sits in the
// board's scroll, so each card reports its height and the list takes their
// sum and does not scroll itself. The board is as tall as its lanes where the
// box it is given lets it be, as in a page's scroll view, and scrolls up and
// down inside a box that is shorter, as the platform's list does. The rendering harness draws no scroll
// view's content, so with scrolling off (`pmPageScrolls`) each column's cards
// are a stack of the same cards, without the system's reorder controls, its
// drag or its drop.
//
// The board is one container named by `label`, and each lane a container
// named by its column's title. The system's reorder control has UIKit's own
// name, and the system's drag tells VoiceOver where the card lands, so the
// handle's name, the instructions and the lift, drop and put-back sentences
// have no part here, nor do the web's Move to the previous and the next
// column, whose place the columns' names take.

import PolymorphTokens
import SwiftUI
import UniformTypeIdentifiers

public struct PMBoard: PMBoardRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmPageScrolls) private var scrolls
  @Environment(\.pmBoardLayout) private var forced
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  #if os(iOS)
    @Environment(\.horizontalSizeClass) private var sizeClass
  #endif
  /// Where each card is while the app does not hold it, once a card has moved.
  @State private var own: [String: [String]]?
  /// The board's own width, which decides whether its columns stack.
  @State private var width: CGFloat?
  /// Each card's height as its column's list lays it out, by the card's id.
  @State private var heights: [String: CGFloat] = [:]
  /// The column a dragged card is over, outside its list.
  @State private var receiving: String?
  /// The board's mark in the cards it lifts, so it takes no other board's card.
  @State private var token = UUID()
  private let props: PMBoardProps

  public init(props: PMBoardProps) {
    self.props = props
  }

  public var body: some View {
    let lanes = Self.placement(props.columns, props.value ?? own)
    let layout = self.layout
    if !lanes.isEmpty {
      Group {
        switch layout {
        case .stacked:
          VStack(alignment: .leading, spacing: theme.defaultDensity.space.s5) {
            ForEach(lanes, id: \.column.id) { lane in
              self.lane(lane, in: lanes)
            }
          }
        case .sideBySide:
          sideBySide(lanes)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .modifier(PMBoardFitsItsBox(scrolls: scrolls))
      .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width = $0 }
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.label))
      .pmMember("Board", attributes(lanes, layout: layout))
    }
  }

  // MARK: The layout

  /// Stacked on a compact width, in a narrow board and for `vertical`; side
  /// by side otherwise.
  private var layout: PMBoardLayout {
    if let forced { return forced }
    if props.orientation == .vertical { return .stacked }
    #if os(iOS)
      if sizeClass == .compact { return .stacked }
    #endif
    guard let width, width >= PMRecipe.boardStackBelow else { return .stacked }
    return .sideBySide
  }

  /// The lanes side by side, sharing the board's width between the least and
  /// the greatest column width, in a scroll view that scrolls sideways when
  /// they do not fit.
  @ViewBuilder
  private func sideBySide(_ lanes: [PMBoardLane]) -> some View {
    let space = theme.defaultDensity.space
    let gap = space.s5
    let least = space.s10 * PMRecipe.boardColumnMeasure + space.s7
    let most = space.s10 * PMRecipe.boardColumnMostMeasure
    let count = CGFloat(lanes.count)
    let share = ((width ?? 0) - gap * (count - 1)) / count
    let across = min(most, max(least, share))
    let row = HStack(alignment: .top, spacing: gap) {
      ForEach(lanes, id: \.column.id) { lane in
        self.lane(lane, in: lanes)
          .frame(width: across)
          .frame(maxHeight: .infinity, alignment: .top)
      }
    }
    .fixedSize(horizontal: false, vertical: true)
    if scrolls {
      ScrollView(.horizontal) {
        row.padding(.bottom, space.s2)
      }
      .scrollDisabled(share >= least)
    } else {
      row
    }
  }

  // MARK: A column

  private func lane(_ lane: PMBoardLane, in lanes: [PMBoardLane]) -> some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    let shape = RoundedRectangle(cornerRadius: theme.radius.lg)
    let accepts = Self.accepts(lane.column, disabled: disabled)
    var identity = ["part": "column", "id": lane.column.id]
    if lane.column.disabled == true { identity["disabled"] = "true" }
    return VStack(alignment: .leading, spacing: space.s3) {
      header(lane)
      if lane.items.isEmpty {
        empty(lane)
      } else if scrolls {
        list(lane, in: lanes)
      } else {
        VStack(spacing: 0) {
          ForEach(Array(lane.items.enumerated()), id: \.element.id) { index, item in
            card(item, at: index, in: lane, lanes: lanes, listed: false)
          }
        }
      }
    }
    .padding(space.s3)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(colors.bgSubtle.color, in: shape)
    .overlay {
      if receiving == lane.column.id {
        shape.strokeBorder(
          colors.borderStrong.color, style: StrokeStyle(lineWidth: PMRule.thickness, dash: dash))
      }
    }
    .modifier(
      PMBoardLaneDrop(accepts: accepts && scrolls, column: lane.column.id, receiving: $receiving) {
        drags in
        guard let id = drags.lazy.compactMap({ Self.taken($0, by: token) }).first else {
          return false
        }
        return place(id, into: lane.column.id, at: .end)
      }
    )
    .accessibilityElement(children: .contain)
    .accessibilityLabel(Text(lane.column.title))
    .pmMember("Board", identity)
  }

  /// The dash of the empty line and the receiving outline: two hairlines
  /// long, two apart, the web's `dashed` hairline.
  private var dash: [CGFloat] {
    [PMRule.thickness * 2, PMRule.thickness * 2]
  }

  /// The column's title, its count and its trailing control.
  private func header(_ lane: PMBoardLane) -> some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    let count = Double(lane.items.count)
    let counted = props.messages?.count(count) ?? count.formatted()
    return HStack(spacing: space.s2) {
      // Capitals are drawn only: the title is spoken as written. The text
      // publishes its drawn words as its label, in their case, whatever label it
      // is given, so the heading is an element of its own over it, named with
      // the title.
      Text(lane.column.title)
        .textCase(theme.overlineCase.textCase)
        .pmTextStyle(theme.text.xs)
        .foregroundStyle(colors.textSecondary.color)
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(lane.column.title)
        .accessibilityValue(Text(counted))
        .accessibilityAddTraits(.isHeader)
        .accessibilityHeading(heading)
      Text(counted)
        .pmTextStyle(theme.text.xs)
        .pmTabularFigures(theme.numeric.tabular)
        .foregroundStyle(colors.textMuted.color)
        .fixedSize()
        .accessibilityHidden(true)
      Spacer(minLength: 0)
      if let trailing = lane.column.trailing {
        trailing.fixedSize()
      }
    }
    .frame(minHeight: theme.defaultDensity.controlHeight.sm)
    .padding(.leading, space.s2)
  }

  /// The heading level VoiceOver reads for each column's title.
  private var heading: AccessibilityHeadingLevel {
    switch props.headingLevel ?? .headingLevel2 {
    case .headingLevel2: .h2
    case .headingLevel3: .h3
    case .headingLevel4: .h4
    }
  }

  /// A column with no card: the line that says so, where a card can land.
  private func empty(_ lane: PMBoardLane) -> some View {
    let colors = theme.colors
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    return Text(props.messages?.empty ?? PMStrings.boardEmpty)
      .pmTextStyle(theme.text.sm)
      .foregroundStyle(colors.textMuted.color)
      .multilineTextAlignment(.center)
      .padding(theme.defaultDensity.space.s3)
      .frame(maxWidth: .infinity, minHeight: theme.defaultDensity.controlHeight.lg)
      .overlay {
        shape.strokeBorder(
          colors.borderDefault.color, style: StrokeStyle(lineWidth: PMRule.thickness, dash: dash))
      }
      .opacity(receiving == lane.column.id ? 0 : 1)
  }

  /// The column's cards in the platform's list, in edit mode, as tall as its
  /// cards: `onMove` within the column, `onInsert` from another.
  private func list(_ lane: PMBoardLane, in lanes: [PMBoardLane]) -> some View {
    let least = max(theme.defaultDensity.controlHeight.lg, theme.defaultDensity.hitTarget)
    let total = lane.items.reduce(0) { $0 + (heights[$1.id] ?? least) }
    let accepts = Self.accepts(lane.column, disabled: disabled)
    let moves: ((IndexSet, Int) -> Void)? =
      accepts ? { from, to in reorder(lane, from: from, to: to) } : nil
    return List {
      let cards = ForEach(Array(lane.items.enumerated()), id: \.element.id) { index, item in
        card(item, at: index, in: lane, lanes: lanes, listed: true)
          .pmReportsRowHeight { heights[item.id] = $0 }
      }
      .onMove(perform: moves)
      if accepts {
        cards.onInsert(of: [.pmBoardCard]) { index, providers in
          receive(providers, into: lane.column.id, at: .index(index))
        }
      } else {
        cards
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

  // MARK: A card

  private func card(
    _ item: PMBoardItem, at index: Int, in lane: PMBoardLane, lanes: [PMBoardLane], listed: Bool
  ) -> some View {
    let movable = Self.movable(item, in: lane.column, disabled: disabled)
    var identity = ["part": "card", "id": item.id, "column": lane.column.id]
    if !movable { identity["disabled"] = "true" }
    if item.href != nil || item.onSelect != nil { identity["interactive"] = "true" }
    let options =
      movable
      ? Self.options(
        for: item, at: index, in: lane, lanes: lanes, disabled: disabled, messages: props.messages)
      : []
    return PMBoardCard(
      item: item, board: token, onNavigate: props.onNavigate, identity: identity, listed: listed,
      last: index == lane.items.count - 1, movable: movable,
      options: options.map { option in
        PMBoardCardMove(label: option.label, icon: option.icon) {
          act(item.id, to: option.column, at: option.index)
        }
      })
  }

  // MARK: The moves

  /// A move by the card's context menu or a VoiceOver action, on the reflow spring.
  private func act(_ id: String, to column: String, at index: Int) {
    withAnimation(reduceMotion ? nil : theme.defaultMotion.spring.base.animation) {
      _ = place(id, into: column, at: .index(index), within: false)
    }
  }

  /// A drag on the system's reorder control, within the column: SwiftUI's
  /// offsets, the destination counted before the card leaves its place.
  private func reorder(_ lane: PMBoardLane, from: IndexSet, to offset: Int) {
    guard let start = from.first, lane.items.indices.contains(start) else { return }
    let id = lane.items[start].id
    _ = place(id, into: lane.column.id, at: .index(offset), within: true)
  }

  /// A drop from the system's drag on a column's list: the card's id, read
  /// from its item provider, when this board lifted it. The drop ends the
  /// receiving outline, taken or refused. The lane's own drop is not told
  /// when a drag ends over its list, and without this a card the board
  /// refuses leaves the outline drawn.
  private func receive(_ providers: [NSItemProvider], into column: String, at place: PMBoardPlaceAt) {
    receiving = nil
    guard let provider = providers.first else { return }
    let token = self.token
    _ = provider.loadTransferable(type: PMBoardCardDrag.self) { result in
      guard case .success(let drag) = result, let id = Self.taken(drag, by: token) else { return }
      Task { @MainActor in
        _ = self.place(id, into: column, at: place, within: true)
      }
    }
  }

  /// The id of the card `drag` carries when the board marked `token` lifted
  /// it; `nil` for another board's card, which may share the id of one of
  /// this board's cards.
  nonisolated static func taken(_ drag: PMBoardCardDrag, by token: UUID) -> String? {
    drag.board == token ? drag.id : nil
  }

  /// Moves a card to `column`, reports it once and announces it. `within`
  /// says the index counts the card's own place in its column, as a list's
  /// drop does. Nothing happens to a card or a column that refuses the move,
  /// or to a card dropped where it was.
  @discardableResult
  private func place(
    _ id: String, into column: String, at place: PMBoardPlaceAt, within: Bool = true
  ) -> Bool {
    let lanes = Self.placement(props.columns, props.value ?? own)
    guard
      let source = lanes.first(where: { $0.items.contains { $0.id == id } }),
      let item = source.items.first(where: { $0.id == id }),
      let target = lanes.first(where: { $0.column.id == column }),
      Self.movable(item, in: source.column, disabled: disabled),
      Self.accepts(target.column, disabled: disabled)
    else { return false }
    let index: Int
    switch place {
    case .end: index = target.items.count
    case .index(let at): index = at
    }
    guard let (value, move) = Self.moving(id, to: column, at: index, counted: within, in: lanes)
    else { return false }
    own = value
    props.onChange?(value, move)
    let count = Double(value[column]?.count ?? 0)
    let sentence = said(
      item.title, column: target.column.title, position: move.to.index + 1, count: count)
    AccessibilityNotification.Announcement(sentence).post()
    return true
  }

  /// What VoiceOver says after a move: `messages.moved`, else the string
  /// catalog's sentence, with the card's title, its column's title, its
  /// position from 1 and the column's count.
  func said(_ title: String, column: String, position: Double, count: Double) -> String {
    props.messages?.moved(title, column, position, count)
      ?? PMStrings.boardMoved(title: title, column: column, position: position, count: count)
  }

  // MARK: The model

  /// The columns with their cards where `value` puts them (the engine's
  /// `boardPlacement`): each column's ids in order, an id no card has, one
  /// already placed or a column id no column has passed over; a card `value`
  /// does not place stays in the column whose `items` hold it, after the
  /// placed ones. The columns are taken in the board's order, so an id two
  /// columns name is in the first.
  static func placement(_ columns: [PMBoardColumn], _ value: [String: [String]]?) -> [PMBoardLane] {
    var byId: [String: PMBoardItem] = [:]
    for column in columns {
      for item in column.items where byId[item.id] == nil { byId[item.id] = item }
    }
    var placed: Set<String> = []
    var lanes = columns.map { column in
      var items: [PMBoardItem] = []
      for id in value?[column.id] ?? [] {
        guard let item = byId[id], !placed.contains(id) else { continue }
        placed.insert(id)
        items.append(item)
      }
      return PMBoardLane(column: column, items: items)
    }
    for index in lanes.indices {
      for item in lanes[index].column.items where !placed.contains(item.id) {
        placed.insert(item.id)
        lanes[index].items.append(item)
      }
    }
    return lanes
  }

  /// Every column's card ids, in order.
  static func value(_ lanes: [PMBoardLane]) -> [String: [String]] {
    Dictionary(lanes.map { ($0.column.id, $0.items.map(\.id)) }, uniquingKeysWith: { first, _ in first })
  }

  /// The value after `id` moves to `column` at `index`, and the move, or
  /// `nil` when it is where it was. `counted` says the index counts the card's
  /// own place in its column, as SwiftUI's offsets and a list's drop do;
  /// otherwise it is the card's index after the move.
  static func moving(
    _ id: String, to column: String, at index: Int, counted: Bool, in lanes: [PMBoardLane]
  ) -> ([String: [String]], PMBoardMove)? {
    guard
      let source = lanes.first(where: { $0.items.contains { $0.id == id } }),
      let from = source.items.firstIndex(where: { $0.id == id }),
      lanes.contains(where: { $0.column.id == column })
    else { return nil }
    var value = Self.value(lanes)
    value[source.column.id]?.remove(at: from)
    var at = index
    if counted && source.column.id == column && at > from { at -= 1 }
    at = max(0, min(at, value[column]?.count ?? 0))
    if source.column.id == column && at == from { return nil }
    value[column, default: []].insert(id, at: at)
    let move = PMBoardMove(
      id: id, from: PMBoardPlace(column: source.column.id, index: Double(from)),
      to: PMBoardPlace(column: column, index: Double(at)))
    return (value, move)
  }

  /// Whether no card of the board moves.
  private var disabled: Bool {
    props.disabled == true
  }

  /// Whether a card moves: neither it, its column nor the board is disabled.
  static func movable(_ item: PMBoardItem, in column: PMBoardColumn, disabled: Bool) -> Bool {
    !disabled && column.disabled != true && item.disabled != true
  }

  /// Whether a column takes cards: neither it nor the board is disabled.
  static func accepts(_ column: PMBoardColumn, disabled: Bool) -> Bool {
    !disabled && column.disabled != true
  }

  /// The moves a card offers, in order: Move up and Move down within its
  /// column, where it is not at that end, then Move to each other column that
  /// takes cards, in the board's order, where it keeps its place or goes to
  /// the end of a column with fewer cards.
  static func options(
    for item: PMBoardItem, at index: Int, in lane: PMBoardLane, lanes: [PMBoardLane],
    disabled: Bool, messages: PMBoardMessages?
  ) -> [PMBoardOption] {
    var found: [PMBoardOption] = []
    if index > 0 {
      found.append(
        PMBoardOption(
          label: messages?.moveUp ?? PMStrings.boardMoveUp, icon: .up, column: lane.column.id,
          index: index - 1))
    }
    if index < lane.items.count - 1 {
      found.append(
        PMBoardOption(
          label: messages?.moveDown ?? PMStrings.boardMoveDown, icon: .down,
          column: lane.column.id, index: index + 1))
    }
    for other in lanes
    where other.column.id != lane.column.id && accepts(other.column, disabled: disabled) {
      found.append(
        PMBoardOption(
          label: messages?.moveTo(other.column.title)
            ?? PMStrings.boardMoveTo(column: other.column.title), icon: nil,
          column: other.column.id, index: min(index, other.items.count)))
    }
    return found
  }

  private func attributes(_ lanes: [PMBoardLane], layout: PMBoardLayout) -> [String: String] {
    var attributes = [
      "orientation": (props.orientation ?? .horizontal).rawValue,
      "layout": layout.rawValue,
      "order": lanes.map { "\($0.column.id):\($0.items.map(\.id).joined(separator: ","))" }
        .joined(separator: ";"),
    ]
    if disabled { attributes["disabled"] = "true" }
    return attributes
  }
}

/// A column with its cards where the value puts them.
struct PMBoardLane {
  let column: PMBoardColumn
  var items: [PMBoardItem]
}

/// A move a card offers: its words, its icon, and where it takes the card.
struct PMBoardOption {
  let label: String
  let icon: PMIconRole?
  let column: String
  /// The card's index in `column` after the move.
  let index: Int
}

/// Where a drop puts a card: at an index of the column, or at its end.
enum PMBoardPlaceAt {
  case index(Int)
  case end
}

/// How the board draws its columns.
enum PMBoardLayout: String {
  /// One above another, each as wide as the board.
  case stacked
  /// Side by side, scrolling sideways when they do not fit.
  case sideBySide = "side-by-side"
}

private struct PMBoardLayoutKey: EnvironmentKey {
  static let defaultValue: PMBoardLayout? = nil
}

extension EnvironmentValues {
  /// A layout the tests set, in place of the width class and the board's width.
  var pmBoardLayout: PMBoardLayout? {
    get { self[PMBoardLayoutKey.self] }
    set { self[PMBoardLayoutKey.self] = newValue }
  }
}

// MARK: - The drag

extension UTType {
  /// A Board card in the system's drag. It is the dynamic type of a MIME type
  /// no app declares, so no app declares it in its Info.plist, as a type a
  /// Swift package exports would have to be. It conforms to `.data` alone, so
  /// no text field takes a card as text, and no drop of another kind, such as
  /// a photo, opens room in a column.
  static let pmBoardCard =
    UTType(mimeType: "application/x-polymorph-board-card", conformingTo: .data) ?? .data
}

/// What a dragged card carries: the mark of the board that lifted it and the
/// card's id. Only the app's own process reads it, so no other app takes a
/// card, and a board takes only its own cards (`PMBoard.taken`).
struct PMBoardCardDrag: Codable, Transferable, Sendable {
  let board: UUID
  let id: String

  static var transferRepresentation: some TransferRepresentation {
    CodableRepresentation(contentType: .pmBoardCard).visibility(.ownProcess)
  }
}

/// The board in the box it is given: as tall as its lanes where the box lets
/// it be, as in a page's scroll view, and scrolling up and down inside the box
/// where the box is shorter, as the platform's list does. Without it a box
/// shorter than the lanes draws them over its top and bottom edges, where the
/// first column's header cannot be reached. With scrolling off
/// (`pmPageScrolls`) the board is as tall as its lanes.
private struct PMBoardFitsItsBox: ViewModifier {
  let scrolls: Bool

  func body(content: Content) -> some View {
    if scrolls {
      PMBoardBox {
        ScrollView(.vertical) { content }
          .scrollBounceBehavior(.basedOnSize, axes: .vertical)
      }
    } else {
      content
    }
  }
}

/// Its scroll view as tall as the scroll view's content, or as the height
/// offered where that is less.
private struct PMBoardBox: Layout {
  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    guard let scroll = subviews.first else { return .zero }
    let width = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let ideal = scroll.sizeThatFits(ProposedViewSize(width: width, height: nil))
    let offered = proposal.height.flatMap { $0.isFinite ? $0 : nil }
    return CGSize(width: width ?? ideal.width, height: offered.map { min($0, ideal.height) } ?? ideal.height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    subviews.first?.place(
      at: bounds.origin, anchor: .topLeading,
      proposal: ProposedViewSize(width: bounds.width, height: bounds.height))
  }
}

/// A lane's own drop, outside its list: the header, the room around the list
/// and the empty line put a card at the column's end. A column that takes no
/// card has none.
private struct PMBoardLaneDrop: ViewModifier {
  let accepts: Bool
  let column: String
  @Binding var receiving: String?
  let drop: ([PMBoardCardDrag]) -> Bool

  func body(content: Content) -> some View {
    if accepts {
      content.dropDestination(for: PMBoardCardDrag.self) { drags, _ in
        receiving = nil
        return drop(drags)
      } isTargeted: { over in
        if over {
          receiving = column
        } else if receiving == column {
          receiving = nil
        }
      }
    } else {
      content
    }
  }
}

// MARK: - The card

/// A move a card offers, ready to run.
struct PMBoardCardMove {
  let label: String
  let icon: PMIconRole?
  let run: @MainActor () -> Void
}

/// One card: its surface, its text, its trailing part, and its moves as its
/// context menu and its VoiceOver actions.
private struct PMBoardCard: View {
  @Environment(\.pmTheme) private var theme
  @Environment(\.openURL) private var openURL
  @State private var pressed = false
  let item: PMBoardItem
  /// The mark of the board the card is on, which its drag carries.
  let board: UUID
  let onNavigate: (@MainActor (String) -> Void)?
  /// The card's identity, on its element alone: on the whole card it would
  /// name the trailing control's element too.
  let identity: [String: String]
  /// Drawn as a row of the platform's list, whose background is the surface.
  let listed: Bool
  let last: Bool
  let movable: Bool
  let options: [PMBoardCardMove]

  /// Where the card goes, when its `href` is a URL a link can open.
  private var destination: URL? {
    item.href.flatMap { URL(string: $0) }
  }

  private var opens: Bool {
    destination != nil || item.onSelect != nil
  }

  /// The card's press, for a card that opens.
  private var action: (@MainActor () -> Void)? {
    guard opens else { return nil }
    return { press() }
  }

  var body: some View {
    let density = theme.defaultDensity
    let gap: CGFloat = last ? 0 : density.space.s3
    let least: CGFloat =
      opens ? max(density.controlHeight.lg, density.hitTarget) : density.controlHeight.lg
    let dragged: String? = movable && listed ? item.id : nil
    // As tall as its text at the card's width, so a long title grows the card.
    // The frame is fixed too: a frame offered less height than its content
    // takes the height offered, and the card after it would be drawn over it.
    return arranged
      .frame(maxWidth: .infinity, minHeight: least, alignment: .leading)
      .fixedSize(horizontal: false, vertical: true)
      .background(listed ? nil : surface)
      .padding(.bottom, gap)
      .modifier(PMBoardCardPress(press: action))
      .modifier(PMBoardCardDragging(board: board, id: dragged))
      .modifier(PMBoardCardMenu(options: options))
      .listRowInsets(EdgeInsets())
      .listRowSeparator(.hidden)
      .listRowBackground(listed ? surface.padding(.bottom, gap) : nil)
      .moveDisabled(!movable)
  }

  /// The card's surface: `bg.surface` inside a hairline, `border.default`
  /// while the card is pressed.
  private var surface: some View {
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    let motion = theme.defaultMotion
    let border = pressed ? theme.colors.borderDefault : theme.colors.borderSubtle
    return shape.fill(theme.colors.bgSurface.color)
      .overlay { shape.strokeBorder(border.color, lineWidth: 1) }
      .animation(motion.easing.standard.animation(duration: motion.duration.control), value: pressed)
  }

  /// The text and the trailing part: beside each other where the text keeps
  /// its measure, else the trailing part on a line of its own at the card's end.
  private var arranged: some View {
    let space = theme.defaultDensity.space
    let measure = space.s10 * PMRecipe.listItemTextMeasure
    return ViewThatFits(in: .horizontal) {
      HStack(spacing: 0) {
        target(trailing: item.trailing == nil ? space.s4 : space.s3)
          .frame(minWidth: 0, idealWidth: measure, maxWidth: .infinity)
        if let trailing = item.trailing {
          end(trailing)
            .padding(.trailing, space.s4)
            .frame(maxHeight: .infinity)
        }
      }
      VStack(alignment: .trailing, spacing: 0) {
        target(trailing: space.s4)
        if let trailing = item.trailing {
          end(trailing)
            .padding(.horizontal, space.s4)
            .padding(.bottom, space.s3)
        }
      }
    }
  }

  /// The element that takes the card's press: a link for an `href`, a button
  /// for `onSelect` alone, or the text when the card only reads. It carries
  /// the card's moves as its VoiceOver actions.
  @ViewBuilder
  private func target(trailing: CGFloat) -> some View {
    let content = self.content(trailing: trailing)
    Group {
      if let href = item.href, let url = destination {
        Link(destination: url) { content }
          .buttonStyle(PMBoardCardPressStyle(pressed: $pressed))
          .modifier(PMSelectsFirst(onSelect: item.onSelect))
          .pmRoutes(href, to: onNavigate)
      } else if let onSelect = item.onSelect {
        Button(action: onSelect) { content }
          .buttonStyle(PMBoardCardPressStyle(pressed: $pressed))
      } else {
        content
          .accessibilityElement(children: .combine)
      }
    }
    .pmAccessibilityActions(options.map { PMAccessibilityAction(name: $0.label, run: $0.run) })
    .pmMember("Board", identity)
  }

  /// The leading mark, the text column and the meta, inside the card's
  /// padding up to the trailing part.
  private func content(trailing: CGFloat) -> some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    return PMListItemRow(gap: space.s3, measure: space.s10 * PMRecipe.listItemTextMeasure) {
      if let leading = item.leading {
        leading.fixedSize()
          .environment(\.pmIconBesideText, true)
          .layoutValue(key: PMListItemPart.self, value: .leading)
      }
      VStack(alignment: .leading, spacing: space.s1) {
        Text(item.title)
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(colors.textPrimary.color)
        if let description = item.description {
          Text(description)
            .pmTextStyle(theme.text.xs)
            .foregroundStyle(colors.textSecondary.color)
            .lineLimit(PMRecipe.boardDescriptionLines)
        }
      }
      .multilineTextAlignment(.leading)
      .fixedSize(horizontal: false, vertical: true)
      if let meta = item.meta {
        Text(meta)
          .pmTextStyle(theme.text.xs)
          .foregroundStyle(colors.textSecondary.color)
          .lineLimit(1)
          .layoutValue(key: PMListItemPart.self, value: .meta)
      }
    }
    .padding(.vertical, space.s3)
    .padding(.leading, space.s4)
    .padding(.trailing, trailing)
    .frame(maxWidth: .infinity, alignment: .leading)
    .contentShape(.rect)
  }

  /// The trailing part: one governed member, its own element and its own press.
  private func end(_ trailing: PMContent) -> some View {
    trailing
      .fixedSize()
      .environment(\.pmIconBesideText, true)
  }

  /// What the card's press runs: `onSelect`, then the route or `openURL` for
  /// an `href` that is a URL, as the link runs them; `onSelect` alone for a
  /// button.
  private func press() {
    item.onSelect?()
    guard let href = item.href, let url = destination else { return }
    if let onNavigate { onNavigate(href) } else { openURL(url) }
  }
}

/// The card's share of its own press: a tap that neither the title's link
/// or button nor a control in the trailing part takes runs `press`, so a
/// press on the card's padding or on a trailing mark opens it.
private struct PMBoardCardPress: ViewModifier {
  let press: (@MainActor () -> Void)?

  func body(content: Content) -> some View {
    if let press {
      content
        .contentShape(.rect)
        .onTapGesture { press() }
    } else {
      content
    }
  }
}

/// A movable card in the system's drag, carrying its board's mark and its id.
private struct PMBoardCardDragging: ViewModifier {
  let board: UUID
  let id: String?

  func body(content: Content) -> some View {
    if let id {
      content.draggable(PMBoardCardDrag(board: board, id: id))
    } else {
      content
    }
  }
}

/// A movable card's context menu: its moves, Move up and Move down first.
private struct PMBoardCardMenu: ViewModifier {
  @Environment(\.pmBrandIcons) private var brandIcons
  let options: [PMBoardCardMove]

  func body(content: Content) -> some View {
    if options.isEmpty {
      content
    } else {
      content.contextMenu {
        ForEach(Array(options.enumerated()), id: \.offset) { _, option in
          Button {
            option.run()
          } label: {
            if let icon = option.icon {
              Label {
                Text(option.label)
              } icon: {
                Image.pmIcon(icon, brandIcons)
              }
            } else {
              Text(option.label)
            }
          }
        }
      }
    }
  }
}

/// A card's press, reported to the card, which draws its border in
/// `border.default`.
private struct PMBoardCardPressStyle: ButtonStyle {
  @Binding var pressed: Bool

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .onChange(of: configuration.isPressed) { _, now in pressed = now }
  }
}

// MARK: - States

/// Board's states, from the spec's States table.
public struct BoardStates: PMStates {
  public let member = "Board"

  public init() {}

  private static let sprint = [
    PMBoardColumn(
      id: "backlog", title: "Backlog",
      items: [
        PMBoardItem(id: "search", title: "Search the archive"),
        PMBoardItem(id: "export", title: "Export to a spreadsheet"),
      ]),
    PMBoardColumn(
      id: "todo", title: "To do",
      items: [
        PMBoardItem(id: "login", title: "Fix the sign-in loop"),
        PMBoardItem(id: "copy", title: "Review the onboarding copy"),
        PMBoardItem(id: "invoice", title: "Send invoices in the customer’s currency"),
      ]),
    PMBoardColumn(
      id: "doing", title: "In progress",
      items: [PMBoardItem(id: "billing", title: "Move the billing export")]),
    PMBoardColumn(
      id: "done", title: "Done",
      items: [
        PMBoardItem(id: "dark", title: "Dark mode for the reports"),
        PMBoardItem(id: "audit", title: "Audit the admin roles"),
      ]),
  ]

  private static let sprintOrder =
    "backlog:search,export;todo:login,copy,invoice;doing:billing;done:dark,audit"

  private static let people = ["Ada Okafor", "Bao Tran", "Carmen Ruiz"]

  private static func avatar(_ index: Int) -> PMContent {
    AnyView(PMAvatar(props: PMAvatarProps(name: people[index], size: .sm)))
  }

  private static func badge(_ tone: PMBadgeTone, _ text: String) -> PMContent {
    AnyView(PMBadge(props: PMBadgeProps(tone: tone, children: text)))
  }

  private static let rich = [
    PMBoardColumn(
      id: "todo", title: "To do",
      items: [
        PMBoardItem(
          id: "login", title: "Fix the sign-in loop",
          description: "People who sign in with a company account land on the sign-in page again.",
          meta: "Mar 14", leading: avatar(0), trailing: badge(.danger, "Urgent")),
        PMBoardItem(
          id: "copy", title: "Review the onboarding copy", meta: "Mar 20", leading: avatar(1)),
      ]),
    PMBoardColumn(
      id: "doing", title: "In progress",
      items: [
        PMBoardItem(
          id: "billing", title: "Move the billing export",
          description:
            "The export runs at night and times out for the largest accounts, so it moves to the queue that already runs the invoices.",
          meta: "Mar 9", leading: avatar(2), trailing: badge(.warning, "Blocked"))
      ]),
    PMBoardColumn(
      id: "done", title: "Done",
      items: [
        PMBoardItem(
          id: "dark", title: "Dark mode for the reports", meta: "Mar 2",
          trailing: badge(.success, "Shipped"))
      ]),
  ]

  /// A card's commands, behind its overflow Button.
  private static func commands(_ key: String) -> PMContent {
    AnyView(
      PMMenu(
        props: PMMenuProps(
          trigger: AnyView(
            PMButton(
              props: PMButtonProps(
                label: "Actions for \(key)", appearance: .ghostNeutral, size: .sm, icon: .overflow,
                iconOnly: true))),
          items: [
            .item(PMMenuItemEntry(label: "Assign to me", icon: .user, onSelect: {})),
            .item(PMMenuItemEntry(label: "Archive", icon: .archive, onSelect: {})),
          ],
          align: .end)))
  }

  /// A priority Badge and the commands, as an issue's card ends.
  private static func facts(_ tone: PMBadgeTone, _ priority: String, _ key: String) -> PMContent {
    AnyView(
      PMInline(
        props: PMInlineProps(
          gap: .s2, align: .center,
          children: AnyView(
            Group {
              PMBadge(props: PMBadgeProps(tone: tone, children: priority))
              commands(key)
            }))))
  }

  private static let issues = [
    PMBoardColumn(
      id: "todo", title: "To do",
      items: [
        PMBoardItem(
          id: "login", title: "Fix the sign-in loop for people with a company account",
          description: "APP-12", href: "#login", trailing: facts(.danger, "Urgent", "APP-12")),
        PMBoardItem(
          id: "copy", title: "Review the onboarding copy", description: "APP-15", href: "#copy",
          trailing: facts(.neutral, "Medium", "APP-15")),
      ]),
    PMBoardColumn(
      id: "doing", title: "In progress",
      items: [
        PMBoardItem(
          id: "billing", title: "Move the billing export", description: "APP-9",
          href: "#billing", leading: avatar(2), trailing: commands("APP-9"))
      ]),
    PMBoardColumn(
      id: "review", title: "In review",
      items: [PMBoardItem(id: "audit", title: "Audit the admin roles", onSelect: {})]),
  ]

  private static let trip = [
    PMBoardColumn(
      id: "planned", title: "Planned stops",
      items: [
        PMBoardItem(id: "lisbon", title: "Lisbon", meta: "3 nights"),
        PMBoardItem(id: "porto", title: "Porto", meta: "2 nights"),
      ]),
    PMBoardColumn(
      id: "ideas", title: "Ideas",
      items: [
        PMBoardItem(id: "sintra", title: "Sintra", meta: "Day trip"),
        PMBoardItem(id: "evora", title: "Évora", meta: "1 night"),
        PMBoardItem(id: "coast", title: "The Alentejo coast"),
      ]),
  ]

  private static let longTitle =
    "quarterly-revenue-report-2026-eu-west-1-production-finance-archive-part-0001-of-0042"

  public var entries: [PMStateEntry] {
    let sprint = Self.sprint
    let fixed = sprint.map { column in
      if column.id == "done" {
        return PMBoardColumn(id: column.id, title: column.title, items: column.items, disabled: true)
      }
      if column.id == "todo" {
        let items = column.items.enumerated().map { index, item in
          PMBoardItem(id: item.id, title: item.title, disabled: index == 0)
        }
        return PMBoardColumn(id: column.id, title: column.title, items: items)
      }
      return column
    }
    let actions = sprint.dropFirst().map { column in
      PMBoardColumn(
        id: column.id, title: column.title, items: column.items,
        trailing: AnyView(
          PMButton(
            props: PMButtonProps(
              label: "Add a card to \(column.title)", appearance: .ghostNeutral, size: .sm,
              icon: .add, iconOnly: true))))
    }
    return [
      PMStateEntry(
        "default — a kanban board of four columns",
        expect: ["label": "Sprint 14", "order": Self.sprintOrder]
      ) {
        PMBoard(props: PMBoardProps(label: "Sprint 14", columns: sprint))
      },
      PMStateEntry(
        "cards with more — a description, a meta, a leading Avatar and a trailing Badge",
        // The leading Avatar is part of its card's element; the Badge stays its own.
        expect: ["label": "Support rota", "contains": "Badge"]
      ) {
        PMBoard(props: PMBoardProps(label: "Support rota", columns: Self.rich))
      },
      PMStateEntry(
        "cards that open — each title opens the card, with its Badge and its Menu at the end",
        expect: [
          "label": "Issues by status",
          "contains": "Board[part=card id=login interactive=true],Badge,Menu",
        ]
      ) {
        // The router takes the links, so a press in a gallery stays on the page.
        PMBoard(
          props: PMBoardProps(label: "Issues by status", columns: Self.issues, onNavigate: { _ in }))
      },
      PMStateEntry(
        "an empty column — it shows where a card can land",
        expect: [
          "label": "Launch checklist", "order": "open:login,copy,invoice;review:;closed:dark,audit",
        ]
      ) {
        PMBoard(
          props: PMBoardProps(
            label: "Launch checklist",
            columns: [
              PMBoardColumn(id: "open", title: "Open", items: sprint[1].items),
              PMBoardColumn(id: "review", title: "In review", items: []),
              PMBoardColumn(id: "closed", title: "Closed", items: sprint[3].items),
            ]))
      },
      PMStateEntry(
        "a column with an action — an add Button at each header’s end",
        expect: ["label": "Team board", "contains": "Button"]
      ) {
        PMBoard(props: PMBoardProps(label: "Team board", columns: Array(actions)))
      },
      PMStateEntry(
        "vertical — two lists stacked, a list to another list",
        expect: ["label": "Trip plan", "orientation": "vertical", "layout": "stacked"]
      ) {
        PMBoard(props: PMBoardProps(label: "Trip plan", columns: Self.trip, orientation: .vertical))
      },
      PMStateEntry(
        "a fixed card and a closed column — one card cannot move and no card enters Done",
        expect: [
          "contains":
            "Board[part=card id=login disabled=true],Board[part=column id=done disabled=true]"
        ]
      ) {
        PMBoard(props: PMBoardProps(label: "Sprint 14, Done closed", columns: fixed))
      },
      PMStateEntry("disabled — no card moves", expect: ["disabled": "true"]) {
        PMBoard(props: PMBoardProps(label: "Sprint 14", columns: sprint, disabled: true))
      },
      PMStateEntry(
        "controlled — the application holds where each card is",
        expect: [
          "order": "backlog:search,export;todo:copy,login;doing:invoice,billing;done:dark,audit"
        ]
      ) {
        PMBoard(
          props: PMBoardProps(
            label: "Sprint 14", columns: sprint,
            value: ["todo": ["copy", "login"], "doing": ["invoice", "billing"]],
            onChange: { _, _ in }))
      },
      // A card is held only by the system's own drag, which no prop reaches;
      // its moves are every movable card's context menu and VoiceOver actions.
      PMStateEntry(
        "lifted — a card held, with its Move Buttons", expect: ["label": "Release board"]
      ) {
        PMBoard(props: PMBoardProps(label: "Release board", columns: sprint))
      },
      PMStateEntry(
        "a long title — it wraps, so the board does not widen the page", expect: ["label": "Exports"]
      ) {
        PMBoard(
          props: PMBoardProps(
            label: "Exports",
            columns: [
              PMBoardColumn(
                id: "queued", title: "Queued",
                items: [
                  PMBoardItem(id: "long", title: Self.longTitle, meta: "4.2 GB"),
                  PMBoardItem(id: "short", title: "Summary", meta: "12 KB"),
                ]),
              PMBoardColumn(id: "sent", title: "Sent", items: []),
            ]))
      },
      PMStateEntry(
        "empty — an EmptyState stands in its place", expect: ["hidden": "true", "renders": "nothing"]
      ) {
        PMBoard(props: PMBoardProps(label: "Sprint 14", columns: []))
      },
    ]
  }
}
