// Emitted from a screen spec (`polymorph-screen/1`): `ContactsView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ContactsView` shows. `loadStatus` says which of the four load states it is in.
struct ContactsModel {
  var loadStatus: PMLoadStatus
  /// The contacts screens' words.
  var words: ContactsWords
  var description: String
  var query: String
  /// `all`, `work`, `personal` or `favourites`.
  var show: String?
  var shows: [PMSelectOptionEntry]
  var company: String?
  var companies: [PMSelectOptionEntry]
  var rows: [ContactRow]
  var emptyState: PMEmptyStateProps
}

/// The code the app supplies to `ContactsView`, one closure per action.
struct ContactsActions {
  let onQueryChange: @MainActor (String) -> Void
  let onShowChange: @MainActor (String?) -> Void
  let onCompanyChange: @MainActor (String?) -> Void
  let onOpen: @MainActor (String) -> Void
  let onAdd: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// The people the person writes to, by name, found by a name or a company and narrowed to
/// favourites.
@MainActor
struct ContactsView: View {
  let model: ContactsModel
  let actions: ContactsActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.title,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.add,
              appearance: .solidAccent,
              icon: .add,
              onClick: actions.onAdd
            )
          )
        ),
        filters: AnyView(
          PMStack(
            props: .init(
              gap: .s3,
              children: AnyView(
                Group {
                  PMSearchInput(
                    props: .init(
                      value: model.query,
                      onChange: actions.onQueryChange,
                      placeholder: model.words.search,
                      ariaLabel: model.words.search
                    )
                  )
                  PMInline(
                    props: .init(
                      gap: .s3,
                      align: .center,
                      wrap: true,
                      children: AnyView(
                        Group {
                          PMSelect(
                            props: .init(
                              options: model.shows,
                              value: model.show,
                              onChange: actions.onShowChange,
                              ariaLabel: model.words.show
                            )
                          )
                          PMSelect(
                            props: .init(
                              options: model.companies,
                              placeholder: model.words.anyCompany,
                              emptyOption: model.words.anyCompany,
                              value: model.company,
                              onChange: actions.onCompanyChange,
                              ariaLabel: model.words.company
                            )
                          )
                        }
                      )
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMList(
            props: .init(
              label: model.words.table,
              children: AnyView(
                ForEach(model.rows, id: \.id) { row in
                  PMList.Item(
                    props: .init(
                      title: row.name,
                      description: row.line,
                      meta: row.meta,
                      onSelect: { actions.onOpen(row.id) },
                      leading: AnyView(PMAvatar(props: .init(name: row.name, size: .sm))),
                      trailing: row.favourite
                        ? AnyView(
                          PMIcon(
                            props: .init(name: .favorite, size: .sm, label: model.words.favourites)
                          )
                        )
                        : nil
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

extension ContactsActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onQueryChange: { _ in },
    onShowChange: { _ in },
    onCompanyChange: { _ in },
    onOpen: { _ in },
    onAdd: {},
    onRetry: {}
  )
}
