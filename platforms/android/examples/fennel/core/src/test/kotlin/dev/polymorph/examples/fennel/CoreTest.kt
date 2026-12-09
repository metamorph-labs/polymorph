package dev.polymorph.examples.fennel

import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

private val NOW: Instant = Instant.parse("2027-03-15T10:00:00Z")
private val UTC: ZoneId = ZoneId.of("UTC")

private class MemoryStorage : Storage {
    var text: String? = null

    override fun read(): String? = text

    override fun write(text: String) {
        this.text = text
    }
}

private fun store(storage: Storage? = null, now: Instant = NOW): Store {
    var next = 0.0
    return Store(Seeds.bundled(now, UTC), storage, clock = { now }, zone = UTC, random = {
        next = (next + 0.137) % 1.0
        next
    })
}

class SeedTest {
    @Test
    fun theDemoAccountIsCurrent() {
        val seed = Seeds.bundled(NOW, UTC)
        val marta = seed.demo
        assertEquals("Marta Osei", marta.name)
        assertEquals(14, marta.clients.size)
        assertEquals(90, marta.invoices.size)
        val today = LocalDate.ofInstant(NOW, UTC)
        assertTrue(marta.invoices.all { !it.issued.isAfter(today) })
        assertEquals(InvoiceStatus.Draft, marta.invoices.maxBy { it.issued }.status)
        assertTrue(marta.invoices.count { Invoices.stateOf(it, today) == InvoiceState.Overdue } >= 2)
    }

    @Test
    fun numbersFollowTheYearOfIssue() {
        val marta = Seeds.bundled(NOW, UTC).demo
        assertTrue(marta.invoices.all { it.number.startsWith("${it.issued.year}-") })
        assertEquals(marta.invoices.size, marta.invoices.map { it.number }.toSet().size)
    }

    @Test
    fun theDigestIsTheWebs() {
        val seed = Seeds.bundled(NOW, UTC)
        assertEquals(seed.demo.secret, Passwords.digest(seed.demoPassword))
        assertEquals("0b25af2d6e994b33", Passwords.digest("fig-Harbour-27"))
    }

    @Test
    fun theContentIsWhole() {
        val content = Seeds.bundled(NOW, UTC).content
        assertEquals(listOf("Starter", "Solo", "Studio"), content.plans.map { it.name })
        assertEquals(5, content.features.size)
        assertEquals(10, content.faqs.size)
        assertEquals(32, content.comparison.sumOf { it.rows.size })
        assertEquals(Currency.GBP, content.country("GB")?.currency)
    }
}

class LogicTest {
    @Test
    fun strengthCountsLengthAndVariety() {
        assertEquals(0, Passwords.strengthOf("").score)
        assertEquals(1, Passwords.strengthOf("short").score)
        assertEquals(1, Passwords.strengthOf("mypassword123").score)
        assertTrue(Passwords.strengthOf("fig-Harbour-27").score >= 3)
    }

    @Test
    fun nextNumberContinuesTheYearsRun() {
        val marta = Seeds.bundled(NOW, UTC).demo
        val today = LocalDate.ofInstant(NOW, UTC)
        val year = marta.invoices.filter { it.issued.year == today.year }
        assertEquals(Invoices.number(today.year, year.size + 1), Invoices.nextNumber(marta.invoices, today))
    }

    @Test
    fun moneyReadsAsTheWebWritesIt() {
        assertEquals("€1,240.00", Money.of(1240.0, Currency.EUR))
        assertEquals("€12", Money.price(12.0))
        assertEquals("£9.50", Money.price(9.5, Currency.GBP))
    }

    @Test
    fun theIncomeChartCoversTwelveMonths() {
        val marta = Seeds.bundled(NOW, UTC).demo
        val income = Invoices.incomeByMonth(marta.invoices, NOW, UTC, 12)
        assertEquals(12, income.size)
        assertTrue(income.sumOf { it.paid } > 0)
    }

    @Test
    fun csvHasARowForEachInvoice() {
        val marta = Seeds.bundled(NOW, UTC).demo
        assertEquals(91, Invoices.csv(marta, LocalDate.ofInstant(NOW, UTC)).lines().size)
    }
}

