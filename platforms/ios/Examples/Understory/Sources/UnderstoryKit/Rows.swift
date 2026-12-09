// The rows and word sets the emitted screens name in their specs (`./rows`). A
// row is already written in words: the route turns the store's records into
// them, and the screen only draws them.

import PolymorphUI

/// A project in the list: its counts, when it was last talked about, and its acts.
struct ProjectRow: Identifiable {
  var id: String
  var name: String
  var detail: String
  var meta: String
  var icon: PMIconRole
  var menu: [PMMenuEntry]
  var menuLabel: String
}

struct ArtifactRow: Identifiable {
  var id: String
  var title: String
  var detail: String
  var meta: String
  var icon: PMIconRole
}

/// A conversation in History: its project, its count of messages or the line that matched, and its acts.
struct ConversationRow: Identifiable {
  var id: String
  var title: String
  var detail: String
  var meta: String
  var icon: PMIconRole
  var menu: [PMMenuEntry]
  var menuLabel: String
}

struct ProjectsWords {
  var title = Words.Projects.title
  var create = Words.Projects.create
  var list = Words.Projects.list
  var deleteBody = Words.Project.deleteBody
  var deleteConfirm = Words.Project.deleteConfirm
  var keep = Words.Project.keep
}

struct ProjectFormWords {
  var cancel = Words.ProjectForm.cancel
  var name = Words.ProjectForm.name
  var namePlaceholder = Words.ProjectForm.namePlaceholder
  var summary = Words.ProjectForm.summary
  var summaryHelp = Words.ProjectForm.summaryHelp
}

struct ArtifactsWords {
  var title = Words.Artifacts.title
  var description = Words.Artifacts.description
  var kind = Words.Artifacts.kind
  var project = Words.Artifacts.project
  var order = Words.Artifacts.sort
  var list = Words.Artifacts.list
}

struct HistoryWords {
  var title = Words.History.title
  var description = Words.History.description
  var search = Words.History.search
  var searchPlaceholder = Words.History.searchPlaceholder
  var show = Words.History.show
  var project = Words.History.project
  var list = Words.History.list
  var renameTitle = Words.Rename.conversation
  var renameLabel = Words.Rename.label
  var cancel = Words.Rename.cancel
  var save = Words.Rename.save
  var deleteBody = Words.Conversations.deleteBody
  var deleteConfirm = Words.Conversations.deleteConfirm
  var keep = Words.Conversations.keep
}

struct SettingsWords {
  var title = Words.Settings.title
  var description = Words.Settings.description
  var appearance = Words.Settings.appearance
  var theme = Words.Settings.theme
  var themeHelp = Words.Settings.themeHelp
  var mode = Words.Settings.mode
  var density = Words.Settings.density
  var densityHelp = Words.Settings.densityHelp
  var fern = Words.Settings.fern
  var tone = Words.Settings.tone
  var toneHelp = Words.Settings.toneHelp
  var length = Words.Settings.length
  var lengthHelp = Words.Settings.lengthHelp
  var reasoning = Words.Settings.reasoning
  var reasoningHelp = Words.Settings.reasoningHelp
  var instructions = Words.Settings.instructions
  var instructionsLabel = Words.Settings.instructionsLabel
  var instructionsHelp = Words.Settings.instructionsHelp
  var edit = Words.Settings.edit
  var editInstructions = Words.Settings.editInstructions
  var save = Words.Settings.save
  var discard = Words.Settings.discard
  var account = Words.Settings.account
  var signOut = Words.Settings.signOut
  var demo = Words.Settings.demo
  var kept = Words.Settings.kept
  var reset = Words.Settings.reset
  var resetButton = Words.Settings.resetButton
  var resetHelp = Words.Settings.resetHelp
  var resetTitle = Words.Settings.resetTitle
  var resetBody = Words.Settings.resetBody
  var resetConfirm = Words.Settings.resetConfirm
  var resetCancel = Words.Settings.resetCancel
}

/// A row with a meta beside its title. At the accessibility text sizes the meta takes so much of a
/// phone's width that the title breaks inside its words, so there it joins the description.
protocol MetaRow {
  var detail: String { get set }
  var meta: String { get set }
}

extension MetaRow {
  func folded(_ large: Bool) -> Self {
    guard large, !meta.isEmpty else { return self }
    var row = self
    row.detail = detail.isEmpty ? meta : "\(detail) · \(meta)"
    row.meta = ""
    return row
  }
}

extension ProjectRow: MetaRow {}
extension ArtifactRow: MetaRow {}
extension ConversationRow: MetaRow {}
