// Toast (`design/components/toast.md`), adapted on iOS: an in-app banner above
// the home indicator. iOS has no system toast, so the member is the viewport
// and its one card: placed over a screen (an overlay at its root), it sits at
// the bottom, full width inside the phone register's insets, above the safe
// area, and leaves the rest of the screen to the touches beneath it.
//
// The card is the recipe's: one neutral raised surface for every tone, the
// tone carried by the glyph (`success`, `error` for danger, `warning`,
// `info`; none for neutral), the title and description in `text.sm`, the host
// content under them, at most one action as a tertiary Button (ghost/accent,
// ghost/danger in a danger toast), and the close button (ghost/neutral/sm
// icon-only `close`, named "Dismiss").
//
// From the recipe's phone register up (`PMRecipe.toastBelow`, 30rem of the
// window's width) the card is the recipe's width (`PMRecipe.toastWidth`
// `space-10` steps) in the bottom trailing corner, `space-6` in, as on the
// web; below it the card spans the window inside `space-4`.
//
// Its tone sets how long it stays when the call sets neither `retained` nor
// `durationMs`, by the rule the web's store applies (`toast.md` §Lifetime):
// danger and warning are pinned until they are dismissed, and success, info and
// neutral leave after 5000 milliseconds. A toast with an action that sets
// neither is pinned whatever its tone, so a reader has the time to reach the
// action. A call that sets either takes what it sets, with 5000 for a duration
// it leaves out. `.infinity` pins it, and
// `dismissible: false` keeps it until its owner removes it: no timer, no close
// button, no swipe. A dismissible toast also leaves on a swipe towards the
// trailing edge and on the accessibility escape gesture. While VoiceOver runs
// it stays until it is dismissed: the web pauses its timer while the toast has
// focus, and a listener needs longer to reach a toast than a reader needs to
// see it. A new `id` or title is a new notification: the card shows again, in
// place, and its time restarts. It is announced when it appears, at high
// priority for danger and warning, the web's `role="alert"`, and politely
// otherwise. `onDismiss` is called once when the card leaves by its close
// button, a swipe, the escape gesture or its time, and not when its owner
// removes the member, as the web's store calls it.
//
// `retained` has no eviction to prevent here, because the viewport holds one
// card, which its owner replaces; a call that sets it chooses the lifetime, as
// on the web.
//
// A sheet covers the screen the toast is placed over. While a member's sheet
// is up (Drawer, Dialog, ConfirmDialog's typed confirmation, Lightbox), the
// topmost one draws the card at its own foot, in the same viewport, and the
// toast draws nothing in its place (`PMToastLayer`), as the web draws the
// viewport at the end of the topmost modal surface. The toast keeps its time,
// its announcement and its dismissal; when the sheet closes the card is drawn
// over the screen again.

import PolymorphTokens
import SwiftUI

