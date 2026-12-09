package dev.polymorph.examples.plumbline

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class ReducerTest {
    private val state = reduce(Seed.state(TODAY), Action.SignIn("mara"))
    private val showcase = "d-1001"

    @Test
    fun movingADealRecordsTheStageAndTheDay() {
        val next = reduce(state, Action.Move(setOf(showcase), Stage.Proposal, TODAY))
        val deal = assertNotNull(next.deal(showcase))
        assertEquals(Stage.Proposal, deal.stage)
        assertEquals(StageChange(Stage.Proposal, TODAY), deal.history.last())
        assertEquals(TODAY, deal.stageSince)
    }

    @Test
    fun movingADealToTheStageItIsInChangesNothing() {
        val next = reduce(state, Action.Move(setOf(showcase), Stage.Negotiation, TODAY))
        assertEquals(state.deal(showcase), next.deal(showcase))
    }

    @Test
    fun winningADealClosesItAtTheFinalValue() {
        val next = reduce(state, Action.Win(showcase, 190_000.0, TODAY))
        val deal = assertNotNull(next.deal(showcase))
        assertEquals(Stage.Won, deal.stage)
        assertEquals(190_000.0, deal.value)
        assertEquals(TODAY, deal.close)
        assertTrue(!deal.isOpen)
    }

    @Test
    fun losingADealKeepsTheReasonAndLogsTheNote() {
        val next = reduce(state, Action.Lose(showcase, LostReason.Price, "They chose a cheaper carrier.", TODAY, "mara"))
        val deal = assertNotNull(next.deal(showcase))
        assertEquals(Stage.Lost, deal.stage)
        assertEquals(LostReason.Price, deal.lostReason)
        assertTrue(next.activities.any { it.dealId == showcase && it.text == "They chose a cheaper carrier." })
    }

    @Test
    fun deletingDealsTakesTheirActivityWithThem() {
        val next = reduce(state, Action.Delete(setOf(showcase)))
        assertNull(next.deal(showcase))
        assertTrue(next.activities.none { it.dealId == showcase })
    }

    @Test
    fun restoringPutsDeletedDealsBack() {
        val deleted = reduce(state, Action.Delete(setOf(showcase)))
        val restored = reduce(deleted, Action.Restore(state.deals, state.activities))
        assertEquals(state.deals, restored.deals)
        assertEquals(state.activities, restored.activities)
    }

    @Test
    fun aNewDealTakesTheNextIdAndOpensInItsStage() {
        val draft = DealDraft(
            name = "Fjordline Cargo: Yard pilot",
            accountId = state.deal(showcase)!!.accountId,
            ownerId = "tobias",
            value = 25_000.0,
            stage = Stage.Qualified,
            forecast = Forecast.Pipeline,
            close = TODAY + 30,
            source = Source.Referral,
            nextStep = "",
            nextStepDay = null,
        )
        val id = state.nextDealId
        val next = reduce(state, Action.CreateDeal(draft, TODAY))
        val deal = assertNotNull(next.deal(id))
        assertEquals(Stage.Qualified, deal.stage)
        assertEquals(TODAY, deal.created)
        assertTrue(next.nextDealId != id)
    }

    @Test
    fun loggingAnActivityAddsItToTheDeal() {
        val before = state.activities.count { it.dealId == showcase }
        val next = reduce(state, Action.Log(showcase, ActivityKind.Call, "Called about the dates.", TODAY, "mara"))
        assertEquals(before + 1, next.activities.count { it.dealId == showcase })
    }

    @Test
    fun quotasChangeOnlyTheRepsNamed() {
        val next = reduce(state, Action.Quotas(mapOf("tobias" to 200_000.0)))
        assertEquals(200_000.0, next.person("tobias")?.quota)
        assertEquals(state.person("priya")?.quota, next.person("priya")?.quota)
    }

    @Test
    fun signingInAsARepNarrowsThePipelineToTheirDeals() {
        val next = reduce(Seed.state(TODAY), Action.SignIn("tobias"))
        assertEquals("tobias", next.pipeline.ownerId)
        assertNull(state.pipeline.ownerId)
    }

    @Test
    fun resetKeepsWhoIsSignedInAndTheSettings() {
        val changed = reduce(
            reduce(state, Action.Delete(setOf(showcase))),
            Action.SetSettings { it.copy(pairing = "journal/umber") },
        )
        val next = reduce(changed, Action.Reset(Seed.state(TODAY)))
        assertEquals("mara", next.accountId)
        assertEquals("journal/umber", next.settings.pairing)
        assertNotNull(next.deal(showcase))
    }
}
