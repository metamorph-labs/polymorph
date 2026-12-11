// PricingTable (`design/components/pricing-table.md`): a product's plans side
// by side, each plan's name, price, who it is for, what it includes and lacks,
// and the one action that starts it. Native on iOS: plans a person buys outside
// the App Store, so each action opens a page or calls the app, as on the web;
// an in-app subscription is presented with StoreKit's own view
// (`design/platforms/ios.json`).
//
// Each plan is drawn on Card's surface: `bg.surface`, a `border.subtle`
// hairline, `radius.surface`, the resting shadow and the inset top, padded by
// the surface inset. The featured plan's edge is two `accent.bg` hairlines, the
// border and a ring inside it, so its box is the other plans' to the point.
// Inside a plan, in reading order: the head, the name in Heading's `lg` step
// at every level (a header at `headingLevel` for VoiceOver's headings rotor)
// with the Badge at the row's end, or under the name when the two do not fit
// (solid accent on the featured plan, soft neutral on any other); the
// description, `text.sm` secondary, `space.2` under the head; the price,
// `space.5` under, a figure (`PMFigure`) on one line that steps down from
// `text.3xl` to `text.lg` and is scaled below it, over the period, `text.sm`
// secondary, `space.1` apart; the lines, `space.5` under, `space.3` apart,
// each `text.sm` beside the `confirm` glyph in `accent.text`, or for a line the
// plan lacks the `remove` glyph and its words in `text.muted`, the glyph one
// line tall; and the action, `space.6` under, a large Button, or a Link drawn
// as a Button with `href`, filling the plan's width, solid accent on the
// featured plan and outline neutral on any other. A Link with `href` routes
// through `onNavigate` when the app passes it.
//
// The plans stand side by side where each has 15rem: two plans from 30rem of
// the width offered, three from 45rem, four from 60rem; three below 45rem are
// one column, and four are two by two from 30rem. A fifth plan starts a row of
// its own. The plans of a row share their rows: each part starts on one line
// with the same part of its neighbours, and a part a plan lacks leaves its
// row empty, so the prices and the actions line up across. The action sits at
// the foot of its row. A custom `Layout` reads the offered width, as Grid's
// does, `space.5` between the plans and between their rows.
//
// The current plan (`current`, at most one) says so in words: its Badge is
// `currentLabel`, "Current plan" by default, soft success, in place of the
// plan's own `badge`, the featured one included; its action is a disabled
// Button that says `currentLabel`, in the plan's look and at the action's
// size, whatever `action` holds, so the plan cannot be started again and the
// action rows still line up. A featured current plan keeps its edge. VoiceOver
// reads the Badge after the plan's name and the Button as dimmed. The root
// carries `current`, the current plan's id.
//
// The table is a group named by `label`. Each part is its own element, read
// plan by plan in the order given, whatever the columns. A line the plan lacks
// is one element that says `excludedLabel`, "Not included" by default, before
// its words; each line is static text. An empty `plans` renders nothing. The root carries `columns`, the
// number of plans up to four.

import PolymorphTokens
import SwiftUI

public struct PMPricingTable: PMPricingTableRendering {
  @Environment(\.pmTheme) private var theme
  private let props: PMPricingTableProps

  public init(props: PMPricingTableProps) {
    self.props = props
  }

