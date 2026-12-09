// The app code of each emitted screen: it builds the screen's model from the
// store and hands the store's functions to its actions. The screens themselves
// (`SignInScreen.kt`, `InvoicesScreen.kt`, `ClientsScreen.kt`,
// `AccountScreen.kt`) are written by `pnpm emit:examples`.

package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/* Sign in ------------------------------------------------------------------- */

@Composable
fun SignInRoute(app: Fennel) {
    var email by rememberSaveable { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var failure by rememberSaveable { mutableStateOf(SignInModel.Failure.None) }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var providerOpen by rememberSaveable { mutableStateOf(false) }
    var providerWorking by remember { mutableStateOf(false) }
    var resetOpen by rememberSaveable { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val emailError = if (submitted && email.isBlank()) Words.SignIn.EMAIL_MISSING else null
    val passwordError = if (submitted && password.isEmpty()) Words.SignIn.PASSWORD_MISSING else null
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            words = SignInWords(),
            failure = failure,
            email = email,
            emailError = emailError,
            password = password,
            passwordError = passwordError,
            providerOpen = providerOpen,
            providerWorking = providerWorking,
            resetOpen = resetOpen,
        ),
        actions = object : SignInActions {
            override fun onEmailChange(value: String) {
                email = value
                failure = SignInModel.Failure.None
            }

            override fun onPasswordChange(value: String) {
                password = value
                failure = SignInModel.Failure.None
            }

            override fun onSignIn() {
                submitted = true
                if (email.isBlank() || password.isEmpty()) return
                failure = when (app.store.signIn(email, password)) {
                    SignInResult.Ok -> {
                        app.enter()
                        app.notify(Words.SignIn.welcome(app.store.me?.name.orEmpty()))
                        SignInModel.Failure.None
                    }
                    SignInResult.Wrong -> SignInModel.Failure.Wrong
                    SignInResult.ProviderOnly -> SignInModel.Failure.Provider
                }
            }

            override fun onBack() {
                app.router.resetEntry()
            }

            override fun onForgot(href: String) = app.router.enter(Entry.Reset)

            override fun onSignUp(href: String) = app.router.enter(Entry.SignUp)

            override fun onProviderAsk() {
                providerOpen = true
            }

            override fun onProviderOpenChange(open: Boolean) {
                providerOpen = open
            }

            override fun onProviderCancel() {
                providerOpen = false
            }

            override fun onProvider() {
                providerWorking = true
                scope.launch {
                    delay(WORK_MILLIS)
                    app.store.signInWithProvider(null)
                    providerWorking = false
                    providerOpen = false
                    app.enter()
                }
            }

            override fun onDemo() {
                app.signInAs(Seeds.DEMO_ID)
                app.notify(Words.SignIn.welcome(app.store.me?.name.orEmpty()))
            }

            override fun onResetAsk() {
                resetOpen = true
            }

            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }

            override fun onReset() {
                resetOpen = false
                email = ""
                password = ""
                failure = SignInModel.Failure.None
                app.resetDemo(Words.SignIn.RESET_DONE)
            }
        },
    )
}

/* Lists ---------------------------------------------------------------------- */

/** Rows a list page shows at once. */
const val PAGE_SIZE = 15

private fun pageCount(size: Int) = maxOf(1, (size + PAGE_SIZE - 1) / PAGE_SIZE)

private fun <T> pageOf(items: List<T>, page: Int): List<T> = items.drop((page - 1) * PAGE_SIZE).take(PAGE_SIZE)

private fun count(shown: Int, total: Int) = PMFilterResultCount(shown = shown.toDouble(), total = total.toDouble())

/** A list's empty state: nothing matches the filters, with a way to clear them, or nothing exists yet, with a way to start. */
private fun emptyState(filtered: Boolean, emptyTitle: String, emptyBody: String, clear: String, noneTitle: String, noneBody: String, icon: PMIconRole, start: String, onClear: () -> Unit, onStart: () -> Unit) =
    if (filtered) {
        PMEmptyStateProps(
            title = emptyTitle,
            description = emptyBody,
            icon = PMIconRole.Search,
            action = { PMButton(label = clear, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Clear, onClick = onClear) },
        )
    } else {
        PMEmptyStateProps(
            title = noneTitle,
            description = noneBody,
            icon = icon,
            action = { PMButton(label = start, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Add, onClick = onStart) },
        )
    }