class StoreTest {
    @Test
    fun signUpVerifyAndSetUp() {
        val store = store()
        assertTrue(store.signUpFaults("", "nope", "short", false).size == 4)
        assertEquals(Words.SignUp.EMAIL_TAKEN, store.signUpFaults("Ana", "marta@osei.studio", "Long-enough-99", true)[Store.Field.Email])
        val account = store.signUp("Ana Lima", "Ana@Example.com", "Long-enough-99", PlanId.Solo)
        assertEquals("ana@example.com", account.email)
        assertNull(store.me)
        assertFalse(store.verify("000000"))
        val code = store.state.value.pending!!.code
        assertTrue(store.verify(code))
        assertEquals(account.id, store.me?.id)
        assertEquals(PlanId.Solo, store.me?.setup?.pendingPlan)

        store.saveYou("Ana Lima", "Photographer")
        store.saveBusiness(Business("Lima Photo", BusinessKind.Freelancer, "GB", Currency.GBP, 14))
        store.saveFirstInvoice("Harbour Records", "Album cover", 900.0)
        val first = store.me!!.invoice(Store.FIRST_INVOICE_ID)
        assertNotNull(first)
        assertEquals(900.0, Invoices.totalOf(first))
        assertEquals(LocalDate.ofInstant(NOW, UTC).plusDays(14), first.due)
        store.saveFirstInvoice("Harbour Records", "Album cover and sleeve", 1100.0)
        assertEquals(1, store.me!!.invoices.size)
        assertEquals(1, store.me!!.clients.size)
        store.changePlan(PlanId.Solo, Period.Yearly)
        assertEquals(0.0, store.me!!.receipts.single().amount)
        store.finishSetup()
        assertTrue(store.me!!.setup.finished)
        assertEquals(1, Tasks.of(store.me!!).count { it.done })
    }

    @Test
    fun signInAndReset() {
        val store = store()
        assertEquals(SignInResult.Wrong, store.signIn("marta@osei.studio", "nope"))
        assertEquals(SignInResult.Ok, store.signIn(" Marta@osei.studio ", "fig-Harbour-27"))
        store.signOut()
        assertEquals(ResetStart.Unknown, store.startReset("nobody@example.com"))
        assertEquals(ResetStart.Sent, store.startReset("marta@osei.studio"))
        assertEquals("marta@osei.studio", store.resetEmail())
        val code = store.state.value.pending!!.code
        assertFalse(store.finishReset("111111", "New-password-1"))
        assertTrue(store.finishReset(code, "New-password-1"))
        store.signOut()
        assertEquals(SignInResult.Ok, store.signIn("marta@osei.studio", "New-password-1"))
    }

    @Test
    fun theProviderAccountHasNoPassword() {
        val store = store()
        val robin = store.signInWithProvider(null)
        assertEquals(Words.Provider.EMAIL, robin.email)
        store.signOut()
        assertEquals(SignInResult.ProviderOnly, store.signIn(Words.Provider.EMAIL, "anything"))
        assertEquals(ResetStart.ProviderOnly, store.startReset(Words.Provider.EMAIL))
        assertEquals(robin.id, store.signInWithProvider(null).id)
        assertEquals(PasswordChange.Ok, store.changePassword("", "A-new-password-2"))
        store.signOut()
        assertEquals(SignInResult.Ok, store.signIn(Words.Provider.EMAIL, "A-new-password-2"))
    }

    @Test
    fun anInvoiceIsSentPaidDuplicatedAndADraftDeletedWithUndo() {
        val store = store()
        store.signInAs(Seeds.DEMO_ID)
        val draft = store.me!!.invoices.first { it.status == InvoiceStatus.Draft }
        store.send(draft.id)
        assertEquals(InvoiceStatus.Sent, store.me!!.invoice(draft.id)?.status)
        store.markPaid(draft.id)
        assertEquals(InvoiceStatus.Paid, store.me!!.invoice(draft.id)?.status)
        assertNull(store.deleteDraft(draft.id))
        store.reopen(draft.id)
        store.unsend(draft.id)
        val copy = store.duplicate(draft.id)!!
        assertEquals(InvoiceStatus.Draft, copy.status)
        val before = store.me!!.invoices.map { it.id }
        val removed = store.deleteDraft(copy.id)!!
        assertNull(store.me!!.invoice(copy.id))
        store.restore(removed)
        assertEquals(before, store.me!!.invoices.map { it.id })
        assertEquals(
            listOf(EventKind.Created, EventKind.Sent, EventKind.Paid, EventKind.Reopened, EventKind.Edited),
            store.me!!.invoice(draft.id)!!.events.map { it.kind },
        )
    }