public struct PMToast: PMToastRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @Environment(\.accessibilityVoiceOverEnabled) private var voiceOver
  @State private var dismissed = false
  @State private var dismissal = PMToastDismissal()
  @State private var layers = PMToastLayers.shared
  @State private var owner = UUID()
  private let props: PMToastProps

  public init(props: PMToastProps) {
    self.props = props
  }

  public var body: some View {
    let density = theme.defaultDensity
    let motion = theme.defaultMotion
    let _ = (dismissal.onDismiss = props.onDismiss)

    // While a member's sheet is up, the topmost one draws the card
    // (`PMToastLayer`); this one keeps its time, its announcement and whether
    // it was dismissed.
    let relayed = !layers.sheets.isEmpty
    PMToastViewport(
      phoneInset: density.space.s4, inset: density.space.s6,
      width: density.space.s10 * PMRecipe.toastWidth
    ) {
      if !dismissed && !relayed {
        PMToastCard(props: props, dismiss: dismiss)
          .transition(
            reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
    // In on the default spring, out on the surface's exit.
    .animation(
      dismissed
        ? motion.easing.exit.animation(duration: motion.duration.surfaceExit)
        : motion.spring.base.animation,
      value: dismissed
    )
    .onChange(of: identity) { dismissed = false }
    .onAppear(perform: announce)
    .onChange(of: identity, announce)
    .task(id: TimerKey(identity: identity, paused: voiceOver)) { await expire() }
    .onChange(of: relayKey, initial: true) { relay() }
    .onDisappear {
      if layers.relay?.owner == owner { layers.relay = nil }
    }
  }

  /// What the topmost sheet draws of this toast changes with.
  private var relayKey: [String] {
    [
      identity, props.description ?? "", props.action?.label ?? "", String(dismissible),
      String(dismissed),
    ]
  }

  /// Hands the card to the sheets, which draw it while one is up.
  private func relay() {
    layers.relay = PMToastRelay(
      owner: owner, props: props, dismissed: dismissed, dismiss: { dismiss() })
  }

  private var tone: PMToastTone { props.tone ?? .neutral }
  private var dismissible: Bool { props.dismissible ?? true }

  /// How long the card stays, in milliseconds: when the call sets neither
  /// `retained` nor `durationMs`, pinned for an action and otherwise its
  /// tone's lifetime; otherwise `durationMs`, or the default where only
  /// `retained` is set.
  private var duration: Double { Self.duration(props) }

  static func duration(_ props: PMToastProps) -> Double {
    let tone = props.tone ?? .neutral
    if props.retained == nil && props.durationMs == nil {
      if props.action != nil { return .infinity }
      return tone == .danger || tone == .warning ? .infinity : PMSpecDefault.toastDurationMs
    }
    return props.durationMs ?? PMSpecDefault.toastDurationMs
  }

  /// What makes this a new notification rather than the same one.
  private var identity: String { "\(props.id ?? "")\u{1F}\(props.title)\u{1F}\(tone.rawValue)" }

  private func dismiss() {
    guard !dismissed else { return }
    dismissed = true
    dismissal.onDismiss?()
  }

  /// Waits out the toast's time, unless it is pinned or VoiceOver runs.
  private func expire() async {
    guard dismissible, duration.isFinite, !voiceOver else { return }
    try? await Task.sleep(for: .milliseconds(Int(duration)))
    if !Task.isCancelled { dismiss() }
  }

  /// The title and description, spoken once: assertively for danger and
  /// warning, politely otherwise.
  private func announce() {
    var spoken = AttributedString(
      [props.title, props.description].compactMap { $0 }.joined(separator: ". "))
    spoken.accessibilitySpeechAnnouncementPriority =
      tone == .danger || tone == .warning ? .high : .default
    AccessibilityNotification.Announcement(spoken).post()
  }

  private struct TimerKey: Equatable {
    let identity: String
    let paused: Bool
  }
}

/// The toast's card (`toast.md`), drawn by the viewport of the toast it
/// belongs to, or by the topmost sheet a member presents (`PMToastLayer`).
/// `dismiss` is its toast's, which keeps the time and calls `onDismiss`.
struct PMToastCard: View {
  @Environment(\.pmTheme) private var theme
  @State private var drag: CGFloat = 0
  let props: PMToastProps
  let dismiss: @MainActor () -> Void

  private var tone: PMToastTone { props.tone ?? .neutral }
  private var dismissible: Bool { props.dismissible ?? true }

  var body: some View {
    card.offset(x: drag)
  }

  private var card: some View {
    let density = theme.defaultDensity
    let space = density.space
    let colors = theme.colors
    let shape = RoundedRectangle(cornerRadius: theme.radius.surface)
    let line = theme.text.sm.lineBox
    // The close button's drawn box sits `space-4` from the corner; its hit
    // area reaches past it.
    let closeInset = max(0, space.s4 - (density.hitTarget - density.controlHeight.sm) / 2)
    // The action's drawn box tops the row with the text; its hit area reaches past it.
    let actionOverlap = min(0, (density.controlHeight.sm - density.hitTarget) / 2)

    return HStack(alignment: .top, spacing: space.s3) {
      if let glyph = glyph {
        PMIconView(glyph.role, size: .md)
          .foregroundStyle(glyph.color.color)
          .frame(height: line)
      }
      VStack(alignment: .leading, spacing: space.s1) {
        Text(props.title)
          .foregroundStyle(colors.textPrimary.color)
        if let description = props.description {
          Text(description)
            .foregroundStyle(colors.textSecondary.color)
        }
        if let content = props.content {
          content
            .foregroundStyle(colors.textSecondary.color)
            .padding(.top, space.s1)
        }
      }
      .pmTextStyle(theme.text.sm)
      .fixedSize(horizontal: false, vertical: true)
      .frame(maxWidth: .infinity, alignment: .leading)
      if let action = props.action {
        PMButton(
          props: PMButtonProps(
            label: action.label, appearance: tone == .danger ? .ghostDanger : .ghostAccent,
            size: .sm, onClick: action.onClick)
        )
        .padding(.leading, space.s4)
        .padding(.vertical, actionOverlap)
      }
    }
    .padding(density.inset.pane)
    .padding(.trailing, dismissible ? space.s8 - density.inset.pane : 0)
    .background {
      shape.fill(colors.bgRaised.color).pmShadow(theme.shadows.transient)
    }
    .overlay { shape.strokeBorder(colors.borderDefault.color, lineWidth: 1) }
    .overlay(alignment: .topTrailing) {
      if dismissible {
        PMButton(
          props: PMButtonProps(
            label: PMStrings.dismiss, appearance: .ghostNeutral, size: .sm, icon: .close,
            iconOnly: true, onClick: dismiss)
        )
        .padding(closeInset)
      }
    }
    .gesture(swipe, including: dismissible ? .all : .subviews)
    .accessibilityElement(children: .contain)
    .modifier(PMEscape(enabled: dismissible, perform: dismiss))
    .pmMember("Toast", attributes)
  }

  private var glyph: (role: PMIconRole, color: PMDynamicColor)? {
    let colors = theme.colors
    switch tone {
    case .neutral: return nil
    case .success: return (.success, colors.successText)
    case .danger: return (.error, colors.dangerText)
    case .warning: return (.warning, colors.warningText)
    case .info: return (.info, colors.infoText)
    }
  }

  /// A swipe towards the trailing edge, past the hit target, dismisses; a
  /// shorter one springs back.
  private var swipe: some Gesture {
    DragGesture()
      .onChanged { drag = max(0, $0.translation.width) }
      .onEnded { value in
        if value.translation.width > theme.defaultDensity.hitTarget {
          dismiss()
        }
        withAnimation(theme.defaultMotion.spring.base.animation) { drag = 0 }
      }
  }

  private var attributes: [String: String] {
    var attributes = ["tone": tone.rawValue]
    if !dismissible { attributes["dismissible"] = "false" }
    if PMToast.duration(props) == .infinity || !dismissible { attributes["pinned"] = "true" }
    return attributes
  }

}

/// A toast's card as its toast hands it to the sheets (`PMToast.relay`).
struct PMToastRelay {
  let owner: UUID
  let props: PMToastProps
  let dismissed: Bool
  let dismiss: @MainActor () -> Void
}

/// The sheets members present (Drawer, Dialog, ConfirmDialog's typed
/// confirmation, Lightbox), in the order they appeared, and the toast's card.
/// A sheet covers the screen the toast is placed over, so while one is up the
/// topmost draws the card over itself, as the web draws the toast viewport at
/// the end of the topmost modal surface (`toast.md`), and the toast draws
/// nothing in its own place. One app shows one toast at a time.
@MainActor @Observable
final class PMToastLayers {
  static let shared = PMToastLayers()

  /// The sheets up, held weakly: a sheet whose view is gone without
  /// disappearing (its window closed under it) no longer counts.
  private var held: [PMToastLayerHold] = []
  var relay: PMToastRelay?

  var sheets: [ObjectIdentifier] {
    held.compactMap { $0.layer.map(ObjectIdentifier.init) }
  }

  func add(_ layer: PMToastLayerToken) {
    held.removeAll { $0.layer == nil || $0.layer === layer }
    held.append(PMToastLayerHold(layer: layer))
  }

  func remove(_ layer: PMToastLayerToken) {
    held.removeAll { $0.layer == nil || $0.layer === layer }
  }
}

/// A sheet's identity as a toast layer, alive as long as the sheet's view.
final class PMToastLayerToken {}

private struct PMToastLayerHold {
  weak var layer: PMToastLayerToken?
}

/// A member's sheet as a layer the toast is drawn in: while it is the
/// topmost, it draws the toast's card at its foot, in the toast's viewport.
struct PMToastLayer: ViewModifier {
  @Environment(\.pmTheme) private var theme
  @Environment(\.accessibilityReduceMotion) private var reduceMotion
  @State private var layers = PMToastLayers.shared
  @State private var token = PMToastLayerToken()

  func body(content: Content) -> some View {
    let density = theme.defaultDensity
    let relay = layers.sheets.last == ObjectIdentifier(token) ? layers.relay : nil
    content
      .overlay {
        PMToastViewport(
          phoneInset: density.space.s4, inset: density.space.s6,
          width: density.space.s10 * PMRecipe.toastWidth
        ) {
          if let relay, !relay.dismissed {
            PMToastCard(props: relay.props, dismiss: relay.dismiss)
              .id(relay.owner)
              .transition(
                reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
          }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
        .animation(theme.defaultMotion.spring.base.animation, value: relay?.dismissed)
      }
      .onAppear { layers.add(token) }
      .onDisappear { layers.remove(token) }
  }
}

extension View {
  /// Draws the toast over this sheet while it is the topmost one a member
  /// presents (`PMToastLayer`).
  func pmToastLayer() -> some View {
    modifier(PMToastLayer())
  }
}

/// The owner's latest `onDismiss`, which `dismiss` calls. The timer's task
/// keeps the view it started from, whose props the owner may have replaced
/// since, so the callback is read from this reference, which every render
/// writes and nothing draws, as Compose's `rememberUpdatedState` keeps it.
@MainActor
private final class PMToastDismissal {
  var onDismiss: (@MainActor () -> Void)?
}

/// The accessibility escape gesture dismisses a dismissible toast, as Escape does on the web.
private struct PMEscape: ViewModifier {
  let enabled: Bool
  let perform: () -> Void

  func body(content: Content) -> some View {
    if enabled {
      content.accessibilityAction(.escape, perform)
    } else {
      content
    }
  }
}

/// The viewport's two registers (`toast.md`): below `PMRecipe.toastBelow` of
/// its width the card spans it inside `phoneInset`; from it the card is
/// `width` wide in the bottom trailing corner, `inset` from both edges. Either
/// way the card's foot is `inset` above the bottom.
struct PMToastViewport: Layout {
  let phoneInset: CGFloat
  let inset: CGFloat
  let width: CGFloat

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let height = subviews.first.map {
      $0.sizeThatFits(ProposedViewSize(width: cardWidth(offered ?? width), height: nil)).height
    } ?? 0
    return CGSize(width: offered ?? width + inset * 2, height: height + inset)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let across = cardWidth(bounds.width)
    let x = bounds.width < PMRecipe.toastBelow ? bounds.minX + phoneInset : bounds.maxX - inset - across
    subviews.first?.place(
      at: CGPoint(x: x, y: bounds.maxY - inset), anchor: .bottomLeading,
      proposal: ProposedViewSize(width: across, height: nil))
  }

  private func cardWidth(_ available: CGFloat) -> CGFloat {
    available < PMRecipe.toastBelow
      ? max(0, available - phoneInset * 2) : min(width, max(0, available - inset * 2))
  }
}

/// Toast's states, from the spec's States table: every tone, title only, an
/// action, pinned, and one its owner must remove. Each is pinned, so the
/// harness sees it.
public struct ToastStates: PMStates {
  public let member = "Toast"

  public init() {}

  private static let pinned = Double.infinity

  public var entries: [PMStateEntry] {
    let tones = PMToastTone.allCases.map { tone in
      PMStateEntry("tone \(tone.rawValue)", expect: ["tone": tone.rawValue]) {
        PMToast(
          props: PMToastProps(
            title: tone.rawValue.capitalized,
            description: "The tone speaks through the glyph and nothing else.", tone: tone,
            durationMs: Self.pinned))
      }
    }
    return tones + [
      PMStateEntry("title only", expect: ["tone": "neutral"]) {
        PMToast(props: PMToastProps(title: "Ticket created", durationMs: Self.pinned))
      },
      PMStateEntry("with an action", expect: ["tone": "success"]) {
        PMToast(
          props: PMToastProps(
            title: "Ticket archived", tone: .success,
            action: PMToastAction(label: "Undo", onClick: {}), durationMs: Self.pinned))
      },
      PMStateEntry("danger, with an action", expect: ["tone": "danger"]) {
        PMToast(
          props: PMToastProps(
            title: "Could not delete", description: "The ticket is referenced by another.",
            tone: .danger, action: PMToastAction(label: "Retry", onClick: {}),
            durationMs: Self.pinned))
      },
      PMStateEntry("pinned — it waits to be dismissed", expect: ["pinned": "true"]) {
        PMToast(
          props: PMToastProps(
            title: "Still working", description: "This one has no timer.",
            durationMs: Self.pinned))
      },
      PMStateEntry(
        "owned — no close, no timer, no swipe", expect: ["dismissible": "false", "pinned": "true"]
      ) {
        PMToast(
          props: PMToastProps(
            title: "Could not sync", description: "Retry when the connection is back.",
            tone: .warning, action: PMToastAction(label: "Retry", onClick: {}), dismissible: false,
            retained: true))
      },
    ]
  }
}