  public var body: some View {
    let space = theme.defaultDensity.space
    let plans = props.plans
    if !plans.isEmpty {
      PMPricingLayout(
        count: plans.count, gap: space.s5, inset: theme.defaultDensity.inset.surface
      ) {
        ForEach(Array(plans.enumerated()), id: \.element.id) { index, plan in
          let order = { (part: Int) in Double((plans.count - index) * PMPricingPart.count - part) }
          surface(featured: plan.featured ?? false)
            .layoutValue(key: PMPricingPart.self, value: PMPricingPart(plan: index, row: nil))
            .accessibilityHidden(true)
          head(plan)
            .part(index, row: 0, order: order(0))
          if let description = plan.description {
            Text(description)
              .pmTextStyle(theme.text.sm)
              .foregroundStyle(theme.colors.textSecondary.color)
              .fixedSize(horizontal: false, vertical: true)
              .frame(maxWidth: .infinity, alignment: .leading)
              .padding(.top, space.s2)
              .part(index, row: 1, order: order(1))
          }
          price(plan)
            .part(index, row: 2, order: order(2))
          if let features = plan.features, !features.isEmpty {
            lines(features)
              .part(index, row: 3, order: order(3))
          }
          if plan.current == true {
            currentAction(featured: plan.featured ?? false)
              .padding(.top, space.s6)
              .part(index, row: 4, order: order(4))
          } else if let action = plan.action {
            self.action(action, featured: plan.featured ?? false)
              .padding(.top, space.s6)
              .part(index, row: 4, order: order(4))
          }
        }
      }
      .accessibilityElement(children: .contain)
      .accessibilityLabel(Text(props.label))
      .pmMember("PricingTable", attributes(plans))
    }
  }

  /// `columns`, the number of plans up to four, and `current`, the current plan's id.
  private func attributes(_ plans: [PMPricingPlan]) -> [String: String] {
    var attributes = ["columns": String(min(plans.count, PMPricingLayout.widest))]
    if let current = plans.first(where: { $0.current == true }) {
      attributes["current"] = current.id
    }
    return attributes
  }

  /// The words that mark the current plan: its Badge and its disabled action.
  private var currentLabel: String {
    props.currentLabel ?? PMStrings.currentPlan
  }

  /// Card's surface, with the featured plan's edge of two accent hairlines.
  private func surface(featured: Bool) -> some View {
    let colors = theme.colors
    let shape = RoundedRectangle(cornerRadius: theme.radius.surface)
    let edge = featured ? colors.accentBg : colors.borderSubtle
    return shape.fill(colors.bgSurface.color)
      .overlay { shape.strokeBorder(edge.color, lineWidth: PMGeometry.hairline) }
      .overlay {
        if featured {
          shape.inset(by: PMGeometry.hairline)
            .strokeBorder(edge.color, lineWidth: PMGeometry.hairline)
        }
      }
      .pmInsetShadow(theme.insetTop, in: shape)
      .pmShadow(theme.shadows.resting)
  }

