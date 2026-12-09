// The rows and word sets the emitted screens name in their specs (`./rows`).
// A row is already written in words: the route turns the store's records into
// them, and the screen only draws them.

package dev.polymorph.examples.brindle

import dev.polymorph.ui.PMIconRole

/** A page, a draft or a change in a list: its id, what it is called, and a line or two about it. */
data class PageRow(val id: String, val title: String, val detail: String, val meta: String? = null)

data class SpaceRow(val id: String, val name: String, val detail: String, val icon: PMIconRole, val meta: String? = null)

data class PersonRow(val id: String, val name: String, val detail: String, val meta: String? = null)

data class TemplateRow(val id: String, val name: String, val summary: String, val icon: PMIconRole, val outline: String, val useLabel: String)

data class MoreWords(
    val title: String = Words.More.TITLE,
    val description: String = Words.More.DESCRIPTION,
    val list: String = Words.More.LIST,
    val profile: String = Words.More.PROFILE,
    val people: String = Words.More.PEOPLE,
    val peopleNote: String = Words.More.PEOPLE_NOTE,
    val templates: String = Words.More.TEMPLATES,
    val templatesNote: String = Words.More.TEMPLATES_NOTE,
    val archive: String = Words.More.ARCHIVE,
    val help: String = Words.More.HELP,
    val helpNote: String = Words.More.HELP_NOTE,
    val settings: String = Words.More.SETTINGS,
    val settingsNote: String = Words.More.SETTINGS_NOTE,
    val signOut: String = Words.More.SIGN_OUT,
    val signOutTitle: String = Words.More.SIGN_OUT_TITLE,
    val signOutBody: String = Words.More.SIGN_OUT_BODY,
    val signOutCancel: String = Words.More.SIGN_OUT_CANCEL,
)

data class ChangesWords(
    val title: String = Words.Changes.TITLE,
    val description: String = Words.Changes.DESCRIPTION,
    val kind: String = Words.Changes.KIND,
    val space: String = Words.Changes.SPACE,
    val person: String = Words.Changes.PERSON,
    val list: String = Words.Changes.LIST,
    val pages: String = Words.Changes.PAGES,
)

data class PeopleWords(
    val title: String = Words.People.TITLE,
    val description: String = Words.People.DESCRIPTION,
    val list: String = Words.People.LIST,
    val search: String = Words.People.SEARCH,
    val searchPlaceholder: String = Words.People.SEARCH_PLACEHOLDER,
    val team: String = Words.People.TEAM,
)

data class TemplatesWords(
    val title: String = Words.Templates.TITLE,
    val description: String = Words.Templates.DESCRIPTION,
    val blank: String = Words.Templates.BLANK,
    val use: String = Words.Templates.USE,
)

data class NewPageWords(
    val title: String = Words.New.TITLE,
    val description: String = Words.New.DESCRIPTION,
    val titleField: String = Words.New.TITLE_FIELD,
    val titlePlaceholder: String = Words.New.TITLE_PLACEHOLDER,
    val template: String = Words.New.TEMPLATE,
    val space: String = Words.New.SPACE,
    val parent: String = Words.New.PARENT,
    val parentHelp: String = Words.New.PARENT_HELP,
    val top: String = Words.New.TOP,
    val submit: String = Words.New.SUBMIT,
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
    val start: String = Words.Settings.START,
    val startPage: String = Words.Settings.START_PAGE,
    val startHelp: String = Words.Settings.START_HELP,
    val homeSpace: String = Words.Settings.HOME_SPACE,
    val homeSpaceHelp: String = Words.Settings.HOME_SPACE_HELP,
    val reading: String = Words.Settings.READING,
    val textSize: String = Words.Settings.TEXT_SIZE,
    val textSizeHelp: String = Words.Settings.TEXT_SIZE_HELP,
    val contents: String = Words.Settings.CONTENTS,
    val contentsHelp: String = Words.Settings.CONTENTS_HELP,
    val review: String = Words.Settings.REVIEW,
    val reviewHelp: String = Words.Settings.REVIEW_HELP,
    val comments: String = Words.Settings.COMMENTS,
    val resolved: String = Words.Settings.RESOLVED,
    val resolvedHelp: String = Words.Settings.RESOLVED_HELP,
    val followEdit: String = Words.Settings.FOLLOW_EDIT,
    val followEditHelp: String = Words.Settings.FOLLOW_EDIT_HELP,
    val followComment: String = Words.Settings.FOLLOW_COMMENT,
    val followCommentHelp: String = Words.Settings.FOLLOW_COMMENT_HELP,
    val data: String = Words.Settings.DATA,
    val kept: String = Words.Settings.KEPT,
    val searches: String = Words.Settings.SEARCHES,
    val clearSearches: String = Words.Settings.CLEAR_SEARCHES,
    val reset: String = Words.Settings.RESET,
    val resetHelp: String = Words.Settings.RESET_HELP,
    val resetTitle: String = Words.Settings.RESET_TITLE,
    val resetBody: String = Words.Settings.RESET_BODY,
    val resetConfirm: String = Words.Settings.RESET_CONFIRM,
    val resetCancel: String = Words.Settings.RESET_CANCEL,
    val account: String = Words.Settings.ACCOUNT,
    val signOut: String = Words.Settings.SIGN_OUT,
    val signOutTitle: String = Words.More.SIGN_OUT_TITLE,
    val signOutBody: String = Words.More.SIGN_OUT_BODY,
    val signOutCancel: String = Words.More.SIGN_OUT_CANCEL,
)
