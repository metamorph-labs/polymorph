// A form artifact drawn from the spec Fern wrote. The web draws it with
// ScreenView, the run-time renderer; Android has none, so this reads the same
// `polymorph-screen/1` document and draws the members the web's renderer allows
// a form artifact here, each from the Compose member of the same name. A field
// keeps its value under its `name`, and the Button bound to `onSubmit` hands the
// values over, as the web's `onAction` does. A part it cannot draw is listed,
// as the web lists a fault.

package dev.polymorph.examples.understory

import androidx.compose.runtime.Composable
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.snapshots.SnapshotStateMap
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckboxGroup
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioGroupOrientation
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMRating
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSlider
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMSwitch
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull

/** What the form handed over: every named value, and the names the person changed. */
data class FormAnswers(val values: JsonObject, val changed: List<String>) {
    /** The prompt that sends them to Fern, as the web words it. */
    fun prompt(title: String): String {
        val body = JsonObject(mapOf("values" to values, "changed" to JsonArray(changed.map(::JsonPrimitive))))
        return "${Words.Artifact.answers(title)}: $body"
    }
}

/** The members a form artifact may use, the web's list (`apps/research/src/parts/ArtifactViews.tsx`). */
private val MEMBERS = setOf(
    "Stack", "Inline", "Grid", "Card", "Heading", "Text", "Badge", "Alert", "Separator", "Button", "FormField", "Input", "Textarea",
    "NumberInput", "Select", "RadioGroup", "Checkbox", "CheckboxGroup", "Switch", "SegmentedControl", "Rating", "Slider",
)

private class Form(val values: SnapshotStateMap<String, JsonElement>, val defaults: Map<String, JsonElement>, val onSubmit: (FormAnswers) -> Unit) {
    fun set(name: String?, value: JsonElement) {
        if (name != null) values[name] = value
    }

    fun submit() {
        val all = JsonObject(values.toMap())
        onSubmit(FormAnswers(all, values.keys.filter { values[it] != defaults[it] }.sorted()))
    }
}

private fun JsonObject.text(key: String): String? = (this[key] as? JsonPrimitive)?.takeIf { it.isString || it.booleanOrNull == null }?.content
private fun JsonObject.number(key: String): Double? = (this[key] as? JsonPrimitive)?.doubleOrNull
private fun JsonObject.flag(key: String): Boolean? = (this[key] as? JsonPrimitive)?.booleanOrNull
private val JsonObject.props: JsonObject get() = this["props"] as? JsonObject ?: JsonObject(emptyMap())
private val JsonObject.component: String? get() = (this["component"] as? JsonPrimitive)?.content
private val JsonObject.children: List<JsonElement> get() = (this["children"] as? JsonArray).orEmpty()

/** A literal option list, each entry an `$object`. */
private fun options(props: JsonObject): List<Pair<String, String>> = (props["options"] as? JsonArray).orEmpty().mapNotNull { entry ->
    val fields = (entry as? JsonObject)?.let { it["\$object"] as? JsonObject ?: it } ?: return@mapNotNull null
    val value = fields.text("value") ?: return@mapNotNull null
    value to (fields.text("label") ?: value)
}

private fun gap(props: JsonObject): PMSpaceStep = PMSpaceStep.entries.firstOrNull { it.value == props.number("gap")?.toInt() } ?: PMSpaceStep.S3

/** The values the fields start with, by name. */
private fun defaults(node: JsonElement, into: MutableMap<String, JsonElement>) {
    if (node !is JsonObject) return
    val props = node.props
    val name = props.text("name")
    if (name != null) {
        val value: JsonElement = when (node.component) {
            "Checkbox", "Switch" -> JsonPrimitive(props.flag("defaultChecked") ?: false)
            "NumberInput", "Rating", "Slider" -> props.number("defaultValue")?.let(::JsonPrimitive) ?: JsonNull
            "CheckboxGroup" -> props["defaultValue"] as? JsonArray ?: JsonArray(emptyList())
            else -> props["defaultValue"] as? JsonPrimitive ?: (if (node.component == "Select" || node.component == "RadioGroup") JsonNull else JsonPrimitive(""))
        }
        into[name] = value
    }
    node.children.forEach { defaults(it, into) }
}

