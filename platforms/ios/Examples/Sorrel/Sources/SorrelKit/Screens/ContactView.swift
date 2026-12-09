// Emitted from a screen spec (`polymorph-screen/1`): `ContactView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ContactView` shows. `loadStatus` says which of the four load states it is in.
struct ContactModel {
  var loadStatus: PMLoadStatus
  var words: ContactsWords
  var name: String
  /// Their role and company.
  var line: String
  var kind: String
  /// Favourite or not, and delete.
  var menu: [PMMenuEntry]
  var menuLabel: String
  var details: [PMDescriptionListItem]
  var notesLabel: String
  var notes: String
  var notesChanged: Bool
  var mailTitle: String
  var hasMail: Bool
  var noMail: String
  var threads: [ThreadRow]
  var deleting: Bool
  var deleteTitle: String
}

/// The code the app supplies to `ContactView`, one closure per action.
struct ContactActions {
  let onWrite: @MainActor () -> Void
  let onEdit: @MainActor () -> Void
  let onNotesChange: @MainActor (String) -> Void
  let onSaveNotes: @MainActor () -> Void
  let onOpenThread: @MainActor (String) -> Void
  let onDeletingChange: @MainActor (Bool) -> Void
  let onConfirmDelete: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// One contact: how to reach them, notes about them, and the mail shared with them, with writing to
/// them, editing them and deleting them.
@MainActor
struct ContactView: View {
  let model: ContactModel
  let actions: ContactActions

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.name,
        meta: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              align: .center,
              wrap: true,
              children: AnyView(
                Group {
                  PMText(
                    props: .init(
                      size: .sm,
                      tone: .secondary,
                      children: AnyView(Text(verbatim: model.line))
                    )
                  )
                  PMBadge(props: .init(variant: .soft, children: model.kind))
                }
              )
            )
          )
        ),
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              wrap: true,
              children: AnyView(
                Group {
                  PMButton(
                    props: .init(
                      label: model.words.write,
                      appearance: .solidAccent,
                      icon: .mail,
                      onClick: actions.onWrite
                    )
                  )
                  PMButton(
                    props: .init(
                      label: model.words.edit,
                      appearance: .outlineNeutral,
                      icon: .edit,
                      onClick: actions.onEdit
                    )
                  )
                  PMMenu(
                    props: .init(
                      trigger: AnyView(
                        PMButton(
                          props: .init(
                            label: model.menuLabel,
                            appearance: .outlineNeutral,
                            icon: .overflow,
                            iconOnly: true
                          )
                        )
                      ),
                      items: model.menu,
                      align: .end
                    )
                  )
                }
              )
            )
          )
        ),
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  PMCard(
                    props: .init(
                      title: model.words.details,
                      headingLevel: .headingLevel2,
                      children: AnyView(PMDescriptionList(props: .init(items: model.details)))
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.words.notes,
                      headingLevel: .headingLevel2,
                      children: AnyView(
                        PMStack(
                          props: .init(
                            gap: .s3,
                            children: AnyView(
                              Group {
                                PMFormField(
                                  props: .init(
                                    label: model.notesLabel,
                                    id: "notes",
                                    children: AnyView(
                                      PMTextarea(
                                        props: .init(
                                          rows: 4,
                                          value: model.notes,
                                          onChange: actions.onNotesChange,
                                          placeholder: model.words.notesPlaceholder,
                                          autosize: true
                                        )
                                      )
                                    )
                                  )
                                )
                                if model.notesChanged {
                                  PMInline(
                                    props: .init(
                                      children: AnyView(
                                        PMButton(
                                          props: .init(
                                            label: model.words.saveNotes,
                                            appearance: .softAccent,
                                            icon: .confirm,
                                            onClick: actions.onSaveNotes
                                          )
                                        )
                                      )
                                    )
                                  )
                                }
                              }
                            )
                          )
                        )
                      )
                    )
                  )
                  PMCard(
                    props: .init(
                      title: model.mailTitle,
                      headingLevel: .headingLevel2,
                      children: model.hasMail
                        ? AnyView(
                          PMList(
                            props: .init(
                              label: model.mailTitle,
                              children: AnyView(
                                ForEach(model.threads, id: \.id) { thread in
                                  PMList.Item(
                                    props: .init(
                                      title: thread.subject,
                                      description: thread.line,
                                      meta: thread.meta,
                                      onSelect: { actions.onOpenThread(thread.id) }
                                    )
                                  )
                                }
                              )
                            )
                          )
                        )
                        : !model.hasMail
                        ? AnyView(
                          PMText(
                            props: .init(
                              tone: .secondary,
                              children: AnyView(Text(verbatim: model.noMail))
                            )
                          )
                        )
                        : nil
                    )
                  )
                  PMConfirmDialog(
                    props: .init(
                      title: model.deleteTitle,
                      confirmLabel: model.words.delete,
                      onConfirm: actions.onConfirmDelete,
                      description: model.words.deleteBody,
                      tone: .danger,
                      cancelLabel: model.words.deleteCancel,
                      open: model.deleting,
                      onOpenChange: actions.onDeletingChange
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

extension ContactActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onWrite: {},
    onEdit: {},
    onNotesChange: { _ in },
    onSaveNotes: {},
    onOpenThread: { _ in },
    onDeletingChange: { _ in },
    onConfirmDelete: {},
    onRetry: {}
  )
}
