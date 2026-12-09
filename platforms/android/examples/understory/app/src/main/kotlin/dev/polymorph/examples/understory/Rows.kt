// The rows and word sets the emitted screens name in their specs (`./rows`). A
// row is already written in words: the route turns the store's records into
// them, and the screen only draws them.

package dev.polymorph.examples.understory

import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMMenuEntry

/** A project in the list: its summary, what it holds, and its acts. */
data class ProjectRow(
    val id: String,
    val name: String,
    val detail: String,
    val meta: String,
    val icon: PMIconRole,
    val menu: List<PMMenuEntry>,
    val menuLabel: String,
)

data class ArtifactRow(val id: String, val title: String, val detail: String, val meta: String, val icon: PMIconRole)

/** A conversation in History: its project, its count of messages or the line that matched, and its acts. */
data class ConversationRow(
    val id: String,
    val title: String,
    val detail: String,
    val meta: String,
    val icon: PMIconRole,
    val menu: List<PMMenuEntry>,
    val menuLabel: String,
)

data class ProjectsWords(
    val title: String = Words.Projects.TITLE,
    val create: String = Words.Projects.CREATE,
    val list: String = Words.Projects.LIST,
    val deleteBody: String = Words.Project.DELETE_BODY,
    val deleteConfirm: String = Words.Project.DELETE_CONFIRM,
    val keep: String = Words.Project.KEEP,
)

data class ProjectFormWords(
    val back: String = Words.ProjectForm.BACK,
    val name: String = Words.ProjectForm.NAME,
    val namePlaceholder: String = Words.ProjectForm.NAME_PLACEHOLDER,
    val summary: String = Words.ProjectForm.SUMMARY,
    val summaryHelp: String = Words.ProjectForm.SUMMARY_HELP,
)

data class ArtifactsWords(
    val title: String = Words.Artifacts.TITLE,
    val description: String = Words.Artifacts.DESCRIPTION,
    val kind: String = Words.Artifacts.KIND,
    val project: String = Words.Artifacts.PROJECT,
    val order: String = Words.Artifacts.SORT,
    val list: String = Words.Artifacts.LIST,
)

data class HistoryWords(
    val title: String = Words.History.TITLE,
    val description: String = Words.History.DESCRIPTION,
    val search: String = Words.History.SEARCH,
    val searchPlaceholder: String = Words.History.SEARCH_PLACEHOLDER,
    val show: String = Words.History.SHOW,
    val project: String = Words.History.PROJECT,
    val list: String = Words.History.LIST,
    val renameTitle: String = Words.Rename.CONVERSATION,
    val renameLabel: String = Words.Rename.LABEL,
    val cancel: String = Words.Rename.CANCEL,
    val save: String = Words.Rename.SAVE,
    val deleteBody: String = Words.Conversations.DELETE_BODY,
    val deleteConfirm: String = Words.Conversations.DELETE_CONFIRM,
    val keep: String = Words.Conversations.KEEP,
)

data class SettingsWords(
    val title: String = Words.Settings.TITLE,
    val description: String = Words.Settings.DESCRIPTION,
    val appearance: String = Words.Settings.APPEARANCE,
    val theme: String = Words.Settings.THEME,
    val themeHelp: String = Words.Settings.THEME_HELP,
    val mode: String = Words.Settings.MODE,
    val density: String = Words.Settings.DENSITY,
    val densityHelp: String = Words.Settings.DENSITY_HELP,
    val fern: String = Words.Settings.FERN,
    val tone: String = Words.Settings.TONE,
    val toneHelp: String = Words.Settings.TONE_HELP,
    val length: String = Words.Settings.LENGTH,
    val lengthHelp: String = Words.Settings.LENGTH_HELP,
    val reasoning: String = Words.Settings.REASONING,
    val reasoningHelp: String = Words.Settings.REASONING_HELP,
    val instructions: String = Words.Settings.INSTRUCTIONS,
    val instructionsLabel: String = Words.Settings.INSTRUCTIONS_LABEL,
    val instructionsHelp: String = Words.Settings.INSTRUCTIONS_HELP,
    val edit: String = Words.Settings.EDIT,
    val editInstructions: String = Words.Settings.EDIT_INSTRUCTIONS,
    val save: String = Words.Settings.SAVE,
    val discard: String = Words.Settings.DISCARD,
    val account: String = Words.Settings.ACCOUNT,
    val signOut: String = Words.Settings.SIGN_OUT,
    val demo: String = Words.Settings.DEMO,
    val kept: String = Words.Settings.KEPT,
    val reset: String = Words.Settings.RESET,
    val resetButton: String = Words.Settings.RESET_BUTTON,
    val resetHelp: String = Words.Settings.RESET_HELP,
    val resetTitle: String = Words.Settings.RESET_TITLE,
    val resetBody: String = Words.Settings.RESET_BODY,
    val resetConfirm: String = Words.Settings.RESET_CONFIRM,
    val resetCancel: String = Words.Settings.RESET_CANCEL,
)
