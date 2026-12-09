// Emitted from a screen spec (`polymorph-screen/1`): `MailboxesView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `MailboxesView` shows. `loadStatus` says which of the four load states it is in.
struct MailboxesModel {
  var loadStatus: PMLoadStatus
  /// The mail screens' words.
  var words: MailWords
  /// What waits in the inbox, in a sentence.
  var description: String
  /// `all`, `work` or `personal`.
  var account: String
  var accounts: [PMSegmentedControlOption]
  /// Every folder, in the product's order.
  var folders: [MailboxRow]
  /// Every label, in the order made.
  var labels: [MailboxRow]
  var hasLabels: Bool
  var emptyState: PMEmptyStateProps
  var refreshing: Bool
}

/// The code the app supplies to `MailboxesView`, one closure per action.
struct MailboxesActions {
  let onAccountChange: @MainActor (String) -> Void
  /// Opens a folder or a label by its row's key.
  let onOpen: @MainActor (String) -> Void
  let onCompose: @MainActor () -> Void
  /// Checks for mail.
  let onRefresh: @MainActor () -> Void
  let onRetry: @MainActor () -> Void
}

/// The Mail tab's first screen: every folder with what waits in it, then the labels, for both
/// addresses or one.
@MainActor
struct MailboxesView: View {
  let model: MailboxesModel
  let actions: MailboxesActions

  var body: some View {
    PMListPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.words.mailboxes,
        emptyState: model.emptyState,
        description: model.description,
        actions: AnyView(
          PMButton(
            props: .init(
              label: model.words.compose,
              appearance: .solidAccent,
              icon: .edit,
              onClick: actions.onCompose
            )
          )
        ),
        onRefresh: actions.onRefresh,
        refreshing: model.refreshing,
        refreshLabel: model.words.refresh,
        filters: AnyView(
          PMSegmentedControl(
            props: .init(
              options: model.accounts,
              label: model.words.account,
              value: model.account,
              onChange: actions.onAccountChange
            )
          )
        ),
        body: .bare,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMCard(
                    props: .init(
                      title: model.words.folderList,
                      headingLevel: .headingLevel2,
                      children: AnyView(
                        PMList(
                          props: .init(
                            label: model.words.folderList,
                            children: AnyView(
                              ForEach(model.folders, id: \.key) { row in
                                PMList.Item(
                                  props: .init(
                                    title: row.title,
                                    meta: row.meta,
                                    onSelect: { actions.onOpen(row.key) },
                                    leading: AnyView(PMIcon(props: .init(name: row.icon)))
                                  )
                                )
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.labelList,
                      headingLevel: .headingLevel2,
                      children: model.hasLabels
                        ? AnyView(
                          PMList(
                            props: .init(
                              label: model.words.labelList,
                              children: AnyView(
                                ForEach(model.labels, id: \.key) { row in
                                  PMList.Item(
                                    props: .init(
                                      title: row.title,
                                      meta: row.meta,
                                      onSelect: { actions.onOpen(row.key) },
                                      leading: AnyView(PMIcon(props: .init(name: row.icon)))
                                    )
                                  )
                                }
                              )
                            )
                          )
                        )
                        : !model.hasLabels
                        ? AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.words.noLabels))
                            )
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

extension MailboxesActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onAccountChange: { _ in },
    onOpen: { _ in },
    onCompose: {},
    onRefresh: {},
    onRetry: {}
  )
}
