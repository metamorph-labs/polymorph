// Patients: the emitted page's model and actions (`Screens/patients.json`).
// The search, the filters, the sort and the page are kept for the scene, so
// leaving the tab and coming back finds the list as it was left. A row opens
// the record on the tab's stack; the desk and the manager register a patient
// from the page's action.

import PolymorphUI
import SwiftUI

/// The patients page's words.
struct PatientsWords {
  var title = Words.patients.title
  var register = Words.patients.register
  var search = Words.patients.search
  var clinic = Words.patients.clinic
  var allClinics = Words.common.allClinics
  var show = Words.patients.show
  var showAll = Words.patients.showAll
  var table = Words.patients.table
  var pages = Words.patients.pages
}

/// One patient as a row of the list, every cell as text.
struct PatientRow: Hashable, Sendable {
  var id: String
  var name: String
  var number: String
  var born: String
  var phone: String
  var clinic: String
  var next: String
}

struct PatientsRoute: View {
  @Environment(Desk.self) private var desk
  @SceneStorage("patients.query") private var query = ""
  /// The home clinic kept; empty is every clinic.
  @SceneStorage("patients.clinic") private var clinic = ""
  /// What else the list keeps; empty is everyone.
  @SceneStorage("patients.show") private var show = ""
  @SceneStorage("patients.sort") private var sortKey = PatientSortKey.name
  @SceneStorage("patients.ascending") private var ascending = true
  @SceneStorage("patients.page") private var page = 1

  private var filter: PatientFilter {
    PatientFilter(
      query: query, clinicId: clinic.isEmpty ? nil : clinic, show: PatientShow(rawValue: show))
  }

  var body: some View {
    let words = Words.patients.self
    let entries = PatientList.entries(desk.patients, desk.appointments, now: desk.now)
    let matching = PatientList.matching(entries, filter, today: desk.today)
    let sorted = PatientList.sorted(matching, by: sortKey, ascending: ascending)
    let shown = PatientList.page(page, of: sorted.count)
    let pages = PatientList.pageCount(sorted.count)
    let natural: PMLoadStatus =
      !desk.isLoaded("patients") ? .loading : matching.isEmpty ? .empty : .ready

    PatientsView(
      model: PatientsModel(
        loadStatus: desk.shown(natural), words: PatientsWords(),
        description: words.description(desk.patients.count), canRegister: desk.can.desk,
        query: query, clinic: filter.clinicId,
        clinicOptions: desk.clinics.map { .option(PMSelectOption(value: $0.id, label: $0.name)) },
        show: filter.show?.rawValue,
        showOptions: PatientShow.allCases.map {
          .option(PMSelectOption(value: $0.rawValue, label: words.showing($0)))
        },
        isFiltered: filter.isFiltered,
        resultCount: PMFilterResultCount(
          shown: Double(matching.count), total: Double(entries.count)),
        filterMessages: PMFilterBarMessages(
          clear: words.clear,
          resultCount: { words.results(Int($0.shown), Int($0.total ?? $0.shown)) },
          filters: words.filters),
        emptyState: emptyState(filtered: filter.isFiltered),
        rows: PatientList.slice(sorted, page: shown).map(row),
        columns: columns,
        sort: PMDataTableSort(key: sortKey.rawValue, direction: ascending ? .asc : .desc),
        paged: pages > 1, page: Double(shown), pageCount: Double(pages),
        pageMessages: PMPaginationMessages(
          previous: words.previousPage, next: words.nextPage, page: { words.page(Int($0)) })),
      actions: PatientsActions(
        onRegister: { desk.router.present(.intake(nil)) },
        onRetry: { desk.retry() },
        onQueryChange: {
          query = $0
          page = 1
        },
        onClinicChange: {
          clinic = $0 ?? ""
          page = 1
        },
        onShowChange: {
          show = $0 ?? ""
          page = 1
        },
        onClear: clear,
        getRowId: { $0.id },
        getRowName: { $0.name },
        onRowClick: { desk.router.open(.patient($0.id)) },
        onSortChange: { next in
          sortKey = PatientSortKey(rawValue: next.key) ?? .name
          ascending = next.direction == .asc
          page = 1
        },
        onPageChange: { page = Int($0) })
    )
    .task { await desk.load("patients") }
  }

  private func clear() {
    query = ""
    clinic = ""
    show = ""
    page = 1
  }

  /// Nobody matches what the list is asked for, or, before anyone is
  /// registered, the first registration.
  private func emptyState(filtered: Bool) -> PMEmptyStateProps {
    let words = Words.patients.self
    if filtered {
      return PMEmptyStateProps(
        title: words.emptyTitle, icon: .search, description: words.emptyBody,
        action: AnyView(PMButton(label: words.emptyAction, appearance: .softAccent, onClick: clear))
      )
    }
    return PMEmptyStateProps(
      title: words.noneTitle, icon: .team, description: words.noneBody,
      action: desk.can.desk
        ? AnyView(
          PMButton(
            label: words.register, appearance: .softAccent, icon: .add,
            onClick: { desk.router.present(.intake(nil)) }))
        : nil)
  }

  private func row(_ entry: PatientEntry) -> PatientRow {
    let patient = entry.patient
    let format = desk.format
    return PatientRow(
      id: patient.id, name: patient.name, number: Words.patients.number(patient.id),
      born: Words.patients.bornCell(
        format.date(patient.dob), Words.common.age(Days.age(born: patient.dob, on: desk.today))),
      phone: Format.phone(patient.phone),
      clinic: desk.clinic(patient.clinicId)?.name ?? Words.common.clinic,
      next: entry.next.map {
        Words.patients.visitCell(format.day($0.day, today: desk.today), format.time($0.start))
      } ?? Words.patients.none)
  }

  private var columns: [PMDataTableColumn<PatientRow>] {
    let words = Words.patients.self
    return [
      PMDataTableColumn(
        key: PatientSortKey.name.rawValue, header: words.name, value: { $0.name },
        cell: { row in
          AnyView(
            PMInline(gap: .s3, align: .center, wrap: false) {
              PMAvatar(name: row.name, size: .md)
              PMStack(gap: .s1) {
                PMText(row.name)
                PMText(row.number, size: .sm, tone: .secondary)
              }
            })
        },
        sortable: true, width: .fill),
      PMDataTableColumn(
        key: PatientSortKey.born.rawValue, header: words.born, value: { $0.born }, sortable: true),
      PMDataTableColumn(key: "phone", header: words.phone, value: { $0.phone }),
      PMDataTableColumn(key: "clinic", header: words.clinic, value: { $0.clinic }),
      PMDataTableColumn(
        key: PatientSortKey.next.rawValue, header: words.next, value: { $0.next }, sortable: true),
    ]
  }
}
