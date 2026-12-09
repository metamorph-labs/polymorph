// The rows and word sets the emitted screens name in their specs (`./rows`).
// A row is already written in words: the route turns the studio's records into
// them, and the screen only draws them.

package dev.polymorph.examples.fernlight

/** An episode as a row of the list: its number, title, state and the lines a phone shows under it. */
data class EpisodeRow(
    val id: String,
    val number: String,
    val title: String,
    val state: String,
    val length: String,
    val release: String,
    val plays: String,
    val ready: String,
)

data class AlbumRow(val id: String, val name: String, val description: String, val count: String, val cover: String, val coverAlt: String)

data class TeamRow(val id: String, val name: String, val detail: String)

data class EpisodesWords(
    val title: String = Words.Episodes.TITLE,
    val description: String = Words.Episodes.DESCRIPTION,
    val new: String = Words.Episodes.NEW,
    val search: String = Words.Episodes.SEARCH,
    val searchLabel: String = Words.Episodes.SEARCH_LABEL,
    val state: String = Words.Episodes.STATE_LABEL,
    val sort: String = Words.Episodes.SORT,
    val table: String = Words.Episodes.TABLE,
)

data class NewEpisodeWords(
    val title: String = Words.NewEpisode.TITLE,
    val description: String = Words.NewEpisode.DESCRIPTION,
    val name: String = Words.NewEpisode.NAME,
    val namePlaceholder: String = Words.NewEpisode.NAME_PLACEHOLDER,
    val number: String = Words.NewEpisode.NUMBER,
    val summary: String = Words.NewEpisode.SUMMARY,
    val summaryHelp: String = Words.NewEpisode.SUMMARY_HELP,
    val host: String = Words.NewEpisode.HOST,
    val hostPlaceholder: String = Words.NewEpisode.HOST_PLACEHOLDER,
    val hostEmpty: String = Words.NewEpisode.HOST_EMPTY,
    val guests: String = Words.NewEpisode.GUESTS,
    val guestsHelp: String = Words.NewEpisode.GUESTS_HELP,
    val guestPlaceholder: String = Words.NewEpisode.GUEST_PLACEHOLDER,
    val submit: String = Words.NewEpisode.SUBMIT,
)

data class AlbumsWords(
    val title: String = Words.Albums.TITLE,
    val description: String = Words.Albums.DESCRIPTION,
    val list: String = Words.Albums.LIST,
    val new: String = Words.Albums.NEW,
)

data class SettingsWords(
    val title: String = Words.Settings.TITLE,
    val description: String = Words.Settings.DESCRIPTION,
    val look: String = Words.Settings.LOOK,
    val theme: String = Words.Settings.THEME,
    val themeHelp: String = Words.Settings.THEME_HELP,
    val mode: String = Words.Settings.MODE,
    val density: String = Words.Settings.DENSITY,
    val densityHelp: String = Words.Settings.DENSITY_HELP,
    val library: String = Words.Settings.LIBRARY,
    val pageSize: String = Words.Settings.PAGE_SIZE,
    val pageSizeHelp: String = Words.Settings.PAGE_SIZE_HELP,
    val maxSize: String = Words.Settings.MAX_SIZE,
    val maxSizeHelp: String = Words.Settings.MAX_SIZE_HELP,
    val confirmDelete: String = Words.Settings.CONFIRM_DELETE,
    val confirmDeleteHelp: String = Words.Settings.CONFIRM_DELETE_HELP,
    val editor: String = Words.Settings.EDITOR,
    val ratio: String = Words.Settings.RATIO,
    val ratioHelp: String = Words.Settings.RATIO_HELP,
    val exportSize: String = Words.Settings.EXPORT_SIZE,
    val exportSizeHelp: String = Words.Settings.EXPORT_SIZE_HELP,
    val show: String = Words.Settings.SHOW,
    val follow: String = Words.Settings.FOLLOW,
    val followHelp: String = Words.Settings.FOLLOW_HELP,
    val team: String = Words.Settings.TEAM,
    val data: String = Words.Settings.DATA,
    val storage: String = Words.Settings.STORAGE,
    val storageAbout: String = Words.Settings.STORAGE_ABOUT,
    val storageLabel: String = Words.Settings.STORAGE_LABEL,
    val clear: String = Words.Settings.CLEAR,
    val clearHelp: String = Words.Settings.CLEAR_HELP,
    val clearButton: String = Words.Settings.CLEAR_BUTTON,
    val clearTitle: String = Words.Settings.CLEAR_TITLE,
    val clearBody: String = Words.Settings.CLEAR_BODY,
    val reset: String = Words.Settings.RESET,
    val resetHelp: String = Words.Settings.RESET_HELP,
    val resetButton: String = Words.Settings.RESET_BUTTON,
    val resetTitle: String = Words.Settings.RESET_TITLE,
    val resetBody: String = Words.Settings.RESET_BODY,
    val resetConfirm: String = Words.Settings.RESET_CONFIRM,
    val resetCancel: String = Words.Settings.RESET_CANCEL,
    val account: String = Words.Settings.ACCOUNT,
    val signOut: String = Words.Settings.SIGN_OUT,
    val signOutTitle: String = Words.Settings.SIGN_OUT_TITLE,
    val signOutBody: String = Words.Settings.SIGN_OUT_BODY,
    val signOutKeep: String = Words.Settings.SIGN_OUT_KEEP,
)
