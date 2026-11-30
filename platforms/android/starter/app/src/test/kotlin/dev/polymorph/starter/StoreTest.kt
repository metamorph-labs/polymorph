package dev.polymorph.starter

import dev.polymorph.tokens.PMThemes
import dev.polymorph.ui.PMLoadStatus
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class StoreTest {
    @Test
    fun backReturnsToTheFirstDestinationAndThenLeaves() {
        val store = Store()
        store.destination = Destination.Settings
        assertTrue(store.back())
        assertEquals(Destination.Home, store.destination)
        assertFalse(store.back())
    }

    @Test
    fun aLaunchOpensTheScreenPairingAndStateItNames() {
        val store = Store()
        val extras = mapOf("screen" to "settings", "pairing" to "terminal/petrol", "state" to "failed")
        store.launch(extras::get)
        assertEquals(Destination.Settings, store.destination)
        assertEquals("terminal/petrol", store.pairing)
        assertEquals(PMLoadStatus.Failed(Store.FAILED), store.status(empty = false))
        store.retry()
        assertEquals(PMLoadStatus.Ready, store.status(empty = false))
    }

    @Test
    fun aLaunchLeavesAloneWhatItDoesNotName() {
        val store = Store()
        store.launch(mapOf("screen" to "nowhere", "pairing" to "no/such", "state" to "asleep")::get)
        assertEquals(Destination.Home, store.destination)
        assertEquals(PMThemes.default.id, store.pairing)
        assertNull(store.held)
        assertEquals(PMLoadStatus.Empty, store.status(empty = true))
    }
}
