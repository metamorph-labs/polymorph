// Emitted from a screen spec (`polymorph-screen/1`): `PatientsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `PatientsView` shows. `loadStatus` says which of the four load states it is in.
struct PatientsModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: PatientsWords
  /// How many people are registered, across every clinic.
  var description: String
  /// Whether the person signed in registers patients: the desk and the manager do.
  var canRegister: Bool
  var query: String
  /// The home clinic kept, or every clinic.
  var clinic: String?
  var clinicOptions: [PMSelectOptionEntry]
  /// What else the list keeps, or everyone.
  var show: String?
  var showOptions: [PMSelectOptionEntry]
  var isFiltered: Bool
  var resultCount: PMFilterResultCount
  var filterMessages: PMFilterBarMessages
  /// Nobody matches the search, or nobody is registered yet.
  var emptyState: PMEmptyStateProps
  /// The page of patients shown, in order.
  var rows: [PatientRow]
  /// The name with the person's Avatar, their birth date and age, phone, home clinic and next
  /// visit.
  var columns: [PMDataTableColumn<PatientRow>]
  var sort: PMDataTableSort
  /// Whether the patients kept fill more than one page.
  var paged: Bool
  var page: Double
  var pageCount: Double
  var pageMessages: PMPaginationMessages
}

/// The code the app supplies to `PatientsView`, one closure per action.
struct PatientsActions {
  /// Opens the form for a new patient.
  let onRegister: @MainActor () -> Void
  /// Loads the list again after a failure.
  let onRetry: @MainActor () -> Void
  let onQueryChange: @MainActor (String) -> Void
  let onClinicChange: @MainActor (String?) -> Void
  let onShowChange: @MainActor (String?) -> Void
  /// Clears the search and both filters, and goes back to the first page.
  let onClear: @MainActor () -> Void
  let getRowId: @MainActor (PatientRow) -> String
  let getRowName: @MainActor (PatientRow) -> String
  /// Opens the record.
  let onRowClick: @MainActor (PatientRow) -> Void
  let onSortChange: @MainActor (PMDataTableSort) -> Void
  let onPageChange: @MainActor (Double) -> Void
}

/// Everyone registered at Linden Row Clinics: searched by name, number, phone or postcode, filtered
/// by home clinic and by what the desk looks for, sorted and paged. A row opens the patient's
/// record.
@MainActor
struct PatientsView: View {
  let model: PatientsModel
  let actions: PatientsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: model.canRegister
          ? AnyView(
            PMButton(
              props: .init(label: model.words.register, icon: .add, onClick: actions.onRegister)
            )
          )
          : nil,
        filters: AnyView(
          PMFilterBar(
            props: .init(
              isFiltered: model.isFiltered,
              onClear: actions.onClear,
              search: AnyView(
                PMSearchInput(
                  props: .init(
                    value: model.query,
                    onChange: actions.onQueryChange,
                    placeholder: model.words.search,
                    ariaLabel: model.words.search
                  )
                )
              ),
              resultCount: model.resultCount,
              fold: .narrow,
              messages: model.filterMessages,
              children: AnyView(
                Group {
                  PMSelect(
                    props: .init(
                      options: model.clinicOptions,
                      emptyOption: model.words.allClinics,
                      value: model.clinic,
                      onChange: actions.onClinicChange,
                      ariaLabel: model.words.clinic
                    )
                  )
                  PMSelect(
                    props: .init(
                      options: model.showOptions,
                      emptyOption: model.words.showAll,
                      value: model.show,
                      onChange: actions.onShowChange,
                      ariaLabel: model.words.show
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMDataTable(
            props: .init(
              columns: model.columns,
              data: model.rows,
              getRowId: actions.getRowId,
              emptyState: nil,
              label: model.words.table,
              sort: model.sort,
              onSortChange: actions.onSortChange,
              getRowName: actions.getRowName,
              onRowClick: actions.onRowClick,
              pagination: model.paged
                ? AnyView(
                  PMPagination(
                    props: .init(
                      page: model.page,
                      pageCount: model.pageCount,
                      onPageChange: actions.onPageChange,
                      label: model.words.pages,
                      messages: model.pageMessages
                    )
                  )
                )
                : nil
            )
          )
        )
      )
    )
  }
}

extension PatientsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRegister: {},
    onRetry: {},
    onQueryChange: { _ in },
    onClinicChange: { _ in },
    onShowChange: { _ in },
    onClear: {},
    getRowId: { _ in "" },
    getRowName: { _ in "" },
    onRowClick: { _ in },
    onSortChange: { _ in },
    onPageChange: { _ in }
  )
}