/* Invoices ------------------------------------------------------------------- */

@Composable
fun InvoicesRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val filter by app.invoiceFilter.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val account = state.me ?: return
    val empty = heldEmpty(app)
    val today = app.store.today
    val all = if (empty) emptyList() else account.invoices.sortedWith(compareByDescending<Invoice> { it.issued }.thenByDescending { it.number })
    val shown = all.filter { invoice ->
        val client = account.client(invoice.clientId)
        Invoices.matches(invoice, client, filter.query) &&
            (filter.state == InvoiceFilter.ALL || Invoices.stateOf(invoice, today).id == filter.state) &&
            (filter.client == InvoiceFilter.ALL || invoice.clientId == filter.client)
    }
    var page by rememberSaveable(filter) { mutableIntStateOf(1) }
    val pages = pageCount(shown.size)
    val set = { change: (InvoiceFilter) -> InvoiceFilter -> app.invoiceFilter.value = change(app.invoiceFilter.value) }
    val outstanding = account.invoices.filter { it.status == InvoiceStatus.Sent }.sumOf { Invoices.totalOf(it) }
    InvoicesScreen(
        model = InvoicesModel(
            loadStatus = loadStatus(app, "invoices", empty = shown.isEmpty()),
            words = InvoicesWords(),
            title = Words.InvoiceList.TITLE,
            description = Words.InvoiceList.description(all.size, account.money(outstanding, whole = true)),
            refreshing = refreshing,
            emptyState = emptyState(
                filter.active && all.isNotEmpty(),
                Words.InvoiceList.EMPTY_TITLE,
                Words.InvoiceList.EMPTY_BODY,
                Words.InvoiceList.CLEAR,
                Words.InvoiceList.NONE_TITLE,
                Words.InvoiceList.NONE_BODY,
                PMIconRole.Document,
                Words.InvoiceList.NEW,
                { app.invoiceFilter.value = InvoiceFilter() },
                { newInvoice(app) },
            ),
            isFiltered = filter.active,
            resultCount = count(shown.size, all.size),
            query = filter.query,
            page = page.coerceAtMost(pages).toDouble(),
            pageCount = pages.toDouble(),
            paged = pages > 1,
            status = filter.state,
            statusOptions = listOf(option(InvoiceFilter.ALL, Words.Shell.ANY_STATUS)) + InvoiceState.entries.map { option(it.id, Words.STATUS.getValue(it)) },
            client = filter.client,
            clientOptions = listOf(option(InvoiceFilter.ALL, Words.InvoiceList.ALL_CLIENTS)) + account.clients.sortedBy { it.name }.map { option(it.id, it.name) },
            invoices = pageOf(shown, page.coerceAtMost(pages)).map { invoiceRow(account, it, today) },
        ),
        actions = object : InvoicesActions {
            override fun onRetry() = app.loads.retry("invoices")
            override fun onRefresh() = app.refresh { app.notify(Words.Home.REFRESHED) }
            override fun onClear() = set { InvoiceFilter() }
            override fun onQueryChange(value: String) = set { it.copy(query = value) }
            override fun onPageChange(page: Double) {
                page.toInt().also { next -> if (next in 1..pages) setPage(next) }
            }
            private fun setPage(next: Int) {
                page = next
            }
            override fun onNew() = newInvoice(app)
            override fun onStatusChange(value: String?) = set { it.copy(state = value ?: InvoiceFilter.ALL) }
            override fun onClientChange(value: String?) = set { it.copy(client = value ?: InvoiceFilter.ALL) }
            override fun onOpen(invoiceId: String) = app.router.open(Destination.InvoiceView(invoiceId))
        },
    )
}

