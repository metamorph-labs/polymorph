// Emitted from a screen spec (`polymorph-screen/1`): `WaitlistView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `WaitlistView` shows. `loadStatus` says which of the four load states it is in.
struct WaitlistModel {
  var loadStatus: PMLoadStatus
  /// The page's words.
  var words: WaitlistWords
  /// How many people are waiting, at every clinic.
  var description: String
  /// What the list says when nobody is waiting, or nobody at the clinic chosen.
  var emptyState: PMEmptyStateProps
  var clinicOptions: [PMSelectOptionEntry]
  /// The clinic shown; `null` is every clinic.
  var clinicId: String?
  /// The people the filter keeps, in order.
  var entries: [WaitRow]
}

/// The code the app supplies to `WaitlistView`, one closure per action.
struct WaitlistActions {
  /// Loads the list again after a failure.
  let onRetry: @MainActor () -> Void
  let onClinicChange: @MainActor (String?) -> Void
  /// Adds someone to the list.
  let onAdd: @MainActor () -> Void
  /// Opens the entry with this id.
  let onOpen: @MainActor (String) -> Void
}

/// The people waiting for an earlier time than the diary has, the longest waiting first, at one
/// clinic or every clinic. Each opens what they asked for and the times that fit it.
@MainActor
struct WaitlistView: View {
  let model: WaitlistModel
  let actions: WaitlistActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(props: .init(label: model.words.add, icon: .add, onClick: actions.onAdd))
        ),
        filters: AnyView(
          PMSelect(
            props: .init(
              options: model.clinicOptions,
              emptyOption: model.words.allClinics,
              value: model.clinicId,
              onChange: actions.onClinicChange,
              ariaLabel: model.words.clinic
            )
          )
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.list,
              children: AnyView(
                ForEach(model.entries, id: \.id) { entry in
                  PMList.Item(
                    props: .init(
                      title: entry.name,
                      description: entry.detail,
                      onSelect: { actions.onOpen(entry.id) },
                      leading: AnyView(PMAvatar(props: .init(name: entry.name, size: .sm)))
                    )
                  )
                }
              )
            )
          )
        )
      )
    )
  }
}

extension WaitlistActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onRetry: {},
    onClinicChange: { _ in },
    onAdd: {},
    onOpen: { _ in }
  )
}
