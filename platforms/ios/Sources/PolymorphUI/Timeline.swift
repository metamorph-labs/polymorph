// Timeline (`design/components/timeline.md`): a vertical list of dated past
// events, such as a ticket's history. Nothing in it is active or upcoming. It
// shows each event's `time` as the app formatted it and never sorts the events.
//
// Each event is a marker column `space.6` wide beside its copy, `space.3`
// apart. The mark is an icon in `PMMarkDisc` when the event has an `icon`,
// otherwise a `space.3` dot centred on the same axis; under it a
// `border.subtle` rule, `space.2` clear of the mark, runs to the next event's
// mark whatever the copy's height, and the last event has none. The copy is
// one column at every width: the title in `text.sm`, the time under it in
// `text.xs` muted, the detail in `text.sm` secondary, and `space.5` below it
// on every event but the last. A tone colours the mark and nothing else:
// neutral is the rest recipe, accent the accent family, and the four statuses
// their own (`{tone}.subtle`, `.border` and `.text` on an icon mark,
// `{tone}.solid` on a dot).
//
// An event with an `href` or `onSelect` opens its detail or is picked, as a
// List item is. One element takes its press, and it covers the event, the
// marker column included: with an `href`, a SwiftUI `Link`, opened through the
// environment's `openURL`, or handed to `onNavigate` in place of opening it
// (`link.md` §Routing), with `onSelect` run first, as the web runs it beside
// the click; with `onSelect` alone, a Button. VoiceOver reads the event as
// that one element, the link or the button, its title, time and detail in
// order. The current event, an interactive one with `current`, has the
// selected trait, which is what Button reports for the web's `aria-current`.
// An event with neither is one element of text, as before.
//
// A Timeline with an interactive event gives every event the same box, so the
// marks stay on one axis: `space.2` inside on every side, the events
// `space.1` apart, and no space under the copy. The rule runs on through the
// event's bottom inset and the gap, and from the next event's top edge down
// to its mark. An interactive event is at least the hit target tall, with
// corners of `radius.md`. A press or a pointer over it washes it in
// `bg.subtle`, over the control duration; the current event is filled with
// the selected surface, the fill the contrast law holds every text role on,
// and takes its hover step under a press or the pointer. An event that is only
// read is never filled. Nothing moves: the event does not scale on a press,
// and the rule and the marks stay where they are.
//
// The marker column is hidden from accessibility, because a coloured dot
// cannot be read out and the title says what happened. The list is named by
// `label`. An empty Timeline draws nothing: saying so is EmptyState's. No
// motion beyond an interactive event's fill: past events do not change.

import PolymorphTokens
import SwiftUI

public struct PMTimeline: PMTimelineRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMTimelineProps

  public init(props: PMTimelineProps) {
    self.props = props
  }

  public var body: some View {
    let events = Array(props.events.enumerated())
    // One interactive event gives every event the same box, so the marks stay on one axis.
    let boxed = props.events.contains(where: Self.opens)

    if !events.isEmpty {
      VStack(alignment: .leading, spacing: boxed ? theme.defaultDensity.space.s1 : 0) {
        ForEach(events, id: \.offset) { index, event in
          TimelineEventRow(
            event: event, onNavigate: props.onNavigate, boxed: boxed, first: index == 0,
            last: index == events.count - 1)
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.label))
      .pmMember("Timeline", ["events": String(events.count)])
    }
  }

  /// Whether an event takes a press: an `href` that is a URL a link can open,
  /// or `onSelect`.
  static func opens(_ event: PMTimelineEvent) -> Bool {
    event.href.flatMap { URL(string: $0) } != nil || event.onSelect != nil
  }
}

/// One event: the copy, with the marker column drawn beside it at the copy's
/// full height, so the rule reaches the next mark. An interactive event is a
/// link or a button around the whole event.
private struct TimelineEventRow: View {
  @Environment(\.pmTheme) private var theme
  @State private var pressed = false
  @State private var hovering = false
  let event: PMTimelineEvent
  let onNavigate: (@MainActor (String) -> Void)?
  let boxed: Bool
  let first: Bool
  let last: Bool

  private var interactive: Bool { PMTimeline.opens(event) }

  var body: some View {
    if let href = event.href, let url = URL(string: href) {
      Link(destination: url) { surface }
        .buttonStyle(TimelineEventPress(pressed: $pressed))
        .modifier(PMSelectsFirst(onSelect: event.onSelect))
        .pmRoutes(href, to: onNavigate)
        .accessibilityAddTraits(current ? .isSelected : [])
        .pmMember("Timeline", attributes)
    } else if let onSelect = event.onSelect {
      Button(action: onSelect) { surface }
        .buttonStyle(TimelineEventPress(pressed: $pressed))
        .accessibilityAddTraits(current ? .isSelected : [])
        .pmMember("Timeline", attributes)
    } else {
      surface
    }
  }

  private var current: Bool { (event.current ?? false) && interactive }

