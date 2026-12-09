package dev.polymorph.examples.plumbline

import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class StoreTest {
    /** Noon UTC on the tests' day. */
    private val noon = TODAY * 86_400_000L + 43_200_000L

    private fun TestScope.store(storage: Storage = MemoryStorage()) = PlumblineStore(
        storage = storage,
        scope = this,
        clock = { noon },
        saveMillis = 0,
        work = StandardTestDispatcher(testScheduler),
    )

    @Test
    fun aChangeCanBeUndone() = runTest {
        val store = store()
        store.start(Start(accountId = "mara"))
        val before = store.state.value!!
        store.change(Action.Delete(setOf("d-1001")), "Deleted")
        assertNull(store.state.value!!.deal("d-1001"))
        val notice = assertNotNull(store.notice.value)
        store.undo(notice)
        assertEquals(before.deals, store.state.value!!.deals)
        assertNull(store.notice.value)
    }

    @Test
    fun theStateIsWrittenAndReadAgain() = runTest {
        val storage = MemoryStorage()
        val first = store(storage)
        first.start(Start(accountId = "priya"))
        first.dispatch(Action.Move(setOf("d-1001"), Stage.Proposal, TODAY))
        first.flush()
        assertNotNull(storage.text)

        val second = store(storage)
        second.start()
        assertEquals("priya", second.state.value!!.accountId)
        assertEquals(Stage.Proposal, second.state.value!!.deal("d-1001")!!.stage)
    }

    @Test
    fun aResetStartBringsTheSeedBack() = runTest {
        val storage = MemoryStorage()
        val first = store(storage)
        first.start(Start(accountId = "mara"))
        first.dispatch(Action.Delete(setOf("d-1001")))
        first.flush()
        val second = store(storage)
        second.start(Start(reset = true))
        assertNotNull(second.state.value!!.deal("d-1001"))
    }

    @Test
    fun theFailingDealsActivityFailsOnceThenLoads() = runTest {
        val loads = LoadsStore()
        loads.load("activity:d-1002", 0, failOnce = true)
        assertEquals(Load.Failed, LoadsStore.status(loads.state.value, "activity:d-1002"))
        loads.retry("activity:d-1002")
        loads.load("activity:d-1002", 0, failOnce = true)
        assertTrue(LoadsStore.status(loads.state.value, "activity:d-1002") != Load.Failed)
    }

    @Test
    fun theRouterGoesBackToTheTabItLeft() {
        val router = Router()
        router.select(Tab.Accounts)
        router.open(Destination.Account("a-01"))
        router.open(Destination.Deal("d-1001"))
        assertTrue(router.back())
        assertEquals(listOf<Destination>(Destination.Account("a-01")), router.place.value.stack)
        assertTrue(router.back())
        assertEquals(Tab.Accounts, router.place.value.tab)
    }
}