  /// The name and the Badge on one row, or the Badge under the name when the
  /// two do not fit.
  private func head(_ plan: PMPricingPlan) -> some View {
    let space = theme.defaultDensity.space
    let name = Text(plan.name)
      .pmTextStyle(PMHeading.style(.level3, in: theme))
      .foregroundStyle(theme.colors.textPrimary.color)
      .multilineTextAlignment(.leading)
      .fixedSize(horizontal: false, vertical: true)
      .accessibilityAddTraits(.isHeader)
      .accessibilityHeading(heading)
    // The current plan's Badge says so, in place of the plan's own.
    let badge =
      plan.current == true
      ? PMBadge(props: PMBadgeProps(variant: .soft, tone: .success, children: currentLabel))
      : plan.badge.map { words in
        PMBadge(
          props: PMBadgeProps(
            variant: plan.featured == true ? .solid : .soft,
            tone: plan.featured == true ? .accent : .neutral, children: words))
      }
    return ViewThatFits(in: .horizontal) {
      HStack(alignment: .center, spacing: space.s3) {
        name
        Spacer(minLength: 0)
        badge
      }
      VStack(alignment: .leading, spacing: space.s2) {
        name
        badge
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    }
  }

  /// The price on one line, stepped down to fit, over its period.
  private func price(_ plan: PMPricingPlan) -> some View {
    let space = theme.defaultDensity.space
    return VStack(alignment: .leading, spacing: space.s1) {
      PMFigure(
        text: plan.price,
        ladder: [theme.text.text3xl, theme.text.text2xl, theme.text.xl, theme.text.lg],
        tabular: theme.numeric.tabular
      )
      .foregroundStyle(theme.colors.textPrimary.color)
      if let period = plan.period {
        Text(period)
          .pmTextStyle(theme.text.sm)
          .foregroundStyle(theme.colors.textSecondary.color)
          .fixedSize(horizontal: false, vertical: true)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
    .padding(.top, space.s5)
  }

  /// The plan's lines, each beside its glyph; a line the plan lacks says so first.
  private func lines(_ features: [PMPricingFeature]) -> some View {
    let space = theme.defaultDensity.space
    let colors = theme.colors
    let excluded = props.excludedLabel ?? PMStrings.notIncluded
    return VStack(alignment: .leading, spacing: space.s3) {
      ForEach(Array(features.enumerated()), id: \.offset) { _, feature in
        let included = feature.included ?? true
        HStack(alignment: .top, spacing: space.s2) {
          // One text line tall, so the glyph sits by the line's first line.
          PMIconView(included ? .confirm : .remove, size: .sm)
            .foregroundStyle((included ? colors.accentText : colors.textMuted).color)
            .frame(minHeight: theme.text.sm.lineBox)
          Text(feature.label)
            .pmTextStyle(theme.text.sm)
            .foregroundStyle((included ? colors.textPrimary : colors.textMuted).color)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        // One element read as text, as the plan's other words are. With no
        // trait it would be a node with no role, which Xcode's audit holds to
        // a control's hit region.
        .accessibilityElement(children: .ignore)
        .accessibilityAddTraits(.isStaticText)
        // The glyph is not the only signal: a lacking line says so before its words.
        .accessibilityLabel(
          included
            ? Text(feature.label) : Text(excluded) + Text(verbatim: ", ") + Text(feature.label))
      }
    }
    .padding(.top, space.s5)
  }

  /// The plan's action across its width: a Link drawn as a Button with `href`,
  /// a Button without.
  @ViewBuilder
  private func action(_ action: PMPricingAction, featured: Bool) -> some View {
    Group {
      if let href = action.href {
        PMLink(
          props: PMLinkProps(
            href: href, onNavigate: props.onNavigate, variant: .button,
            buttonVariant: featured ? .solid : .outline, tone: featured ? .accent : .neutral,
            size: .lg, children: action.label))
      } else {
        PMButton(
          props: PMButtonProps(
            label: action.label, appearance: featured ? .solidAccent : .outlineNeutral, size: .lg,
            onClick: action.onSelect))
      }
    }
    .environment(\.pmStretched, true)
    .frame(maxWidth: .infinity)
  }

  /// The current plan's action: a disabled Button that says `currentLabel`,
  /// in the plan's look, across its width.
  private func currentAction(featured: Bool) -> some View {
    PMButton(
      props: PMButtonProps(
        label: currentLabel, appearance: featured ? .solidAccent : .outlineNeutral, size: .lg,
        disabled: true)
    )
    .environment(\.pmStretched, true)
    .frame(maxWidth: .infinity)
  }

  /// The heading level VoiceOver reads for each plan's name.
  private var heading: AccessibilityHeadingLevel {
    switch props.headingLevel ?? .headingLevel2 {
    case .headingLevel2: .h2
    case .headingLevel3: .h3
    case .headingLevel4: .h4
    }
  }
}

/// Which plan a subview of the layout belongs to, and which of its five rows
/// it fills; the surface has none.
struct PMPricingPart: LayoutValueKey, Equatable {
  static let defaultValue = PMPricingPart(plan: 0, row: nil)
  /// The rows of a plan: the head, the description, the price, the lines and the action.
  static let count = 5

  let plan: Int
  let row: Int?
}

extension View {
  /// A part of a plan, in the plan's row, read in the table's order.
  fileprivate func part(_ plan: Int, row: Int, order: Double) -> some View {
    layoutValue(key: PMPricingPart.self, value: PMPricingPart(plan: plan, row: row))
      .accessibilitySortPriority(order)
  }
}

/// The plans in columns by the width offered, each plan's parts on the rows
/// it shares with the plans beside it, each plan's surface behind its parts.
struct PMPricingLayout: Layout {
  /// The most plans in a row.
  static let widest = 4

  let count: Int
  let gap: CGFloat
  let inset: CGFloat

  /// How many plans stand side by side at `width`: all of them up to four
  /// where each has 15rem, four as two by two from 30rem, else one.
  static func columns(count: Int, width: CGFloat) -> Int {
    switch min(count, widest) {
    case 4:
      if width >= PMRecipe.pricingTableFourFrom { return 4 }
      return width >= PMRecipe.pricingTablePairFrom ? 2 : 1
    case 3: return width >= PMRecipe.pricingTableThreeFrom ? 3 : 1
    case 2: return width >= PMRecipe.pricingTablePairFrom ? 2 : 1
    default: return 1
    }
  }

  /// Where everything goes at a width: the columns, a plan's width, and each
  /// row of plans' top and its five rows' heights.
  private struct Arrangement {
    var columns: Int
    var track: CGFloat
    var bands: [(top: CGFloat, rows: [CGFloat])]
    var height: CGFloat
  }

  private func arrange(_ width: CGFloat?, _ subviews: Subviews) -> Arrangement {
    let columns: Int
    let track: CGFloat
    if let width {
      columns = Self.columns(count: count, width: width)
      track = max(0, (width - gap * CGFloat(columns - 1)) / CGFloat(columns))
    } else {
      columns = min(count, Self.widest)
      let widest = subviews.filter { $0[PMPricingPart.self].row != nil }
        .map { $0.sizeThatFits(.unspecified).width }.max() ?? 0
      track = widest + inset * 2
    }
    let offer = ProposedViewSize(width: max(0, track - inset * 2), height: nil)
    var heights = [[CGFloat]](
      repeating: [CGFloat](repeating: 0, count: PMPricingPart.count), count: count)
    for subview in subviews {
      let part = subview[PMPricingPart.self]
      guard let row = part.row, part.plan < count else { continue }
      heights[part.plan][row] = subview.sizeThatFits(offer).height
    }
    var bands: [(top: CGFloat, rows: [CGFloat])] = []
    var top: CGFloat = 0
    for first in stride(from: 0, to: count, by: columns) {
      let plans = heights[first..<min(first + columns, count)]
      let rows = (0..<PMPricingPart.count).map { row in plans.map { $0[row] }.max() ?? 0 }
      if !bands.isEmpty { top += gap }
      bands.append((top, rows))
      top += rows.reduce(0, +) + inset * 2
    }
    return Arrangement(columns: columns, track: track, bands: bands, height: top)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    let offered = proposal.width.flatMap { $0.isFinite ? $0 : nil }
    let arrangement = arrange(offered, subviews)
    let columns = CGFloat(arrangement.columns)
    return CGSize(
      width: offered ?? arrangement.track * columns + gap * (columns - 1),
      height: arrangement.height)
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let arrangement = arrange(bounds.width, subviews)
    let width = max(0, arrangement.track - inset * 2)
    for subview in subviews {
      let part = subview[PMPricingPart.self]
      let band = arrangement.bands[part.plan / arrangement.columns]
      let column = part.plan % arrangement.columns
      let x = bounds.minX + CGFloat(column) * (arrangement.track + gap)
      let y = bounds.minY + band.top
      guard let row = part.row else {
        let height = band.rows.reduce(0, +) + inset * 2
        subview.place(
          at: CGPoint(x: x, y: y), anchor: .topLeading,
          proposal: ProposedViewSize(width: arrangement.track, height: height))
        continue
      }
      let offer = ProposedViewSize(width: width, height: nil)
      var top = y + inset + band.rows[..<row].reduce(0, +)
      // The action sits at the foot of its row.
      if row == PMPricingPart.count - 1 {
        top += band.rows[row] - subview.sizeThatFits(offer).height
      }
      subview.place(at: CGPoint(x: x + inset, y: top), anchor: .topLeading, proposal: offer)
    }
  }
}

/// PricingTable's states, from the spec's States table. The harness's canvas
/// is a phone's width, narrower than 30rem, so the renders draw one column;
/// the entries of two and four plans, and three side by side, are laid out at
/// the width that admits them (`pmFixtureWidth`), so the plans side by side
/// and their shared rows show.
public struct PricingTableStates: PMStates {
  public let member = "PricingTable"

  public init() {}

  private static func plans(href: Bool = false) -> [PMPricingPlan] {
    func action(_ label: String, _ path: String) -> PMPricingAction {
      href ? PMPricingAction(label: label, href: path) : PMPricingAction(label: label, onSelect: {})
    }
    return [
      PMPricingPlan(
        id: "starter", name: "Starter", price: "$0", period: "per month",
        description: "For trying the product on one project.",
        features: [
          PMPricingFeature(label: "One project"),
          PMPricingFeature(label: "Community support"),
          PMPricingFeature(label: "Single sign-on", included: false),
        ],
        action: action("Start free", "/signup?plan=starter")),
      PMPricingPlan(
        id: "team", name: "Team", price: "$29", period: "per seat per month, billed yearly",
        description: "For a team that ships every week and needs its work in one place.",
        features: [
          PMPricingFeature(label: "Unlimited projects"),
          PMPricingFeature(label: "Priority support"),
          PMPricingFeature(label: "Single sign-on", included: false),
        ],
        action: action("Start a trial", "/signup?plan=team"), featured: true,
        badge: "Most popular"),
      PMPricingPlan(
        id: "enterprise", name: "Enterprise", price: "Custom",
        description: "For an organisation with its own security review.",
        features: [
          PMPricingFeature(label: "Unlimited projects"),
          PMPricingFeature(label: "A named support engineer"),
          PMPricingFeature(label: "Single sign-on"),
        ],
        action: action("Contact sales", "/contact?topic=enterprise")),
      PMPricingPlan(
        id: "scale", name: "Scale", price: "$79", period: "per seat per month",
        description: "For several teams under one bill.",
        features: [
          PMPricingFeature(label: "Everything in Team"),
          PMPricingFeature(label: "Audit log"),
        ],
        action: action("Start a trial", "/signup?plan=scale"), badge: "New"),
    ]
  }

  /// The first three plans with the one `id` names current.
  private static func current(in plans: [PMPricingPlan], _ id: String) -> [PMPricingPlan] {
    plans.prefix(3).map { plan in
      var plan = plan
      plan.current = plan.id == id
      return plan
    }
  }

  public var entries: [PMStateEntry] {
    let plans = Self.plans()
    return [
      PMStateEntry(
        "three plans — the middle one featured", expect: ["label": "Plans", "columns": "3"]
      ) {
        PMPricingTable(props: PMPricingTableProps(plans: Array(plans.prefix(3)), label: "Plans"))
      },
      PMStateEntry("three plans side by side", expect: ["label": "Plans", "columns": "3"]) {
        PMPricingTable(props: PMPricingTableProps(plans: Array(plans.prefix(3)), label: "Plans"))
          .pmFixtureWidth(PMRecipe.pricingTableThreeFrom)
      },
      PMStateEntry("actions that open pages", expect: ["columns": "3", "contains": "Link"]) {
        PMPricingTable(
          props: PMPricingTableProps(plans: Array(Self.plans(href: true).prefix(3)), label: "Plans"))
      },
      PMStateEntry("two plans", expect: ["columns": "2"]) {
        PMPricingTable(props: PMPricingTableProps(plans: Array(plans.prefix(2)), label: "Plans"))
          .pmFixtureWidth(PMRecipe.pricingTablePairFrom)
      },
      PMStateEntry("four plans", expect: ["columns": "4"]) {
        PMPricingTable(props: PMPricingTableProps(plans: plans, label: "Plans"))
          .pmFixtureWidth(PMRecipe.pricingTableFourFrom)
      },
      PMStateEntry(
        "optional parts left out — no badge, description, period, features or action",
        expect: ["columns": "2"]
      ) {
        PMPricingTable(
          props: PMPricingTableProps(
            plans: [
              PMPricingPlan(id: "free", name: "Free", price: "$0"),
              PMPricingPlan(
                id: "pro", name: "Pro", price: "$12", period: "per month",
                features: [PMPricingFeature(label: "Unlimited projects")],
                action: PMPricingAction(label: "Upgrade", onSelect: {})),
            ], label: "Plans")
        )
        .pmFixtureWidth(PMRecipe.pricingTablePairFrom)
      },
      PMStateEntry("long copy", expect: ["columns": "2"]) {
        PMPricingTable(
          props: PMPricingTableProps(
            plans: [
              PMPricingPlan(
                id: "organisation",
                name: "Organisation-wide deployment with dedicated infrastructure",
                price: "$1,250,000.00",
                period: "per organisation per year, billed annually in advance, excluding taxes",
                description: "Antidisestablishmentarianistically configured workspaces.",
                features: [
                  PMPricingFeature(
                    label:
                      "Single sign-on with every identity provider your organisation already uses"),
                  PMPricingFeature(label: "Supercalifragilisticexpialidocious", included: false),
                ],
                action: PMPricingAction(
                  label: "Talk to the team that runs deployments", onSelect: {}), featured: true,
                badge: "Recommended for regulated industries"),
              plans[0],
            ], label: "Plans"))
      },
      PMStateEntry("names at level 3", expect: ["columns": "3"]) {
        PMPricingTable(
          props: PMPricingTableProps(
            plans: Array(plans.prefix(3)), label: "Plans", headingLevel: .headingLevel3))
      },
      PMStateEntry(
        "the current plan, beside the featured one",
        expect: [
          "columns": "3", "current": "starter",
          "contains": "Badge[tone=success variant=soft],Button[disabled=true variant=outline]",
        ]
      ) {
        PMPricingTable(
          props: PMPricingTableProps(plans: Self.current(in: plans, "starter"), label: "Plans"))
      },
      PMStateEntry(
        "the current plan is the featured one",
        expect: [
          "columns": "3", "current": "team",
          "contains": "Badge[tone=success variant=soft],Button[disabled=true variant=solid]",
        ]
      ) {
        PMPricingTable(
          props: PMPricingTableProps(plans: Self.current(in: plans, "team"), label: "Plans"))
      },
      PMStateEntry(
        "excluded lines in German", expect: ["label": "Tarife", "columns": "2"]
      ) {
        PMPricingTable(
          props: PMPricingTableProps(
            plans: [
              PMPricingPlan(
                id: "basis", name: "Basis", price: "0 €", period: "pro Monat",
                features: [
                  PMPricingFeature(label: "Ein Projekt"),
                  PMPricingFeature(label: "Single Sign-on", included: false),
                ],
                action: PMPricingAction(label: "Kostenlos starten", onSelect: {})),
              PMPricingPlan(
                id: "team", name: "Team", price: "29 €", period: "pro Platz und Monat",
                features: [
                  PMPricingFeature(label: "Unbegrenzte Projekte"),
                  PMPricingFeature(label: "Single Sign-on"),
                ],
                action: PMPricingAction(label: "Testphase starten", onSelect: {}), featured: true,
                badge: "Beliebt"),
            ], label: "Tarife", excludedLabel: "Nicht enthalten"))
      },
      PMStateEntry(
        "empty — the page leaves the section out", expect: ["hidden": "true", "renders": "nothing"]
      ) {
        PMPricingTable(props: PMPricingTableProps(plans: [], label: "Plans"))
      },
    ]
  }
}
