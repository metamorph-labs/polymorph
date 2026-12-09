package dev.polymorph.examples.plumbline

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** The day the tests stand on: Friday 4 December 2026, the day the seed was written from. */
const val TODAY = 20791

class SeedTest {
    private val state = Seed.state(TODAY)

    @Test
    fun theDayTheTestsStandOnIsTheSeedsDay() {
        assertEquals("2026-12-04", Days.iso(TODAY))
    }

    @Test
    fun theSeedHoldsTheWebsRecords() {
        assertEquals(10, state.people.size)
        assertEquals(44, state.accounts.size)
        assertEquals(listOf("mara", "tobias", "priya"), state.people.take(3).map { it.id })
        assertTrue(state.deals.size > 500)
        assertTrue(state.deals.count { it.isOpen } in 40..120)
    }

    @Test
    fun theShowcaseDealClosesToday() {
        val deal = assertNotNull(state.deal("d-1001"))
        assertEquals("Fjordline Cargo: Network rollout", deal.name)
        assertEquals(TODAY, deal.close)
        assertEquals(TODAY, deal.nextStepDay)
        assertEquals(Stage.Negotiation, deal.stage)
        assertEquals(TODAY - 12, deal.stageSince)
    }

    @Test
    fun everyRepCarriesAQuota() {
        assertTrue(state.reps.all { it.quota >= 150_000 })
        assertEquals(0.0, state.person("mara")?.quota)
    }

    @Test
    fun theStateFileKeepsEverything() {
        val changed = reduce(
            reduce(state, Action.SignIn("tobias")),
            Action.SetSettings { it.copy(pairing = "journal/umber", mode = ModeChoice.Dark, stalledDays = 21) },
        )
        val read = assertNotNull(StateFile.read(StateFile.write(changed)))
        assertEquals(changed, read)
    }
}
