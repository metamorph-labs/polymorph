// What the app's own screens share (`parts/badges.tsx`, `parts/dealMenu.ts`):
// the options lists the members take, the badge each stage and category
// wears, a deal's menu, and the changes a menu makes.

import PolymorphUI
import SwiftUI

func options(_ pairs: [(String, String)]) -> [PMSelectOptionEntry] {
  pairs.map { .option(PMSelectOption(value: $0.0, label: $0.1)) }
}

func stageTone(_ stage: Stage) -> PMBadgeTone {
  switch stage {
  case .lead: .neutral
  case .qualified: .info
  case .proposal: .accent
  case .negotiation: .warning
  case .won: .success
  case .lost: .danger
  }
}

struct StageBadge: View {
  let stage: Stage

  var body: some View {
    PMBadge(Words.stage(stage), tone: stageTone(stage))
  }
}

struct ForecastBadge: View {
  let forecast: Forecast

  var body: some View {
    let tone: PMBadgeTone =
      switch forecast {
      case .commit: .success
      case .best: .info
      case .pipeline: .neutral
      }
    PMBadge(Words.forecast(forecast), variant: .outline, tone: tone)
  }
}

/// The mark each kind of activity takes on a timeline.
func kindIcon(_ kind: ActivityKind) -> PMIconRole {
  switch kind {
  case .call: .device
  case .email: .mail
  case .meeting: .team
  case .note: .comment
  }
}

func stageTimelineTone(_ stage: Stage) -> PMTimelineTone {
  switch stage {
  case .won: .success
  case .lost: .danger
  default: .accent
  }
}

extension AppModel {
  /// What a deal's menu offers, the same on a board card, a list row and the
  /// deal's own page. An open deal moves, wins or loses; a closed one reopens.
  /// A page that draws win, lose and reopen as buttons passes `brief` and
  /// keeps them out of its menu; an open deal's move stays in it, because the
  /// stage steps move a deal back only.
  func dealEntries(_ deal: Deal, open: (@MainActor () -> Void)? = nil, brief: Bool = false)
    -> [PMMenuEntry]
  {
    var entries: [PMMenuEntry] = []
    if let open {
      entries.append(.item(PMMenuItemEntry(label: Words.Pipeline.open, icon: .forward, onSelect: open)))
    }
    entries.append(
      .item(
        PMMenuItemEntry(
          label: Words.Pipeline.edit, icon: .edit,
          onSelect: { self.overlay = .form(dealId: deal.id) })))
    if deal.isOpen {
      entries.append(
        .submenu(
          PMMenuSubmenuEntry(
            label: Words.Pipeline.move, icon: .next,
            items: Stage.open.filter { $0 != deal.stage }.map { stage in
              .item(
                PMMenuItemEntry(
                  label: Words.stage(stage), onSelect: { self.move([deal.id], to: stage) }))
            })))
      if !brief {
        entries.append(.separator)
        entries.append(
          .item(
            PMMenuItemEntry(
              label: Words.Pipeline.win, icon: .confirm, onSelect: { self.overlay = .win(deal.id) })))
        entries.append(
          .item(
            PMMenuItemEntry(
              label: Words.Pipeline.lose, icon: .close, onSelect: { self.overlay = .lose(deal.id) })))
      }
    } else if !brief {
      entries.append(
        .item(
          PMMenuItemEntry(
            label: Words.Deal.reopen, icon: .undo,
            onSelect: { self.move([deal.id], to: .negotiation) })))
    }
    entries.append(.separator)
    entries.append(
      .item(
        PMMenuItemEntry(
          label: Words.Pipeline.delete, icon: .delete, tone: .danger,
          onSelect: { self.overlay = .remove([deal.id]) })))
    return entries
  }

  /// Moves deals to a stage and says so, with Undo. A closed deal moved back is reopened.
  func move(_ ids: Set<String>, to stage: Stage) {
    let moved = state.deals.filter { ids.contains($0.id) }
    guard let first = moved.first else { return }
    let said =
      moved.count == 1 && !first.isOpen
      ? Words.Deal.reopened(first.name)
      : moved.count == 1
        ? Words.Deal.moved(first.name, Words.stage(stage))
        : Words.Deal.movedMany(moved.count, Words.stage(stage))
    change(.move(ids, stage, today: today), said: said)
  }

  /// Changes a deal's forecast category and says so, with Undo.
  func setForecast(_ deal: Deal, _ forecast: Forecast) {
    guard deal.forecast != forecast else { return }
    change(
      .setForecast(deal.id, forecast),
      said: Words.Deal.forecastSaid(deal.name, Words.forecast(forecast)))
  }
}
