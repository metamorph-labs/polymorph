package dev.polymorph.examples.tidemark

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

class RulesTest {
    @Test
    fun aRuleReadsInWords() {
        assertEquals("Plan is not Free", Rules.ruleText(Rule(RuleField.Plan, RuleOp.IsNot, "free")))
        assertEquals("Seats is at least 20", Rules.ruleText(Rule(RuleField.Seats, RuleOp.AtLeast, "20")))
        assertEquals("Automations has been used", Rules.ruleText(Rule(RuleField.Feature, RuleOp.Is, "automations")))
        assertEquals("Activated is No", Rules.ruleText(Rule(RuleField.Activated, RuleOp.Is, "no")))
    }

    @Test
    fun aFieldTakesTheComparisonsAndValuesItCanAnswer() {
        assertEquals(listOf(RuleOp.Is, RuleOp.IsNot), Rules.opsOf(RuleField.Country))
        assertEquals(listOf(RuleOp.AtLeast, RuleOp.AtMost, RuleOp.Is), Rules.opsOf(RuleField.Mrr))
        assertEquals(listOf(RuleOp.Is), Rules.opsOf(RuleField.Churned))
        assertEquals(listOf("free", "starter", "team", "business"), Rules.valuesOf(RuleField.Plan)!!.map { it.value })
        assertNull(Rules.valuesOf(RuleField.Tenure))
        assertTrue(Query.accountsMatching(testData, Match.All, listOf(Rules.ruleFor(RuleField.Plan))).cardinality() > 0)
        assertEquals("", Rules.ruleFor(RuleField.Seats).value)
    }
}
