package dev.polymorph.examples.tidemark

import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceUntilIdle
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/** The phone's own parts of the core: the router, the loads and the store around the state. */
@OptIn(ExperimentalCoroutinesApi::class)
class WorkspaceTest {
    @Test
    fun backClosesTheTopScreenThenReturnsToTheOverviewThenLeaves() {
        val router = Router()
        router.select(Tab.Reports)
        router.open(Destination.Report("r-funnel"))
        router.open(Destination.Account("a-1"))
        assertTrue(router.back())
        assertEquals(Destination.Report("r-funnel"), router.place.value.top)
        assertTrue(router.back())
        assertEquals(Place(Tab.Reports), router.place.value)
        assertTrue(router.back())
        assertEquals(Place(Tab.Overview), router.place.value)
        assertFalse(router.back())
    }

    @Test
    fun theRouterNeverStacksOneScreenTwiceAndClosesWhatADeleteTakes() {
        val router = Router()
        router.open(Destination.Report("r-1"))
        router.open(Destination.Report("r-1"))
        assertEquals(1, router.place.value.stack.size)
        router.open(Destination.Search)
        router.close { it is Destination.Report && it.reportId == "r-1" }
        assertEquals(listOf<Destination>(Destination.Search), router.place.value.stack)
        router.replace(Destination.Report("r-2"))
        assertEquals(listOf<Destination>(Destination.Report("r-2")), router.place.value.stack)
        router.openOn(Tab.Accounts, Destination.Account("a-2"))
        assertEquals(Place(Tab.Accounts, listOf(Destination.Account("a-2"))), router.place.value)
    }

    @Test
    fun aScreenLoadsOnceAndAHoldDecidesEveryScreen() = runTest {
        val loads = LoadsStore()
        assertEquals(Load.Loading, LoadsStore.status(loads.state.value, "reports"))
        loads.load("reports", 0)
        assertEquals(Load.Ready, LoadsStore.status(loads.state.value, "reports"))
        assertEquals(Load.Empty, LoadsStore.status(loads.state.value, "reports", empty = true))
        loads.hold(Hold.Empty)
        assertEquals(Load.Empty, LoadsStore.status(loads.state.value, "reports"))
        loads.hold(Hold.Loading)
        assertEquals(Load.Loading, LoadsStore.status(loads.state.value, "reports"))
    }

    @Test
    fun aHeldFailureFailsEveryScreenUntilItIsRetried() = runTest {
        val loads = LoadsStore()
        loads.hold(LoadsStore.holdOf("failed"))
        loads.load("accounts", 0)
        assertEquals(Load.Failed, LoadsStore.status(loads.state.value, "accounts"))
        loads.retry("accounts")
        assertNull(loads.state.value.hold)
        loads.load("accounts", 0)
        assertEquals(Load.Ready, LoadsStore.status(loads.state.value, "accounts"))
        assertNull(LoadsStore.holdOf("sideways"))
    }

    private fun TestScope.store(storage: Storage = MemoryStorage()) =
        TidemarkStore(storage, backgroundScope, clock = { NOW }, saveMillis = 0, work = StandardTestDispatcher(testScheduler))

    @Test
    fun aDeleteWithUndoPutsTheReportAndItsPinBack() = runTest {
        val store = store()
        store.start(Start(accountId = "noor"))
        val before = store.session.value!!.state
        assertTrue(before.isPinned("r-funnel"))
        store.change(
            Action.DeleteReports(listOf("r-funnel")),
            "Deleted",
            Action.Restore(reports = before.reports, pins = before.pins, drafts = before.drafts),
        )
        assertNull(store.session.value!!.state.report("r-funnel"))
        assertFalse(store.session.value!!.state.isPinned("r-funnel"))
        store.undo(store.notice.value!!)
        assertNotNull(store.session.value!!.state.report("r-funnel"))
        assertTrue(store.session.value!!.state.isPinned("r-funnel"))
        assertNull(store.notice.value)
    }

    @Test
    fun eachNewThingGetsAnIdNothingElseHas() = runTest {
        val store = store()
        store.start(Start(accountId = "noor"))
        val folder = store.nextId("f")
        store.dispatch(Action.AddFolder(folder, "Board", null))
        val report = store.nextId("r")
        assertNotEquals(folder.substringAfter('-'), report.substringAfter('-'))
        val def = Reports.blank(ReportKind.Trend, store.session.value!!.data.lastDay)
        store.dispatch(Action.CreateReport(report, ReportDetails("Board trend", "", folder, emptyList()), def, "new:trend", NOW))
        assertEquals(folder, store.session.value!!.state.report(report)?.folderId)
        assertNotEquals(report, store.nextId("r"))
        // Two annotations made one after the other stay two.
        store.dispatch(Action.SaveAnnotation(Annotation(store.nextId("n"), "2026-11-02", "One", AnnotationKind.Note)))
        store.dispatch(Action.SaveAnnotation(Annotation(store.nextId("n"), "2026-11-03", "Two", AnnotationKind.Note)))
        val labels = store.session.value!!.state.annotations.map { it.label }
        assertTrue("One" in labels && "Two" in labels)
    }

    @Test
    fun theStateIsWrittenAndReadBackAcrossALaunch() = runTest {
        val storage = MemoryStorage()
        val first = store(storage)
        first.start(Start(accountId = "noor", pairing = "slate/teal", mode = ModeChoice.Dark))
        first.dispatch(Action.SaveAnnotation(Annotation("n-board", "2026-11-02", "Board meeting", AnnotationKind.Note)))
        advanceUntilIdle()
        first.flush()
        val second = store(storage)
        second.start()
        val state = second.session.value!!.state
        assertEquals("noor", state.accountId)
        assertEquals("slate/teal", state.settings.pairing)
        assertEquals(ModeChoice.Dark, state.settings.mode)
        assertTrue(state.annotations.any { it.id == "n-board" })
        val fresh = store(storage)
        fresh.start(Start(reset = true))
        assertFalse(fresh.session.value!!.state.annotations.any { it.id == "n-board" })
    }

    @Test
    fun signingOutForgetsWhereThePersonWas() = runTest {
        val store = store()
        store.start(Start(accountId = "noor"))
        store.router.openOn(Tab.Reports, Destination.Report("r-funnel"))
        store.notify("Saved")
        store.signOut()
        assertNull(store.session.value!!.state.accountId)
        assertEquals(Place(), store.router.place.value)
        assertNull(store.notice.value)
    }
}
