// Emitted from a screen spec (`polymorph-screen/1`): `ComposeView`, for iOS. The view is the spec's
// tree and nothing more: it holds no state, calls nothing asynchronous and navigates nowhere. The
// app renders it from a store that owns the model, its tasks and its router, and supplies the
// actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `ComposeView` shows. `loadStatus` says which of the four load states it is in.
struct ComposeModel {
  var loadStatus: PMLoadStatus
  /// The composer's words.
  var words: ComposeWords
  /// New message, Reply, Forward, or the draft's subject.
  var title: String
  var description: String
  /// `work` or `personal`.
  var from: String?
  var froms: [PMSelectOptionEntry]
  /// Every contact, as a choice by address.
  var people: [PMMultiSelectOption]
  /// The addresses it goes to.
  var to: [String]
  var toError: String?
  var cc: [String]
  /// Whether the Cc field is shown: it is once it holds someone or is asked for.
  var showCc: Bool
  var subject: String
  var subjectError: String?
  /// The text, paragraphs apart by a blank line.
  var body: String
  /// The files it carries.
  var files: [ComposeFile]
  var hasFiles: Bool
  var hasProblems: Bool
  var problems: [PMErrorSummaryError]
  /// The other way to send: later.
  var sendEntries: [PMMenuEntry]
  /// Whether the discard confirmation is open.
  var discarding: Bool
}

/// The code the app supplies to `ComposeView`, one closure per action.
struct ComposeActions {
  let onFromChange: @MainActor (String?) -> Void
  let onToChange: @MainActor ([String]) -> Void
  let onCcChange: @MainActor ([String]) -> Void
  let onShowCc: @MainActor () -> Void
  /// An address typed in full, tidied, or nothing.
  let validate: @MainActor (String) -> String?
  let onSubjectChange: @MainActor (String) -> Void
  let onBodyChange: @MainActor (String) -> Void
  let onRemoveFile: @MainActor (String) -> Void
  let onSend: @MainActor () -> Void
  /// Closes the sheet; the draft keeps what is written.
  let onClose: @MainActor () -> Void
  let onDiscardingChange: @MainActor (Bool) -> Void
  let onDiscard: @MainActor () -> Void
  let onConfirmDiscard: @MainActor () -> Void
  /// Loads the screen again after it failed.
  let onRetry: @MainActor () -> Void
}

/// Writing a message, as a sheet: the address it goes from, the people it goes to, the subject, the
/// text and the files it carries, then Send or Send later.
@MainActor
struct ComposeView: View {
  let model: ComposeModel
  let actions: ComposeActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        onRetry: actions.onRetry,
        title: model.title,
        actions: AnyView(
          PMInline(
            props: .init(
              gap: .s2,
              wrap: true,
              children: AnyView(
                Group {
                  PMConfirmDialog(
                    props: .init(
                      title: model.words.discardTitle,
                      confirmLabel: model.words.discardConfirm,
                      onConfirm: actions.onConfirmDiscard,
                      description: model.words.discardBody,
                      tone: .danger,
                      cancelLabel: model.words.discardCancel,
                      trigger: AnyView(
                        PMButton(
                          props: .init(
                            label: model.words.discard,
                            appearance: .ghostDanger,
                            icon: .delete,
                            onClick: actions.onDiscard
                          )
                        )
                      ),
                      open: model.discarding,
                      onOpenChange: actions.onDiscardingChange
                    )
                  )
                  PMSplitButton(
                    props: .init(
                      label: model.words.send,
                      entries: model.sendEntries,
                      menuLabel: model.words.sendMenu,
                      onClick: actions.onSend,
                      icon: .send
                    )
                  )
                }
              )
            )
          )
        ),
        description: model.description,
        leadingAction: AnyView(
          PMButton(
            props: .init(
              label: model.words.close,
              appearance: .ghostNeutral,
              icon: .close,
              onClick: actions.onClose
            )
          )
        ),
        onSubmit: actions.onSend,
        children: AnyView(
          PMStack(
            props: .init(
              gap: .s5,
              children: AnyView(
                Group {
                  if model.hasProblems {
                    PMErrorSummary(
                      props: .init(title: model.words.problemsTitle, errors: model.problems)
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.from,
                      id: "from",
                      children: AnyView(
                        PMSelect(
                          props: .init(
                            options: model.froms,
                            value: model.from,
                            onChange: actions.onFromChange
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.to,
                      error: model.toError,
                      id: "to",
                      children: AnyView(
                        PMMultiSelect(
                          props: .init(
                            options: model.people,
                            value: model.to,
                            onChange: actions.onToChange,
                            allowCustom: true,
                            validate: actions.validate,
                            emptyMessage: model.words.noMatch,
                            placeholder: model.words.recipientPlaceholder
                          )
                        )
                      )
                    )
                  )
                  if model.showCc {
                    PMFormField(
                      props: .init(
                        label: model.words.cc,
                        id: "cc",
                        children: AnyView(
                          PMMultiSelect(
                            props: .init(
                              options: model.people,
                              value: model.cc,
                              onChange: actions.onCcChange,
                              allowCustom: true,
                              validate: actions.validate,
                              emptyMessage: model.words.noMatch,
                              placeholder: model.words.recipientPlaceholder
                            )
                          )
                        )
                      )
                    )
                  } else {
                    PMInline(
                      props: .init(
                        children: AnyView(
                          PMButton(
                            props: .init(
                              label: model.words.addCc,
                              appearance: .ghostNeutral,
                              size: .sm,
                              icon: .add,
                              onClick: actions.onShowCc
                            )
                          )
                        )
                      )
                    )
                  }
                  PMFormField(
                    props: .init(
                      label: model.words.subject,
                      error: model.subjectError,
                      id: "subject",
                      children: AnyView(
                        PMInput(
                          props: .init(
                            value: model.subject,
                            onChange: actions.onSubjectChange,
                            placeholder: model.words.subjectPlaceholder
                          )
                        )
                      )
                    )
                  )
                  PMFormField(
                    props: .init(
                      label: model.words.body,
                      id: "body",
                      children: AnyView(
                        PMTextarea(
                          props: .init(
                            rows: 10,
                            value: model.body,
                            onChange: actions.onBodyChange,
                            placeholder: model.words.bodyPlaceholder,
                            autosize: true
                          )
                        )
                      )
                    )
                  )
                  if model.hasFiles {
                    PMFormField(
                      props: .init(
                        label: model.words.attachments,
                        id: "files",
                        children: AnyView(
                          PMInline(
                            props: .init(
                              gap: .s2,
                              wrap: true,
                              children: AnyView(
                                ForEach(model.files, id: \.id) { file in
                                  PMAttachmentChip(
                                    props: .init(
                                      name: file.name,
                                      size: file.size,
                                      onRemove: { actions.onRemoveFile(file.id) },
                                      removeLabel: file.removeLabel,
                                      icon: file.icon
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
              )
            )
          )
        )
      )
    )
  }
}

extension ComposeActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onFromChange: { _ in },
    onToChange: { _ in },
    onCcChange: { _ in },
    onShowCc: {},
    validate: { _ in nil },
    onSubjectChange: { _ in },
    onBodyChange: { _ in },
    onRemoveFile: { _ in },
    onSend: {},
    onClose: {},
    onDiscardingChange: { _ in },
    onDiscard: {},
    onConfirmDiscard: {},
    onRetry: {}
  )
}