  private var attributes: [String: String] {
    var found = ["part": "event", "interactive": "true"]
    if current { found["current"] = "true" }
    return found
  }

  /// The event as it is drawn: an interactive one on its fill, at least the
  /// hit target tall; one that is only read as its box alone.
  @ViewBuilder private var surface: some View {
    if interactive {
      let colors = theme.colors
      let motion = theme.defaultMotion
      let active = pressed || hovering
      let fill =
        current
        ? (active ? colors.selectionSurfaceHover : colors.selectionSurface).color
        : (active ? colors.bgSubtle.color : .clear)
      box
        .background(fill, in: RoundedRectangle(cornerRadius: theme.radius.md))
        .contentShape(.rect)
        .animation(
          motion.easing.standard.animation(duration: motion.duration.control), value: active)
        .onHover { hovering = $0 }
    } else {
      box
    }
  }

  /// The copy beside the marker column, inside the inset an interactive
  /// Timeline gives every event. An interactive event's copy is tall enough
  /// for the event to be the hit target tall, so the marker column, which is
  /// the copy's height, still carries the rule to the event's edge.
  private var box: some View {
    let density = theme.defaultDensity
    let space = density.space
    let colors = theme.colors
    let inset = boxed ? space.s2 : 0
    let least = interactive ? max(space.s6, density.hitTarget - inset - inset) : space.s6

    return VStack(alignment: .leading, spacing: 0) {
      Text(event.title)
        .pmTextStyle(theme.text.sm)
        .foregroundStyle(colors.textPrimary.color)
      Text(event.time)
        .pmTextStyle(theme.text.xs)
        .foregroundStyle(colors.textMuted.color)
        .padding(.top, PMGeometry.subline)
      if let detail = event.detail {
        Text(detail)
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(colors.textSecondary.color)
          .padding(.top, space.s2)
      }
    }
    .multilineTextAlignment(.leading)
    .fixedSize(horizontal: false, vertical: true)
    .frame(maxWidth: .infinity, minHeight: least, alignment: .topLeading)
    .padding(.bottom, last || boxed ? 0 : space.s5)
    // An event that is only read is one element of text; an interactive one is
    // its link's or its button's label.
    .modifier(TimelineReadElement(read: !interactive))
    .padding(.leading, space.s6 + space.s3)
    .background(alignment: .topLeading) {
      TimelineMarker(
        event: event, last: last, above: boxed && !first ? inset : 0,
        below: boxed ? inset + space.s1 : 0)
    }
    .padding(inset)
  }
}

/// Combines an event that is only read into one element of text.
private struct TimelineReadElement: ViewModifier {
  let read: Bool

  func body(content: Content) -> some View {
    if read {
      content.accessibilityElement(children: .combine)
    } else {
      content
    }
  }
}

/// An event's press, reported to the event, which washes its whole box.
private struct TimelineEventPress: ButtonStyle {
  @Binding var pressed: Bool

  func makeBody(configuration: Configuration) -> some View {
    configuration.label
      .onChange(of: configuration.isPressed) { _, now in pressed = now }
  }
}

/// The marker column: the mark, then the rule down to the next event. In an
/// interactive Timeline the rule also runs `above` the mark, through the
/// event's top inset, and `below` the column, through its bottom inset and the
/// gap, so it reaches the next mark.
private struct TimelineMarker: View {
  @Environment(\.pmTheme) private var theme
  let event: PMTimelineEvent
  let last: Bool
  var above: CGFloat = 0
  var below: CGFloat = 0

  var body: some View {
    let space = theme.defaultDensity.space
    let recipe = TimelineRecipe(tone: event.tone ?? .neutral, colors: theme.colors)
    // The dot's inset from the icon mark's box, which centres both on one axis.
    let dotInset = (space.s6 - space.s3) / 2
    VStack(spacing: space.s2) {
      if let icon = event.icon {
        PMMarkDisc(fill: recipe.wash, border: recipe.border, foreground: recipe.glyph) {
          PMIconView(icon, size: .sm)
        }
      } else {
        // A dot is smaller than an icon mark, so it is moved down to the same centre.
        Circle()
          .fill(recipe.dot.color)
          .frame(width: space.s3, height: space.s3)
          .padding(.vertical, dotInset)
      }
      if !last {
        PMRule(theme.colors.borderSubtle, axis: .vertical)
          .padding(.bottom, -below)
      }
    }
    .frame(width: space.s6)
    .frame(maxHeight: .infinity, alignment: .top)
    .overlay(alignment: .top) {
      if above > 0 {
        PMRule(theme.colors.borderSubtle, axis: .vertical)
          .frame(height: above)
          .offset(y: -above)
      }
    }
    .accessibilityHidden(true)
  }
}

/// A tone's mark: an icon mark's wash, border and glyph, and a dot's fill.
private struct TimelineRecipe {
  let wash: PMDynamicColor
  let border: PMDynamicColor
  let glyph: PMDynamicColor
  let dot: PMDynamicColor