/**
 * Draws a spec's root, or says it could not be read. `key` resets the fields: a new version is a
 * document of its own, which starts with its own defaults.
 */
@Composable
fun FormSpec(text: String, key: Any, onSubmit: (FormAnswers) -> Unit) {
    val spec = remember(text) { runCatching { Codec.json.parseToJsonElement(text) as? JsonObject }.getOrNull() }
    val root = spec?.get("root")
    val defaults = remember(text) { mutableMapOf<String, JsonElement>().also { map -> root?.let { defaults(it, map) } } }
    val values = remember(key, text) { mutableStateMapOf<String, JsonElement>().apply { putAll(defaults) } }
    if (root == null) {
        PMAlert(text = Words.Artifact.UNREADABLE_SPEC, tone = PMAlertTone.Warning)
        return
    }
    val form = Form(values, defaults, onSubmit)
    PMStack(gap = PMSpaceStep.S4) {
        Node(form, root, "root")
        val found = mutableListOf<String>()
        collectFaults(root, "root", found)
        if (found.isNotEmpty()) {
            PMAlert(tone = PMAlertTone.Warning, title = Words.Artifact.faults(found.size)) {
                PMStack(gap = PMSpaceStep.S1) { found.forEach { PMText(text = it, size = PMTextSize.Sm) } }
            }
        }
    }
}

/** Every part the form cannot draw, by its path, as the web's `onFault` reports them. */
private fun collectFaults(node: JsonElement, path: String, into: MutableList<String>) {
    if (node !is JsonObject) return
    val name = node.component
    if (name != null && name !in MEMBERS) into += "$path: ${Words.Artifact.notAllowed(name)}"
    node.children.forEachIndexed { index, child -> collectFaults(child, "$path.children[$index]", into) }
}

@Composable
private fun Children(form: Form, node: JsonObject, path: String) {
    node.children.forEachIndexed { index, child ->
        if (child is JsonPrimitive && child.isString) PMText(text = child.content) else Node(form, child, "$path.children[$index]")
    }
}

/** The text a member's children spell, for the members that take words. */
private fun words(node: JsonObject): String = node.children.mapNotNull { (it as? JsonPrimitive)?.takeIf { p -> p.isString }?.content }.joinToString(" ")

