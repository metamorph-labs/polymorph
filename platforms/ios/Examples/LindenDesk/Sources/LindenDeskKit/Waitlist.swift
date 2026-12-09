// The waiting list: the emitted page's model and actions
// (`Screens/waitlist.json`). The clinic filter is the page's own; a row pushes
// the entry, and "Add someone" presents the form as a sheet. The page is
// empty in two ways: nobody is waiting, which offers to add someone, or nobody
// at the clinic chosen, which offers every clinic.

import PolymorphUI
import SwiftUI

/// The waiting list's words.
struct WaitlistWords {
  var title = Words.waiting.title
  var add = Words.waiting.add
  var list = Words.waiting.list
  var clinic = Words.waiting.clinic
  var allClinics = Words.common.allClinics
}

/// One person on the list as a row shows them.
struct WaitRow: Hashable, Sendable {
  var id: String
  var name: String
  /// The service and how long they have waited.
  var detail: String
}

extension Desk {
  /// The rows of the entries at a clinic, or at every clinic, the longest waiting first.
  func waitRows(at clinicId: String?) -> [WaitRow] {
    waiting(at: clinicId).map { entry in
      WaitRow(
        id: entry.id, name: patientName(entry.patientId),
        detail: Words.waiting.item(serviceName(entry.serviceId), waited(entry)))
    }
  }
}

struct WaitlistRoute: View {
  @Environment(Desk.self) private var desk
  /// The clinic shown; `nil` is every clinic.
  @State private var clinicId: String?

  var body: some View {
    let rows = desk.waitRows(at: clinicId)
    let status: PMLoadStatus =
      !desk.isLoaded("waitlist") ? .loading : rows.isEmpty ? .empty : .ready
    WaitlistView(
      model: WaitlistModel(
        loadStatus: desk.shown(status),
        words: WaitlistWords(),
        description: Words.waiting.description(desk.waitlist.count),
        emptyState: emptyState,
        clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
        clinicId: clinicId,
        entries: rows),
      actions: WaitlistActions(
        onRetry: { desk.retry() },
        onClinicChange: { clinicId = $0 },
        onAdd: { desk.router.present(.addWait) },
        onOpen: { desk.router.open(.entry($0)) }))
    .task { await desk.load("waitlist") }
  }

  /// Nobody waiting offers to add someone; nobody at the clinic chosen offers every clinic.
  private var emptyState: PMEmptyStateProps {
    if desk.waitlist.isEmpty || clinicId == nil {
      return PMEmptyStateProps(
        title: Words.waiting.noneTitle, icon: .time, description: Words.waiting.noneBody,
        action: AnyView(
          PMButton(
            label: Words.waiting.add, appearance: .softAccent, icon: .add,
            onClick: { desk.router.present(.addWait) })))
    }
    return PMEmptyStateProps(
      title: Words.waiting.noneFiltered, icon: .filter, description: Words.waiting.noneFilteredBody,
      secondaryAction: AnyView(
        PMButton(
          label: Words.waiting.showAll, appearance: .ghostNeutral, onClick: { clinicId = nil })))
  }
}
