// The words a phone needs that the web's words do not have, and the web's sentences that name a
// browser, said for a phone. Everything else a person reads is in `Words`.

package dev.polymorph.examples.tidemark

object AppWords {
    const val SIGN_IN_DESCRIPTION =
        "Pick who you are today. Nothing leaves this phone, and nothing here is a real account."
    const val SETTINGS_DESCRIPTION = "Every change applies at once and is kept on this phone."
    const val SIGN_OUT_HELP = "Your reports stay on this phone."
    const val SIGN_OUT_TITLE = "Sign out of Tidemark?"
    const val SIGN_OUT_BODY = "Your reports, segments and settings stay on this phone for the next person who signs in."
    const val LOADING = "Getting Ferrule's events ready"
    const val SEARCH = "Search"
    const val SEARCH_TITLE = "Search"
    const val SEARCH_DESCRIPTION = "Find a report, a segment, an account or a page."
    const val SEARCH_NONE = "Nothing found"
    const val ACCOUNT_MENU = "Account and settings"
    const val BACK = "Back"

    /** A page's way back, named apart from the tab of the same name, which a screen reader would read alike. */
    fun backTo(place: String) = "Back to ${place.lowercase()}"
    const val LOAD_FAILED = "This page could not load. Nothing you saved is lost."
    const val SHARE_CSV = "Share as CSV"
    const val SHARE_TITLE = "Share the table"
    const val TABLE_COPIED = "Table copied. Paste it into a spreadsheet."
    const val DEFINITION_COPIED = "Definition copied."
    const val COPY_DEFINITION = "Copy the definition"
    const val COPY_TABLE = "Copy the table"
    const val PIN_ORDER = "Pinned reports"
    const val NEW_REPORT_TITLE = "What do you want to know?"
    const val NEW_REPORT_DESCRIPTION = "Pick the kind of report. You can change everything about it before you save."
    const val CLOSE = "Close"
    const val PAIRING = "Theme"
    const val PAIRING_HELP = "A design system and the palette it wears."
}