  init(tone: PMTimelineTone, colors c: PMColors) {
    switch tone {
    case .neutral:
      (wash, border, glyph, dot) = (c.neutralSubtle, c.borderDefault, c.textSecondary, c.borderStrong)
    case .accent:
      (wash, border, glyph, dot) = (c.accentSubtle, c.accentBg, c.accentText, c.accentBg)
    case .info:
      (wash, border, glyph, dot) = (c.infoSubtle, c.infoBorder, c.infoText, c.infoSolid)
    case .success:
      (wash, border, glyph, dot) = (c.successSubtle, c.successBorder, c.successText, c.successSolid)
    case .warning:
      (wash, border, glyph, dot) = (c.warningSubtle, c.warningBorder, c.warningText, c.warningSolid)
    case .danger:
      (wash, border, glyph, dot) = (c.dangerSubtle, c.dangerBorder, c.dangerText, c.dangerSolid)
    }
  }
}

/// Timeline's states, from the spec's States table. The empty Timeline draws
/// nothing, so it has no entry: the harness holds every entry to drawing.
public struct TimelineStates: PMStates {
  public let member = "Timeline"

  public init() {}

  private static let label = "Ticket history"

  private static let history = [
    PMTimelineEvent(title: "Ticket opened", time: "3 days ago", icon: .add, tone: .info),
    PMTimelineEvent(
      title: "Assigned to Ada Okonkwo", time: "2 days ago",
      detail: "Moved out of the Platform queue.", icon: .user),
    PMTimelineEvent(
      title: "Escalated to urgent", time: "4 hours ago",
      detail: "Second customer reported the same failure.", icon: .warning, tone: .danger),
    PMTimelineEvent(
      title: "Replied to the customer", time: "20 minutes ago", icon: .comment, tone: .accent),
  ]

  /// The same events with no icon, for the plain-dot column.
  private static var dots: [PMTimelineEvent] {
    history.map { PMTimelineEvent(title: $0.title, time: $0.time, detail: $0.detail) }
  }

  /// The history with three events that open their detail, and the
  /// assignment read between them.
  private static var linked: [PMTimelineEvent] {
    history.enumerated().map { at, event in
      var next = event
      if at != 1 { next.href = "#event-\(at + 1)" }
      return next
    }
  }

  /// Three events that open their detail, the first of them open.
  private static var opened: [PMTimelineEvent] {
    history.prefix(3).enumerated().map { at, event in
      var next = event
      next.href = "#event-\(at + 1)"
      next.current = at == 0
      return next
    }
  }

  /// Three events that are picked, the first of them current.
  private static var picked: [PMTimelineEvent] {
    history.prefix(3).enumerated().map { at, event in
      var next = event
      next.onSelect = {}
      next.current = at == 0
      return next
    }
  }

  /// One icon event and one dot event per tone.
  private static var tones: [PMTimelineEvent] {
    PMTimelineTone.allCases.flatMap { tone in
      [
        PMTimelineEvent(
          title: "A \(tone.rawValue) event", time: "just now", icon: .tag, tone: tone),
        PMTimelineEvent(title: "A \(tone.rawValue) dot", time: "just now", tone: tone),
      ]
    }
  }

  public var entries: [PMStateEntry] {
    [
      PMStateEntry(
        "a history — mixed marks and tones", expect: ["label": Self.label, "events": "4"]
      ) {
        PMTimeline(props: PMTimelineProps(events: Self.history, label: Self.label))
      },
      PMStateEntry("dots only — no role on any event", expect: ["events": "4"]) {
        PMTimeline(props: PMTimelineProps(events: Self.dots, label: Self.label))
      },
      PMStateEntry("every tone", expect: ["label": "Every tone", "events": "12"]) {
        PMTimeline(props: PMTimelineProps(events: Self.tones, label: "Every tone"))
      },
      PMStateEntry("detail — with and without", expect: ["events": "2"]) {
        PMTimeline(
          props: PMTimelineProps(events: Array(Self.history[1...2]), label: Self.label))
      },
      PMStateEntry("one event — nothing to join it to", expect: ["events": "1"]) {
        PMTimeline(
          props: PMTimelineProps(events: Array(Self.history.prefix(1)), label: Self.label))
      },
          PMStateEntry(
        "events that open their detail — a read event between them",
        expect: ["events": "4", "contains": "Timeline[part=event interactive=true]"]
      ) {
        PMTimeline(props: PMTimelineProps(events: Self.linked, label: Self.label))
      },
      PMStateEntry(
        "the event whose detail is open is current",
        expect: ["events": "3", "contains": "Timeline[part=event interactive=true current=true]"]
      ) {
        PMTimeline(props: PMTimelineProps(events: Self.opened, label: Self.label))
      },
      PMStateEntry(
        "events that are picked — the first is current",
        expect: ["events": "3", "contains": "Timeline[part=event interactive=true current=true]"]
      ) {
        PMTimeline(props: PMTimelineProps(events: Self.picked, label: Self.label))
      },
    ]
  }
}