fun invoiceRow(account: Account, invoice: Invoice, today: java.time.LocalDate): InvoiceRow {
    val state = Invoices.stateOf(invoice, today)
    val due = when (state) {
        InvoiceState.Paid -> invoice.paidAt?.let { "${Words.Invoice.PAID_ON} ${Dates.day(it)}" } ?: Words.Invoice.PAID_ON
        InvoiceState.Overdue -> Words.Home.late(Invoices.daysLate(invoice, today))
        else -> "${Words.Invoice.DUE} ${Dates.day(invoice.due)}"
    }
    return InvoiceRow(
        id = invoice.id,
        client = account.client(invoice.clientId)?.name.orEmpty(),
        detail = "${invoice.number} · $due",
        total = account.money(Invoices.totalOf(invoice)),
        status = Words.STATUS.getValue(state),
        statusTone = stateTone(state),
    )
}

/* Clients ------------------------------------------------------------------- */

@Composable
fun ClientsRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val query by app.clientQuery.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val account = state.me ?: return
    val empty = heldEmpty(app)
    val today = app.store.today
    val totals = if (empty) emptyList() else Invoices.clientTotals(account).sortedBy { it.client.name.lowercase() }
    val words = query.trim().lowercase()
    val shown = totals.filter { (client) ->
        words.isEmpty() || listOf(client.name, client.contact, client.city).joinToString(" ").lowercase().contains(words)
    }
    var page by rememberSaveable(query) { mutableIntStateOf(1) }
    val pages = pageCount(shown.size)
    ClientsScreen(
        model = ClientsModel(
            loadStatus = loadStatus(app, "clients", empty = shown.isEmpty()),
            words = ClientsWords(),
            title = Words.ClientList.TITLE,
            description = Words.ClientList.description(totals.size),
            refreshing = refreshing,
            emptyState = emptyState(
                words.isNotEmpty() && totals.isNotEmpty(),
                Words.ClientList.EMPTY_TITLE,
                Words.ClientList.EMPTY_BODY,
                Words.ClientList.CLEAR,
                Words.ClientList.NONE_TITLE,
                Words.ClientList.NONE_BODY,
                PMIconRole.Team,
                Words.ClientList.NEW,
                { app.clientQuery.value = "" },
                { newClient(app) },
            ),
            isFiltered = words.isNotEmpty(),
            resultCount = count(shown.size, totals.size),
            query = query,
            page = page.coerceAtMost(pages).toDouble(),
            pageCount = pages.toDouble(),
            paged = pages > 1,
            clients = pageOf(shown, page.coerceAtMost(pages)).map { each ->
                val client = each.client
                ClientRow(
                    id = client.id,
                    name = client.name,
                    detail = listOf(client.contact, client.city).filter { it.isNotBlank() }.joinToString(" · ").ifEmpty { client.email },
                    outstanding = account.money(each.outstanding, whole = true),
                    trend = Invoices.clientTrend(account, client.id, today),
                    trendLabel = Words.ClientList.trend(client.name),
                )
            },
        ),
        actions = object : ClientsActions {
            override fun onRetry() = app.loads.retry("clients")
            override fun onRefresh() = app.refresh { app.notify(Words.Home.REFRESHED) }
            override fun onClear() {
                app.clientQuery.value = ""
            }
            override fun onQueryChange(value: String) {
                app.clientQuery.value = value
            }
            override fun onPageChange(page: Double) {
                if (page.toInt() in 1..pages) setPage(page.toInt())
            }
            private fun setPage(next: Int) {
                page = next
            }
            override fun onNew() = newClient(app)
            override fun onOpen(clientId: String) = app.router.open(Destination.ClientEdit(clientId))
        },
    )
}

/** Opens a new client, or says Starter's three are used. */
fun newClient(app: Fennel) {
    if (app.store.clientRefusal() != null) {
        app.notify(Words.ClientList.LIMIT, Words.Home.UPGRADE) { app.router.show(Tab.Account, Destination.Plans) }
        return
    }
    app.router.show(Tab.Clients, Destination.ClientEdit(null))
}
