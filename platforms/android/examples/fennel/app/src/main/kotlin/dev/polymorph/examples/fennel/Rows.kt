// The rows and word sets the emitted screens name in their specs (`./rows`).
// A row is already written in words: the route turns the store's records into
// them, and the screen only draws them.

package dev.polymorph.examples.fennel

import dev.polymorph.ui.PMBadgeTone

data class SignInWords(
    val title: String = Words.SignIn.TITLE,
    val description: String = Words.SignIn.DESCRIPTION,
    val back: String = Words.Shell.BACK,
    val none: String = Words.SignIn.NONE,
    val signUp: String = Words.SignIn.SIGN_UP,
    val wrongTitle: String = Words.SignIn.WRONG_TITLE,
    val wrongBody: String = Words.SignIn.WRONG_BODY,
    val providerTitle: String = Words.SignIn.PROVIDER_TITLE,
    val providerBody: String = Words.SignIn.PROVIDER_BODY,
    val email: String = Words.SignIn.EMAIL,
    val password: String = Words.SignIn.PASSWORD,
    val forgot: String = Words.SignIn.FORGOT,
    val showPassword: String = Words.Password.SHOW,
    val submit: String = Words.SignIn.SUBMIT,
    val or: String = Words.OR,
    val provider: String = Words.Provider.LABEL,
    val demoTitle: String = Words.SignIn.DEMO_TITLE,
    val demoBody: String = Words.SignIn.DEMO_BODY,
    val demoAction: String = Words.SignIn.DEMO_ACTION,
    val resetTrigger: String = Words.SignIn.RESET_TRIGGER,
    val providerSheetTitle: String = Words.Provider.TITLE,
    val providerSheetBody: String = Words.Provider.DESCRIPTION,
    val providerCancel: String = Words.Provider.CANCEL,
    val providerContinue: String = Words.Provider.asPerson(Words.Provider.NAME, Words.Provider.EMAIL),
    val resetTitle: String = Words.SignIn.RESET_TITLE,
    val resetBody: String = Words.SignIn.RESET_BODY,
    val resetConfirm: String = Words.SignIn.RESET_CONFIRM,
    val cancel: String = Words.Invoice.CANCEL,
)

data class InvoicesWords(
    val new: String = Words.InvoiceList.NEW,
    val refresh: String = Words.InvoiceList.REFRESH,
    val search: String = Words.InvoiceList.SEARCH,
    val searchPlaceholder: String = Words.InvoiceList.SEARCH_PLACEHOLDER,
    val status: String = Words.InvoiceList.STATUS,
    val client: String = Words.InvoiceList.CLIENT,
    val list: String = Words.InvoiceList.TABLE,
    val pages: String = Words.Shell.PAGES,
)

/** One invoice as a list row: the client, its number and due day, its total and its status. */
data class InvoiceRow(
    val id: String,
    val client: String,
    val detail: String,
    val total: String,
    val status: String,
    val statusTone: PMBadgeTone,
)

data class ClientsWords(
    val new: String = Words.ClientList.NEW,
    val refresh: String = Words.InvoiceList.REFRESH,
    val search: String = Words.ClientList.SEARCH,
    val searchPlaceholder: String = Words.ClientList.SEARCH_PLACEHOLDER,
    val list: String = Words.ClientList.TABLE,
    val pages: String = Words.Shell.PAGES,
)

/** One client as a list row: the name, contact and city, what is owed, and six months of invoicing. */
data class ClientRow(
    val id: String,
    val name: String,
    val detail: String,
    val outstanding: String,
    val trend: List<Double>,
    val trendLabel: String,
)
