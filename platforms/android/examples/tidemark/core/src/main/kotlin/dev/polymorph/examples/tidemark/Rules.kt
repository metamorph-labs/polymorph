// A segment rule's controls and words: which comparisons and values a field takes, a rule to start
// from, and a rule in words. It is the web's `parts/rules.ts`.

package dev.polymorph.examples.tidemark

/** How a rule's field is compared, which decides the controls a rule shows. */
enum class FieldShape { List, Number, Feature, Flag }

/** A value a rule can compare with: its key and its words. */
data class RuleValue(val value: String, val label: String)

object Rules {
    fun shapeOf(field: RuleField): FieldShape = when (field) {
        RuleField.Plan, RuleField.Country, RuleField.Channel, RuleField.Device -> FieldShape.List
        RuleField.Seats, RuleField.Mrr, RuleField.Tenure -> FieldShape.Number
        RuleField.Feature -> FieldShape.Feature
        RuleField.Activated, RuleField.Churned -> FieldShape.Flag
    }

    /** The comparisons a field takes. */
    fun opsOf(field: RuleField): List<RuleOp> = when (shapeOf(field)) {
        FieldShape.Number -> listOf(RuleOp.AtLeast, RuleOp.AtMost, RuleOp.Is)
        FieldShape.Flag -> listOf(RuleOp.Is)
        else -> listOf(RuleOp.Is, RuleOp.IsNot)
    }

    private fun dimOf(field: RuleField): Dim = when (field) {
        RuleField.Plan -> Dim.Plan
        RuleField.Country -> Dim.Country
        RuleField.Channel -> Dim.Channel
        RuleField.Device -> Dim.Device
        else -> Dim.Feature
    }

    /** The values a field can be compared with, or null for a field that takes a number. */
    fun valuesOf(field: RuleField): List<RuleValue>? = when (shapeOf(field)) {
        FieldShape.Number -> null
        FieldShape.Flag -> listOf(RuleValue("yes", Words.YES), RuleValue("no", Words.NO))
        else -> Query.dimValues(dimOf(field)).map { RuleValue(it.key, it.label) }
    }

    /** A rule to start from when a field is chosen. */
    fun ruleFor(field: RuleField): Rule =
        Rule(field, opsOf(field).first(), valuesOf(field)?.firstOrNull()?.value ?: "")

    /** A rule in words: `Plan is not Free`, `Seats is at least 20`, `Automations has been used`. */
    fun ruleText(rule: Rule): String {
        val value = valuesOf(rule.field)?.firstOrNull { it.value == rule.value }?.label ?: rule.value
        if (shapeOf(rule.field) == FieldShape.Feature) return "$value ${Words.featureOpLabel(rule.op)}"
        return "${Words.fieldLabel(rule.field)} ${Words.opLabel(rule.op)} $value"
    }
}