    @Test
    fun starterLimitsInvoicesAndClients() {
        val store = store()
        store.signInWithProvider(null)
        assertNull(store.clientRefusal())
        repeat(3) { store.clientNamed("Client $it") }
        assertEquals(Refusal.ClientLimit, store.clientRefusal())
        val client = store.me!!.clients.first()
        repeat(5) {
            store.saveInvoice(
                Invoice(store.id("inv$it"), Invoices.nextNumber(store.me!!.invoices, store.today), client.id, store.today, store.today, listOf(Line("Work", 1.0, 10.0)), "", InvoiceStatus.Draft, null, null, emptyList()),
            )
        }
        assertEquals(Refusal.InvoiceLimit, store.invoiceRefusal())
        store.changePlan(PlanId.Solo, Period.Monthly)
        assertNull(store.invoiceRefusal())
        assertNull(store.clientRefusal())
    }

    @Test
    fun aClientWithInvoicesIsNotDeleted() {
        val store = store()
        store.signInAs(Seeds.DEMO_ID)
        val held = store.me!!.invoices.first().clientId
        assertNull(store.deleteClient(held))
        val loose = Client("cl-new", "New Client", "", "", "")
        store.saveClient(loose)
        assertEquals(Words.ClientEditor.NAME_TAKEN, store.clientNameFault("new client", null))
        val removed = store.deleteClient("cl-new")!!
        store.restoreClient(removed)
        assertNotNull(store.me!!.client("cl-new"))
    }

    @Test
    fun samplesFillANewAccount() {
        val store = store()
        store.signInWithProvider(null)
        store.loadSample()
        assertEquals(4, store.me!!.clients.size)
        assertEquals(8, store.me!!.invoices.size)
        assertTrue(store.me!!.invoices.any { it.status == InvoiceStatus.Sent })
    }

    @Test
    fun theStateSurvivesARelaunch() = runTest {
        val storage = MemoryStorage()
        val first = store(storage)
        first.signInAs(Seeds.DEMO_ID)
        first.setLook { it.copy(pairing = "journal/umber", mode = ModeChoice.Dark) }
        val draft = first.me!!.invoices.first { it.status == InvoiceStatus.Draft }
        first.send(draft.id)
        val again = store(storage)
        assertEquals(Seeds.DEMO_ID, again.me?.id)
        assertEquals("journal/umber", again.state.value.look.pairing)
        assertEquals(first.state.value, again.state.value)
        again.resetDemo()
        assertNull(again.me)
        assertEquals("journal/umber", again.state.value.look.pairing)
    }

    @Test
    fun deletingTheAccountSignsOut() {
        val store = store()
        store.signInWithProvider(PlanId.Studio)
        store.deleteAccount()
        assertNull(store.me)
        assertNull(store.state.value.byEmail(Words.Provider.EMAIL))
    }
}

class RouterTest {
    @Test
    fun backWalksTheStackThenHome() {
        val router = Router()
        router.select(Tab.Invoices)
        router.open(Destination.InvoiceView("a"))
        router.open(Destination.InvoiceEdit("a"))
        assertTrue(router.back())
        assertEquals(Destination.InvoiceView("a"), router.place.value.top)
        assertTrue(router.back())
        assertTrue(router.back())
        assertEquals(Tab.Home, router.place.value.tab)
        assertFalse(router.back())
    }

    @Test
    fun entryStepsStackOnTheWelcome() {
        val router = Router()
        router.enter(Entry.SignUp)
        router.replaceEntry(Entry.Verify)
        assertEquals(listOf(Entry.Welcome, Entry.Verify), router.entry.value)
        router.enter(Entry.SignIn)
        router.enter(Entry.Welcome)
        assertEquals(listOf(Entry.Welcome), router.entry.value)
        assertFalse(router.backEntry())
    }
}
