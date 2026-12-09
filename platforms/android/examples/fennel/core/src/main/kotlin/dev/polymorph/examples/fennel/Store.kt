// Everything a person changes: the accounts with their clients and invoices, who
// is signed in, the code on its way, and the look. It starts from the seed, is
// written to storage after every change and read at the next launch. The acts are
// the web app's reducer and screens (`apps/landing/src/state/store.tsx`,
// `src/product/acts.ts`), so the same act has the same result on both.

package dev.polymorph.examples.fennel

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** Where the stored state is kept: a file on the phone, or nothing in a test. */
interface Storage {
    fun read(): String?

    fun write(text: String)
}

/** A record taken away, with its place, so an undo puts it back where it was. */
data class Removed<T>(val item: T, val index: Int)

enum class SignInResult { Ok, Wrong, ProviderOnly }

enum class ResetStart { Sent, Unknown, ProviderOnly }

enum class PasswordChange { Ok, Wrong, Same }

/** Why a new invoice or client is refused: the plan's limit. */
enum class Refusal { InvoiceLimit, ClientLimit }

class Store(
    val seed: Seed,
    private val storage: Storage?,
    private val clock: () -> Instant = Instant::now,
    val zone: ZoneId = ZoneId.systemDefault(),
    private val random: () -> Double = Math::random,
) {
    private val mutable = MutableStateFlow(storage?.read()?.let(Codec::decode) ?: seed.stored())
    val state: StateFlow<Stored> = mutable.asStateFlow()

    val content: Content get() = seed.content

    val now: Instant get() = clock()

    val today: LocalDate get() = LocalDate.ofInstant(clock(), zone)

    val me: Account? get() = mutable.value.me

    private fun set(next: Stored) {
        if (next == mutable.value) return
        mutable.value = next
        storage?.write(Codec.encode(next))
    }

    private fun update(change: (Stored) -> Stored) = set(change(mutable.value))

    /** Changes the account signed in. Nothing happens when nobody is. */
    fun patch(change: (Account) -> Account) = update { state ->
        state.copy(accounts = state.accounts.map { if (it.id == state.session) change(it) else it })
    }

    fun id(prefix: String): String {
        val stamp = clock().toEpochMilli().toString(36)
        val tail = (random() * 1296).toInt().toString(36).padStart(2, '0')
        return "$prefix-$stamp$tail"
    }

    /* The look ---------------------------------------------------------------- */

    fun setLook(change: (Look) -> Look) = update { it.copy(look = change(it.look)) }

    fun setPeriod(period: Period) = update { it.copy(period = period) }

    /* Making an account ---------------------------------------------------------- */

    enum class Field { Name, Email, Password, Terms }

    /** What is wrong with a sign-up, by field, in the words the field shows. */
    fun signUpFaults(name: String, email: String, password: String, terms: Boolean): Map<Field, String> {
        val words = Words.SignUp
        val faults = linkedMapOf<Field, String>()
        if (name.isBlank()) faults[Field.Name] = words.NAME_MISSING
        when {
            email.isBlank() -> faults[Field.Email] = words.EMAIL_MISSING
            !Checks.isEmail(email) -> faults[Field.Email] = words.EMAIL_INVALID
            mutable.value.byEmail(Checks.normalEmail(email))?.verified == true -> faults[Field.Email] = words.EMAIL_TAKEN
        }
        when {
            password.isEmpty() -> faults[Field.Password] = words.PASSWORD_MISSING
            password.length < Passwords.MIN_LENGTH -> faults[Field.Password] = words.PASSWORD_SHORT
            Passwords.strengthOf(password).score < 2 -> faults[Field.Password] = words.PASSWORD_WEAK
        }
        if (!terms) faults[Field.Terms] = words.TERMS_MISSING
        return faults
    }

    private fun newAccount(id: String, name: String, email: String, secret: String?, provider: String?, verified: Boolean, wanted: PlanId?): Account = Account(
        id = id,
        name = name,
        email = email,
        role = "",
        secret = secret,
        provider = provider,
        verified = verified,
        createdAt = clock(),
        business = Business(name = "", kind = BusinessKind.Freelancer, country = "PT", currency = Currency.EUR, terms = 30),
        setup = Setup(step = 0, finished = false, pendingPlan = wanted?.takeIf { it != PlanId.Free }),
        plan = PlanId.Free,
        period = Period.Monthly,
        receipts = emptyList(),
        invites = emptyList(),
        tour = TourState.New,
        reminders = true,
        weeklySummary = true,
        tasksHidden = false,
        clients = emptyList(),
        invoices = emptyList(),
    )

    /**
     * Makes an unconfirmed account and the code that confirms it. An address signed up again before it
     * was confirmed replaces the unconfirmed account.
     */
    fun signUp(name: String, email: String, password: String, wanted: PlanId?): Account {
        val account = newAccount(id("acct"), name.trim(), Checks.normalEmail(email), Passwords.digest(password), null, false, wanted)
        update { state ->
            state.copy(
                accounts = state.accounts.filter { it.email != account.email || it.verified } + account,
                pending = Pending(Purpose.Verify, account.id, Checks.codeFrom(random()), clock()),
            )
        }
        return account
    }

    /** Confirms the account the code was sent for, and signs it in. A wrong code changes nothing. */
    fun verify(code: String): Boolean {
        val pending = mutable.value.pending?.takeIf { it.purpose == Purpose.Verify } ?: return false
        if (code != pending.code) return false
        update { state ->
            state.copy(
                accounts = state.accounts.map { if (it.id == pending.accountId) it.copy(verified = true) else it },
                session = pending.accountId,
                pending = null,
            )
        }
        return true
    }

    /** A new code in place of the old one. */
    fun resend() = update { state ->
        state.copy(pending = state.pending?.copy(code = Checks.codeFrom(random()), sentAt = clock()))
    }

    fun dropPending() = update { it.copy(pending = null) }

    /** The stand-in provider's sign-in: Robin Vale, made the first time and signed in after. */
    fun signInWithProvider(wanted: PlanId?): Account {
        val email = Words.Provider.EMAIL
        val held = mutable.value.byEmail(email)
        if (held != null) {
            update { it.copy(session = held.id, pending = null) }
            return held
        }
        val account = newAccount(PROVIDER_ID, Words.Provider.NAME, email, null, "google", true, wanted)
        update { it.copy(accounts = it.accounts + account, session = account.id, pending = null) }
        return account
    }

    fun signIn(email: String, password: String): SignInResult {
        val account = mutable.value.byEmail(Checks.normalEmail(email))?.takeIf { it.verified } ?: return SignInResult.Wrong
        if (account.secret == null) return SignInResult.ProviderOnly
        if (account.secret != Passwords.digest(password)) return SignInResult.Wrong
        update { it.copy(session = account.id, pending = null) }
        return SignInResult.Ok
    }

    /** Signs in as an account without its password, as "Sign in as Marta" and a launch option do. */
    fun signInAs(accountId: String) = update { state ->
        if (state.accounts.none { it.id == accountId }) state else state.copy(session = accountId, pending = null)
    }

    fun signOut() = update { it.copy(session = null, pending = null) }

    /* A new password ------------------------------------------------------------------ */

    fun startReset(email: String): ResetStart {
        val account = mutable.value.byEmail(Checks.normalEmail(email))?.takeIf { it.verified } ?: return ResetStart.Unknown
        if (account.secret == null) return ResetStart.ProviderOnly
        update { it.copy(pending = Pending(Purpose.Reset, account.id, Checks.codeFrom(random()), clock())) }
        return ResetStart.Sent
    }

    /** The address the reset code went to, or null. */
    fun resetEmail(): String? {
        val pending = mutable.value.pending?.takeIf { it.purpose == Purpose.Reset } ?: return null
        return mutable.value.accounts.firstOrNull { it.id == pending.accountId }?.email
    }

    /** Sets the new password when the code is right, and signs the account in. */
    fun finishReset(code: String, password: String): Boolean {
        val pending = mutable.value.pending?.takeIf { it.purpose == Purpose.Reset } ?: return false
        if (code != pending.code) return false
        update { state ->
            state.copy(
                accounts = state.accounts.map { if (it.id == pending.accountId) it.copy(secret = Passwords.digest(password)) else it },
                session = pending.accountId,
                pending = null,
            )
        }
        return true
    }

    /** Changes the password of the account signed in. A provider account adds one without a current one. */
    fun changePassword(current: String, next: String): PasswordChange {
        val account = me ?: return PasswordChange.Wrong
        val secret = account.secret
        if (secret != null && secret != Passwords.digest(current)) return PasswordChange.Wrong
        if (secret == Passwords.digest(next)) return PasswordChange.Same
        patch { it.copy(secret = Passwords.digest(next)) }
        return PasswordChange.Ok
    }

    /** Back to the seed: every account made on this phone goes, and nobody is signed in. The look stays. */
    fun resetDemo() = update { state -> seed.stored(state.look).copy(period = state.period) }

    /** Removes the account signed in with everything in it. */
    fun deleteAccount() = update { state ->
        state.copy(accounts = state.accounts.filter { it.id != state.session }, session = null, pending = null)
    }

    /* Setup -------------------------------------------------------------------------- */

    private fun reach(account: Account, step: Int, finished: Boolean = account.setup.finished): Setup =
        account.setup.copy(step = maxOf(account.setup.step, step), finished = finished)

    fun reachStep(step: Int) = patch { it.copy(setup = reach(it, step)) }

    fun saveYou(name: String, role: String) = patch { it.copy(name = name.trim(), role = role.trim(), setup = reach(it, 1)) }

    fun saveBusiness(business: Business) = patch { it.copy(business = business.copy(name = business.name.trim()), setup = reach(it, 2)) }

    /** The draft the setup's third step writes, made once and changed after. */
    fun saveFirstInvoice(clientName: String, work: String, amount: Double) {
        val account = me ?: return
        val first = account.invoice(FIRST_INVOICE_ID)
        val held = account.client(first?.clientId)
        val client = (held ?: Client(id("cl"), "", "", "", "")).copy(name = clientName.trim())
        val day = today
        val invoice = Invoice(
            id = FIRST_INVOICE_ID,
            number = first?.number ?: Invoices.nextNumber(account.invoices, day),
            clientId = client.id,
            issued = first?.issued ?: day,
            due = first?.due ?: day.plusDays(account.business.terms.toLong()),
            lines = listOf(Line(work.trim(), 1.0, amount)),
            note = first?.note ?: "",
            status = first?.status ?: InvoiceStatus.Draft,
            sentAt = first?.sentAt,
            paidAt = first?.paidAt,
            events = first?.events ?: listOf(InvoiceEvent(clock(), EventKind.Created)),
        )
        patch {
            it.copy(
                clients = upsert(it.clients, client) { c -> c.id },
                invoices = upsert(it.invoices, invoice) { i -> i.id },
                setup = reach(it, 3),
            )
        }
    }

    fun saveInvites(invites: List<String>, step: Int? = 4) = patch { it.copy(invites = invites, setup = if (step == null) it.setup else reach(it, step)) }

    fun finishSetup() = patch { it.copy(setup = Setup(step = SETUP_LAST, finished = true, pendingPlan = null)) }

    /* Plans -------------------------------------------------------------------------- */

    /** Starts a plan. The first paid plan starts with 30 days at no charge, so its receipt is for nothing. */
    fun changePlan(plan: PlanId, period: Period) {
        val account = me ?: return
        val receipt = Billing.receiptFor(content.plan(plan), period, clock(), id("rc"), Billing.hasTrial(account))
        patch {
            it.copy(
                plan = plan,
                period = if (plan == PlanId.Free) Period.Monthly else period,
                receipts = if (receipt == null) it.receipts else it.receipts + receipt,
                setup = it.setup.copy(pendingPlan = null),
            )
        }
    }

    /* Invoices ---------------------------------------------------------------------- */

    /** Why the account cannot write another invoice now, or null. */
    fun invoiceRefusal(): Refusal? {
        val account = me ?: return null
        val allowance = Invoices.allowance(account, content.plan(account.plan), clock(), zone) ?: return null
        return if (allowance.used >= allowance.limit) Refusal.InvoiceLimit else null
    }

    /** Why the account cannot add another client now, or null. Starter allows three. */
    fun clientRefusal(): Refusal? {
        val account = me ?: return null
        return if (account.plan == PlanId.Free && account.clients.size >= STARTER_CLIENTS) Refusal.ClientLimit else null
    }

    /** The client of that name, made when there is none. */
    fun clientNamed(name: String): Client {
        val account = me ?: error("Nobody is signed in")
        account.clients.firstOrNull { it.name.equals(name.trim(), ignoreCase = true) }?.let { return it }
        val client = Client(id("cl"), name.trim(), "", "", "")
        patch { it.copy(clients = it.clients + client) }
        return client
    }

    /** Saves the editor's invoice: a new draft, or the changes to one with an `edited` event. */
    fun saveInvoice(invoice: Invoice): Invoice {
        val account = me ?: return invoice
        val held = account.invoice(invoice.id)
        val saved = if (held == null) {
            invoice.copy(events = listOf(InvoiceEvent(clock(), EventKind.Created)))
        } else {
            invoice.copy(events = held.events + InvoiceEvent(clock(), EventKind.Edited))
        }
        patch { it.copy(invoices = upsert(it.invoices, saved) { i -> i.id }) }
        return saved
    }

    private fun change(id: String, act: (Invoice, Instant) -> Invoice) {
        val at = clock()
        patch { account -> account.copy(invoices = account.invoices.map { if (it.id == id) act(it, at) else it }) }
    }

    fun send(id: String) = change(id) { it, at -> it.copy(status = InvoiceStatus.Sent, sentAt = at, events = it.events + InvoiceEvent(at, EventKind.Sent)) }

    fun markPaid(id: String) = change(id) { it, at -> it.copy(status = InvoiceStatus.Paid, paidAt = at, events = it.events + InvoiceEvent(at, EventKind.Paid)) }

    fun reopen(id: String) = change(id) { it, at -> it.copy(status = InvoiceStatus.Sent, paidAt = null, events = it.events + InvoiceEvent(at, EventKind.Reopened)) }

    /** A sent invoice back to a draft, as the web's "Back to draft". */
    fun unsend(id: String) = change(id) { it, at -> it.copy(status = InvoiceStatus.Draft, sentAt = null, events = it.events + InvoiceEvent(at, EventKind.Edited)) }

    fun remind(id: String) = change(id) { it, at -> it.copy(events = it.events + InvoiceEvent(at, EventKind.Reminded)) }

    /** A new draft with the same client, lines and note, issued today. */
    fun duplicate(id: String): Invoice? {
        val account = me ?: return null
        val invoice = account.invoice(id) ?: return null
        val day = today
        val copy = invoice.copy(
            id = id("inv"),
            number = Invoices.nextNumber(account.invoices, day),
            issued = day,
            due = day.plusDays(account.business.terms.toLong()),
            status = InvoiceStatus.Draft,
            sentAt = null,
            paidAt = null,
            events = listOf(InvoiceEvent(clock(), EventKind.Created)),
        )
        patch { it.copy(invoices = it.invoices + copy) }
        return copy
    }

    /** Deletes a draft. A sent or paid invoice is a record and is not deleted. */
    fun deleteDraft(id: String): Removed<Invoice>? {
        val account = me ?: return null
        val index = account.invoices.indexOfFirst { it.id == id && it.status == InvoiceStatus.Draft }
        if (index < 0) return null
        val removed = Removed(account.invoices[index], index)
        patch { it.copy(invoices = it.invoices.filterNot { invoice -> invoice.id == id }) }
        return removed
    }

    fun restore(removed: Removed<Invoice>) = patch { account ->
        if (account.invoice(removed.item.id) != null) {
            account
        } else {
            account.copy(invoices = account.invoices.toMutableList().apply { add(minOf(removed.index, size), removed.item) })
        }
    }

    /** A few made-up clients and invoices, so a new account's pages look busy. */
    fun loadSample() {
        val account = me ?: return
        val demo = seed.demo
        val four = demo.clients.take(4)
        val ids = four.map { it.id }.toSet()
        val clients = four.filter { client -> account.clients.none { it.id == client.id } }
        val taken = account.invoices.map { it.number }.toSet()
        val picked = demo.invoices.filter { it.clientId in ids && it.number !in taken }.takeLast(8).map { it.copy(id = "${it.id}-s") }
        // A sample always holds one invoice somebody still owes, so the dashboard's list has a row.
        val waiting = picked.any { it.status == InvoiceStatus.Sent }
        val owed = picked.indexOfLast { it.status == InvoiceStatus.Paid }
        val sample = picked.mapIndexed { index, invoice ->
            if (!waiting && index == owed) {
                invoice.copy(status = InvoiceStatus.Sent, paidAt = null, events = invoice.events.filter { it.kind != EventKind.Paid })
            } else {
                invoice
            }
        }
        patch { it.copy(clients = it.clients + clients, invoices = it.invoices + sample) }
    }

    /* Clients ------------------------------------------------------------------------ */

    /** The fault of a client's name, or null: it is needed and no other client has it. */
    fun clientNameFault(name: String, id: String?): String? {
        val account = me ?: return null
        return when {
            name.isBlank() -> Words.ClientEditor.NAME_MISSING
            account.clients.any { it.id != id && it.name.equals(name.trim(), ignoreCase = true) } -> Words.ClientEditor.NAME_TAKEN
            else -> null
        }
    }

    fun saveClient(client: Client) = patch { it.copy(clients = upsert(it.clients, client.copy(name = client.name.trim())) { c -> c.id }) }

    /** Deletes a client no invoice names. */
    fun deleteClient(id: String): Removed<Client>? {
        val account = me ?: return null
        if (account.invoices.any { it.clientId == id }) return null
        val index = account.clients.indexOfFirst { it.id == id }
        if (index < 0) return null
        val removed = Removed(account.clients[index], index)
        patch { it.copy(clients = it.clients.filterNot { client -> client.id == id }) }
        return removed
    }

    fun restoreClient(removed: Removed<Client>) = patch { account ->
        if (account.client(removed.item.id) != null) {
            account
        } else {
            account.copy(clients = account.clients.toMutableList().apply { add(minOf(removed.index, size), removed.item) })
        }
    }

    /* The tour and the first tasks ------------------------------------------------------- */

    fun setTour(tour: TourState) = patch { it.copy(tour = tour) }

    fun hideTasks() = patch { it.copy(tasksHidden = true) }

    companion object {
        const val FIRST_INVOICE_ID = "inv-first"
        const val PROVIDER_ID = "acct-robin"
        const val SETUP_LAST = 4
        const val STARTER_CLIENTS = 3

        private fun <T> upsert(list: List<T>, item: T, key: (T) -> String): List<T> =
            if (list.any { key(it) == key(item) }) list.map { if (key(it) == key(item)) item else it } else list + item
    }
}