@Composable
private fun Node(form: Form, element: JsonElement, path: String) {
    val node = element as? JsonObject ?: return
    val props = node.props
    val name = props.text("name")
    val values = form.values
    when (node.component) {
        "Stack", "Grid" -> PMStack(gap = gap(props)) { Children(form, node, path) }
        "Inline" -> PMInline(gap = gap(props), wrap = true) { Children(form, node, path) }
        "Card" -> PMCard(title = props.text("title"), description = props.text("description")) { PMStack(gap = PMSpaceStep.S4) { Children(form, node, path) } }
        "Heading" -> PMHeading(children = words(node), level = PMHeadingLevel.Level3)
        "Text" -> PMText(
            text = words(node),
            size = if (props.text("size") == "sm") PMTextSize.Sm else null,
            tone = if (props.text("tone") == "secondary") PMTextTone.Secondary else null,
        )
        "Badge" -> PMBadge(children = props.text("label") ?: words(node), tone = PMBadgeTone.entries.firstOrNull { it.value == props.text("tone") })
        "Alert" -> PMAlert(text = words(node), title = props.text("title"), tone = PMAlertTone.entries.firstOrNull { it.value == props.text("tone") })
        "Separator" -> PMSeparator()
        "Button" -> {
            val submits = (props["onClick"] as? JsonObject)?.text("\$") == "onSubmit" || props.text("type") == "submit"
            PMButton(
                label = props.text("label") ?: words(node),
                appearance = PMButtonAppearance.SolidAccent,
                icon = props.text("icon")?.let(::iconOf),
                onClick = { if (submits) form.submit() },
            )
        }
        "FormField" -> PMFormField(label = props.text("label") ?: "", description = props.text("description")) { Children(form, node, path) }
        "Input" -> PMInput(
            value = (values[name] as? JsonPrimitive)?.content ?: "",
            onChange = { form.set(name, JsonPrimitive(it)) },
            placeholder = props.text("placeholder"),
            prefix = props.text("prefix"),
            suffix = props.text("suffix"),
            name = name,
        )
        "Textarea" -> PMTextarea(
            value = (values[name] as? JsonPrimitive)?.content ?: "",
            onChange = { form.set(name, JsonPrimitive(it)) },
            placeholder = props.text("placeholder"),
            rows = props.number("rows"),
            name = name,
        )
        "NumberInput" -> PMNumberInput(
            value = (values[name] as? JsonPrimitive)?.doubleOrNull,
            onChange = { form.set(name, it?.let(::JsonPrimitive) ?: JsonNull) },
            min = props.number("min"),
            max = props.number("max"),
            step = props.number("step"),
            prefix = props.text("prefix"),
            suffix = props.text("suffix"),
            name = name,
        )
        "Select" -> PMSelect(
            options = options(props).map { (value, label) -> option(value, label) },
            value = (values[name] as? JsonPrimitive)?.takeIf { it.isString }?.content,
            onChange = { form.set(name, it?.let(::JsonPrimitive) ?: JsonNull) },
            placeholder = props.text("placeholder"),
            name = name,
        )
        "RadioGroup" -> PMRadioGroup(
            options = options(props).map { (value, label) -> PMRadioOption(value, label) },
            value = (values[name] as? JsonPrimitive)?.takeIf { it.isString }?.content,
            onChange = { form.set(name, JsonPrimitive(it)) },
            orientation = if (props.text("orientation") == "horizontal") PMRadioGroupOrientation.Horizontal else null,
            name = name,
        )
        "CheckboxGroup" -> PMCheckboxGroup(
            options = options(props).map { (value, label) -> PMCheckboxGroupOption(value, label) },
            value = (values[name] as? JsonArray)?.mapNotNull { (it as? JsonPrimitive)?.content }.orEmpty(),
            onChange = { chosen -> form.set(name, JsonArray(chosen.map(::JsonPrimitive))) },
            name = name,
        )
        "Checkbox" -> PMCheckbox(
            label = props.text("label"),
            checked = if ((values[name] as? JsonPrimitive)?.booleanOrNull == true) PMCheckedState.Checked else PMCheckedState.Unchecked,
            onCheckedChange = { form.set(name, JsonPrimitive(it == PMCheckedState.Checked)) },
            name = name,
        )
        "Switch" -> PMSwitch(
            label = props.text("label"),
            checked = (values[name] as? JsonPrimitive)?.booleanOrNull == true,
            onCheckedChange = { form.set(name, JsonPrimitive(it)) },
            name = name,
        )
        "SegmentedControl" -> PMSegmentedControl(
            label = props.text("label") ?: name ?: "",
            options = options(props).map { (value, label) -> PMSegmentedControlOption(value, label) },
            value = (values[name] as? JsonPrimitive)?.content,
            onChange = { form.set(name, JsonPrimitive(it)) },
        )
        "Rating" -> PMRating(
            label = props.text("label") ?: name ?: "",
            value = (values[name] as? JsonPrimitive)?.doubleOrNull,
            onChange = { form.set(name, it?.let(::JsonPrimitive) ?: JsonNull) },
            max = props.number("max"),
            name = name,
        )
        "Slider" -> PMSlider(
            value = (values[name] as? JsonPrimitive)?.doubleOrNull ?: props.number("min") ?: 0.0,
            onChange = { form.set(name, JsonPrimitive(it)) },
            min = props.number("min"),
            max = props.number("max"),
            step = props.number("step"),
            showValue = true,
            ariaLabel = props.text("aria-label") ?: props.text("label") ?: name,
        )
        else -> Unit
    }
}
