// Emitted from a screen spec (`polymorph-screen/1`): `DescribeReportView`, for iOS. The view is the
// spec's tree and nothing more: it holds no state, calls nothing asynchronous and navigates
// nowhere. The app renders it from a store that owns the model, its tasks and its router, and
// supplies the actions (`design/native/screen-contract.md`).

import PolymorphUI
import SwiftUI

/// What `DescribeReportView` shows. `loadStatus` says which of the four load states it is in.
struct DescribeReportModel {
  var loadStatus: PMLoadStatus
  /// The sheet's words.
  var words: DescribeReportWords
  /// What the sheet does.
  var title: String
  /// What saving says.
  var submitLabel: String
  var name: String
  /// Why the name cannot be saved, once a save has been tried.
  var nameError: String?
  /// The line about what the report answers.
  var about: String
  /// The folders as a tree, each level in name order.
  var folders: [PMTreeItem]
  /// The report's folder, or none.
  var folder: String?
  /// The chosen folder's path.
  var folderName: String?
  /// Whether the new folder's name is being written.
  var adding: Bool
  /// The new folder's name as written.
  var newFolder: String
  /// Where the new folder goes: inside the one chosen, or at the top level.
  var newFolderHelp: String
  /// Whether the new folder has no name yet.
  var cannotAddFolder: Bool
  var tags: [String]
}

/// The code the app supplies to `DescribeReportView`, one closure per action.
struct DescribeReportActions {
  /// Saves the details, or shows why the name cannot be saved. Return in the new folder's name adds
  /// the folder.
  let onSubmit: @MainActor () -> Void
  /// Closes the sheet and saves nothing.
  let onCancel: @MainActor () -> Void
  let onNameChange: @MainActor (String) -> Void
  let onAboutChange: @MainActor (String) -> Void
  let onFolderChange: @MainActor (String?) -> Void
  /// Opens the new folder's name.
  let onStartFolder: @MainActor () -> Void
  let onNewFolderChange: @MainActor (String) -> Void
  /// Adds the folder and moves the report into it.
  let onAddFolder: @MainActor () -> Void
  /// Closes the new folder's name.
  let onCancelFolder: @MainActor () -> Void
  let onTagsChange: @MainActor ([String]) -> Void
  /// Names a tag's remove button.
  let removeTag: @MainActor (String) -> String
}

/// A saved report's details in a sheet: its name, the line about what it answers, its folder and
/// its tags. A folder can be added here, inside the one chosen.
@MainActor
struct DescribeReportView: View {
  let model: DescribeReportModel
  let actions: DescribeReportActions

  var body: some View {
    PMFormPage(
      props: .init(
        loadStatus: model.loadStatus,
        title: model.title,
        actions: AnyView(
          PMButton(props: .init(label: model.submitLabel, icon: .confirm, type: .submit))
        ),
        description: model.words.description,
        leadingAction: AnyView(
          PMButton(
            props: .init(
              label: model.words.cancel,
              appearance: .ghostNeutral,
              onClick: actions.onCancel
            )
          )
        ),
        onSubmit: actions.onSubmit,
        children: AnyView(
          PMCard(
            props: .init(
              children: AnyView(
                PMStack(
                  props: .init(
                    gap: .s5,
                    children: AnyView(
                      Group {
                        PMFormField(
                          props: .init(
                            label: model.words.name,
                            error: model.nameError,
                            required: true,
                            id: "details-name",
                            children: AnyView(
                              PMInput(
                                props: .init(
                                  value: model.name,
                                  onChange: actions.onNameChange,
                                  placeholder: model.words.namePlaceholder,
                                  maxLength: 80
                                )
                              )
                            )
                          )
                        )
                        PMFormField(
                          props: .init(
                            label: model.words.about,
                            id: "details-about",
                            children: AnyView(
                              PMTextarea(
                                props: .init(
                                  rows: 2,
                                  value: model.about,
                                  onChange: actions.onAboutChange,
                                  placeholder: model.words.aboutPlaceholder,
                                  maxLength: 200,
                                  autosize: true
                                )
                              )
                            )
                          )
                        )
                        PMFormField(
                          props: .init(
                            label: model.words.folder,
                            labelEnd: !model.adding
                              ? AnyView(
                                PMButton(
                                  props: .init(
                                    label: model.words.newFolder,
                                    appearance: .ghostAccent,
                                    size: .sm,
                                    icon: .add,
                                    onClick: actions.onStartFolder
                                  )
                                )
                              )
                              : nil,
                            id: "details-folder",
                            children: AnyView(
                              PMTreeSelect(
                                props: .init(
                                  label: model.words.folder,
                                  items: model.folders,
                                  value: model.folder,
                                  onChange: actions.onFolderChange,
                                  valueLabel: model.folderName,
                                  emptyOption: model.words.noFolder
                                )
                              )
                            )
                          )
                        )
                        if model.adding {
                          PMStack(
                            props: .init(
                              gap: .s3,
                              children: AnyView(
                                Group {
                                  PMFormField(
                                    props: .init(
                                      label: model.words.newFolderName,
                                      description: model.newFolderHelp,
                                      id: "details-new-folder",
                                      children: AnyView(
                                        PMInput(
                                          props: .init(
                                            value: model.newFolder,
                                            onChange: actions.onNewFolderChange,
                                            maxLength: 40,
                                            autoFocus: true
                                          )
                                        )
                                      )
                                    )
                                  )
                                  PMInline(
                                    props: .init(
                                      gap: .s2,
                                      justify: .end,
                                      children: AnyView(
                                        Group {
                                          PMButton(
                                            props: .init(
                                              label: model.words.cancel,
                                              appearance: .ghostNeutral,
                                              size: .sm,
                                              onClick: actions.onCancelFolder
                                            )
                                          )
                                          PMButton(
                                            props: .init(
                                              label: model.words.addFolder,
                                              appearance: .softAccent,
                                              size: .sm,
                                              icon: .folder,
                                              disabled: model.cannotAddFolder,
                                              onClick: actions.onAddFolder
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
                        }
                        PMFormField(
                          props: .init(
                            label: model.words.tags,
                            description: model.words.tagsHelp,
                            id: "details-tags",
                            children: AnyView(
                              PMTagInput(
                                props: .init(
                                  value: model.tags,
                                  onChange: actions.onTagsChange,
                                  max: 6,
                                  removeLabel: actions.removeTag
                                )
                              )
                            )
                          )
                        )
                      }
                    )
                  )
                )
              )
            )
          )
        )
      )
    )
  }
}

extension DescribeReportActions {
  /// Every action doing nothing, so an app compiles against the view before it wires its store. An
  /// action that answers returns the empty value of its result.
  @MainActor static let inert: Self = Self(
    onSubmit: {},
    onCancel: {},
    onNameChange: { _ in },
    onAboutChange: { _ in },
    onFolderChange: { _ in },
    onStartFolder: {},
    onNewFolderChange: { _ in },
    onAddFolder: {},
    onCancelFolder: {},
    onTagsChange: { _ in },
    removeTag: { _ in "" }
  )
}
