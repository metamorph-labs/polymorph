// A saved report's details, presented as a sheet from the library's row menu: the emitted form's
// model and actions (`Screens/details.json`). The name is checked when the person saves; a folder
// added here goes inside the one chosen and holds the report at once, as on the web. Saving
// changes the report's details and says so; Cancel and a swipe down save nothing. An id no report
// has, from a launch option, draws the missing report with the way to close the sheet.

import PolymorphUI
import SwiftUI

/// The details sheet's words.
struct DescribeReportWords {
  var description = Words.Details.description
  var cancel = Words.Details.cancel
  var name = Words.Details.name
  var namePlaceholder = Words.Details.namePlaceholder
  var about = Words.Details.about
  var aboutPlaceholder = Words.Details.aboutPlaceholder
  var folder = Words.Details.folder
  var noFolder = Words.Details.noFolder
  var newFolder = Words.Details.newFolder
  var newFolderName = Words.Details.newFolderName
  var addFolder = Words.Details.addFolder
  var tags = Words.Details.tags
  var tagsHelp = AppWords.libraryTagsHelp
}

struct DetailsSheet: View {
  @Environment(Tidemark.self) private var app
  let reportId: String
  /// The form as the person has it; `nil` until they change it.
  @State private var edited: ReportDetailsForm?
  /// Whether a save has been tried, so the name shows why it cannot be saved.
  @State private var tried = false

  var body: some View {
    if let state = app.state, let report = state.report(reportId) {
      sheet(state, report)
    } else {
      PMFormPage(
        loadStatus: .ready, title: Words.Details.editTitle,
        actions: { PMButton(label: AppWords.close, appearance: .softAccent, onClick: { app.router.dismiss() }) }
      ) {
        PMEmptyState(
          title: Words.ReportPage.Missing.title, icon: .document, description: Words.ReportPage.Missing.body)
      }
    }
  }

  private func sheet(_ state: AppState, _ report: SavedReport) -> some View {
    let form = edited ?? ReportDetailsForm(report)
    return DescribeReportView(
      model: DescribeReportModel(
        loadStatus: .ready,
        words: DescribeReportWords(),
        title: Words.Details.editTitle,
        submitLabel: Words.Details.saveChanges,
        name: form.name,
        nameError: tried ? form.nameError(state.reports, reportId: report.id) : nil,
        about: form.about,
        folders: ReportLibrary.treeItems(folderTree(state.folders)),
        folder: form.folderId,
        folderName: form.folderId.map { folderPath(state.folders, $0) },
        adding: form.adding,
        newFolder: form.newFolder,
        newFolderHelp: form.folderId.map { Words.Details.newFolderIn(folderPath(state.folders, $0)) }
          ?? Words.Details.newFolderTop,
        cannotAddFolder: form.folderLabel.isEmpty,
        tags: form.tags),
      actions: DescribeReportActions(
        onSubmit: save,
        onCancel: { app.router.dismiss() },
        onNameChange: { name in change { $0.name = name } },
        onAboutChange: { about in change { $0.about = about } },
        onFolderChange: { folder in change { $0.folderId = folder } },
        onStartFolder: { change { $0.adding = true } },
        onNewFolderChange: { name in change { $0.newFolder = name } },
        onAddFolder: addFolder,
        onCancelFolder: {
          change {
            $0.adding = false
            $0.newFolder = ""
          }
        },
        onTagsChange: { tags in change { $0.tags = tags } },
        removeTag: { Words.Details.removeTag($0) })
    )
  }

  /// The form as it stands now, read when an action runs rather than when the sheet was drawn.
  private var current: ReportDetailsForm? {
    edited ?? app.state?.report(reportId).map(ReportDetailsForm.init)
  }

  private func change(_ edit: (inout ReportDetailsForm) -> Void) {
    guard var next = current else { return }
    edit(&next)
    edited = next
  }

  /// Saves the details and closes the sheet, or shows why the name cannot be saved. While a new
  /// folder's name is written, Return in a field adds the folder first, as its button does.
  private func save() {
    guard let state = app.state, let report = state.report(reportId), let form = current else { return }
    if form.adding && !form.folderLabel.isEmpty {
      addFolder()
      return
    }
    if form.nameError(state.reports, reportId: report.id) != nil {
      tried = true
      return
    }
    if !form.leaves(report) {
      let details = form.details
      app.dispatch(
        .describeReport(
          id: report.id, name: details.name, description: details.description,
          folderId: details.folderId, moveFolder: true, tags: details.tags, at: app.now()))
      app.notify(Words.Library.detailsSaved)
    }
    app.router.dismiss()
  }

  /// Adds the folder inside the one chosen and moves the report into it.
  private func addFolder() {
    guard let form = current, !form.folderLabel.isEmpty else { return }
    let label = form.folderLabel
    let id = app.nextId("f")
    app.dispatch(.addFolder(id: id, name: label, parentId: form.folderId))
    change {
      $0.folderId = id
      $0.newFolder = ""
      $0.adding = false
    }
    app.notify(Words.Details.folderAdded(label))
  }
}
