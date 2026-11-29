// The checks read a Kotlin file's syntax tree, as the web's red rules read
// TSX: a call by its name and the file's imports, a number by the unit after
// it, an argument by its name. They never ask the type checker, so they report
// the same in Android Studio while a file is half written, in `./gradlew lint`,
// and on a module whose dependencies do not resolve.
//
// Every check reads what the code writes out. A value read from the theme
// (`PM.theme.colors.accentBg.color`, `PM.theme.defaultDensity.spacing.s4`) or
// from a variable is not checked, because a native app may draw with the
// tokens directly (`docs/native.md`). A literal is checked, and so is a value
// Compose or Material names (`Color.Red`, `FontWeight.Bold`).
//
// A `PMBespoke` zone lifts every rule but `one-opener` and
// `no-undeclared-exceptions` for what is written inside its call, and a file
// that declares one may import a motion, chart or icon library.

package dev.polymorph.lint

import com.android.tools.lint.client.api.UElementHandler
import com.android.tools.lint.detector.api.Detector
import com.android.tools.lint.detector.api.JavaContext
import com.android.tools.lint.detector.api.SourceCodeScanner
import com.intellij.psi.PsiComment
import com.intellij.psi.PsiElement
import com.intellij.psi.util.PsiTreeUtil
import org.jetbrains.kotlin.psi.KtAnnotationEntry
import org.jetbrains.kotlin.psi.KtBinaryExpression
import org.jetbrains.kotlin.psi.KtCallExpression
import org.jetbrains.kotlin.psi.KtConstantExpression
import org.jetbrains.kotlin.psi.KtDotQualifiedExpression
import org.jetbrains.kotlin.psi.KtExpression
import org.jetbrains.kotlin.psi.KtFile
import org.jetbrains.kotlin.psi.KtNameReferenceExpression
import org.jetbrains.kotlin.psi.KtNamedFunction
import org.jetbrains.kotlin.psi.KtParenthesizedExpression
import org.jetbrains.kotlin.psi.KtPrefixExpression
import org.jetbrains.kotlin.psi.KtStringTemplateExpression
import org.jetbrains.kotlin.psi.KtTreeVisitorVoid
import org.jetbrains.kotlin.psi.KtValueArgument
import org.jetbrains.uast.UElement
import org.jetbrains.uast.UFile

class PolymorphDetector : Detector(), SourceCodeScanner {
    override fun getApplicableUastTypes(): List<Class<out UElement>> = listOf(UFile::class.java)

    override fun createUastHandler(context: JavaContext): UElementHandler =
        object : UElementHandler() {
            override fun visitFile(node: UFile) {
                val file = node.sourcePsi as? KtFile ?: return
                Checker(context, file).run()
            }
        }
}

// What the checks know.

/** Compose's and Android's named colours, which are the platform's and not the pairing's. */
private val namedColours = setOf(
    "Black", "DarkGray", "Gray", "LightGray", "White", "Red", "Green", "Blue", "Yellow", "Cyan",
    "Magenta", "BLACK", "DKGRAY", "GRAY", "LTGRAY", "WHITE", "RED", "GREEN", "BLUE", "YELLOW",
    "CYAN", "MAGENTA",
)

/** The colour functions of `Color`'s companion and of `android.graphics.Color`. */
private val colourFunctions = setOf("hsl", "hsv", "rgb", "argb", "parseColor", "valueOf", "luminance")

/** Material's controls that a member draws, with the members that draw them. */
private val materialControls: Map<String, String> = mapOf(
    "Button" to "`PMButton`",
    "ElevatedButton" to "`PMButton`",
    "FilledTonalButton" to "`PMButton`",
    "OutlinedButton" to "`PMButton`",
    "TextButton" to "`PMButton`",
    "IconButton" to "`PMButton` with `iconOnly`",
    "FilledIconButton" to "`PMButton` with `iconOnly`",
    "FilledTonalIconButton" to "`PMButton` with `iconOnly`",
    "OutlinedIconButton" to "`PMButton` with `iconOnly`",
    "IconToggleButton" to "`PMButton` with `pressed`",
    "FloatingActionButton" to "`PMButton`",
    "SmallFloatingActionButton" to "`PMButton`",
    "LargeFloatingActionButton" to "`PMButton`",
    "ExtendedFloatingActionButton" to "`PMButton`",
    "TextField" to "`PMInput`, `PMSearchInput` or `PMTextarea`",
    "OutlinedTextField" to "`PMInput`, `PMSearchInput` or `PMTextarea`",
    "BasicTextField" to "`PMInput` or `PMTextarea`",
    "SecureTextField" to "`PMPasswordInput`",
    "OutlinedSecureTextField" to "`PMPasswordInput`",
    "SearchBar" to "`PMSearchInput`",
    "DockedSearchBar" to "`PMSearchInput`",
    "Checkbox" to "`PMCheckbox`",
    "TriStateCheckbox" to "`PMCheckbox`",
    "RadioButton" to "`PMRadioGroup`",
    "Switch" to "`PMSwitch`",
    "Slider" to "`PMSlider`",
    "RangeSlider" to "`PMSlider`",
    "DropdownMenu" to "`PMMenu`",
    "DropdownMenuItem" to "`PMMenu`",
    "ExposedDropdownMenuBox" to "`PMSelect` or `PMCombobox`",
    "AlertDialog" to "`PMConfirmDialog` or `PMDialog`",
    "BasicAlertDialog" to "`PMConfirmDialog` or `PMDialog`",
    "Dialog" to "`PMDialog`",
    "ModalBottomSheet" to "`PMDrawer`",
    "DatePicker" to "`PMDatePicker`",
    "DatePickerDialog" to "`PMDatePicker`",
    "DateRangePicker" to "`PMDateRangePicker`",
    "TimePicker" to "`PMTimeInput`",
    "TimeInput" to "`PMTimeInput`",
    "TabRow" to "`PMTabs`",
    "ScrollableTabRow" to "`PMTabs`",
    "PrimaryTabRow" to "`PMTabs`",
    "SecondaryTabRow" to "`PMTabs`",
    "PrimaryScrollableTabRow" to "`PMTabs`",
    "SecondaryScrollableTabRow" to "`PMTabs`",
    "Tab" to "`PMTabs`",
    "LeadingIconTab" to "`PMTabs`",
    "SegmentedButton" to "`PMSegmentedControl`",
    "SingleChoiceSegmentedButtonRow" to "`PMSegmentedControl`",
    "MultiChoiceSegmentedButtonRow" to "`PMSegmentedControl`",
    "ModalNavigationDrawer" to "`PMAppShell`",
    "DismissibleNavigationDrawer" to "`PMAppShell`",
    "PermanentNavigationDrawer" to "`PMAppShell`",
)

/** The packages a control or a glyph is Material's or Compose's from. */
private val controlPackages = listOf(
    "androidx.compose.material3",
    "androidx.compose.material",
    "androidx.compose.foundation.text",
    "androidx.compose.ui.window",
)

/** The gesture modifiers, with what answers each. */
private val gestures: Map<String, String> = mapOf(
    "clickable" to "a tapped view has no control's states or TalkBack action. Use `PMButton`, or a `PMCard` with `href` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
    "combinedClickable" to "use `PMButton` or `PMContextMenu` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
    "selectable" to "use `PMRadioGroup`, `PMSegmentedControl` or `PMChoiceCard` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
    "toggleable" to "use `PMSwitch` or `PMCheckbox` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
    "triStateToggleable" to "use `PMCheckbox` (rung 1), or keep a one-off in `PMBespoke` (rung 4).",
    "pointerInput" to "a gesture no member makes. Keep a one-off in `PMBespoke` (rung 4).",
    "draggable" to "a drag no member makes. Keep a one-off in `PMBespoke` (rung 4).",
    "draggable2D" to "a drag no member makes. Keep a one-off in `PMBespoke` (rung 4).",
    "anchoredDraggable" to "a drag no member makes. Keep a one-off in `PMBespoke` (rung 4).",
    "transformable" to "a gesture no member makes. Keep a one-off in `PMBespoke` (rung 4).",
    "onKeyEvent" to "a key handler on a view. Members take their own keys (rung 1), or `PMBespoke` (rung 4).",
    "onPreviewKeyEvent" to "a key handler on a view. Members take their own keys (rung 1), or `PMBespoke` (rung 4).",
)

/** The page archetypes, each of which draws its PageHeader from its `title`. */
private val archetypes = setOf(
    "PMListPage", "PMDetailPage", "PMFormPage", "PMSettingsPage", "PMDashboard",
    "PMConversationPage", "PMMasterDetailPage", "PMSearchPage",
)

/** The calls a length is passed to, by its family. */
private val spaceCalls = setOf(
    "padding", "absolutePadding", "spacedBy", "offset", "absoluteOffset", "PaddingValues",
    "windowInsetsPadding", "contentPadding",
)
private val sizeCalls = setOf(
    "size", "width", "height", "requiredSize", "requiredWidth", "requiredHeight", "sizeIn",
    "widthIn", "heightIn", "requiredSizeIn", "requiredWidthIn", "requiredHeightIn", "defaultMinSize",
)
private val radiusCalls = setOf("RoundedCornerShape", "CutCornerShape", "AbsoluteRoundedCornerShape")
private val strokeCalls = setOf("border", "BorderStroke")
private val shadowCalls = setOf("shadow", "dropShadow", "innerShadow", "Shadow")

/** A member's name: `PM` and a capital, as every Compose member is named. */
private fun isMemberName(name: String?): Boolean =
    name != null && name.length > 2 && name.startsWith("PM") && name[2].isUpperCase()

private class Checker(val context: JavaContext, val file: KtFile) {
    /** The text ranges inside each `PMBespoke` call. */
    val zones = mutableListOf<IntRange>()
    val imports: List<String> = file.importDirectives.mapNotNull { it.importPath?.pathStr }
    /** The names the file declares: a function or a class of its own is not Material's. */
    val declared: Set<String> = file.declarations.mapNotNull { it.name }.toSet()
    val reported = mutableSetOf<Pair<String, Int>>()
    var first: Pair<String, PsiElement>? = null
    var second: Pair<String, PsiElement>? = null
    var archetype: String? = null

    /** The text ranges of `@Preview` functions, which Android Studio draws and the app never shows. */
    val previews: List<IntRange> = PsiTreeUtil.findChildrenOfType(file, KtNamedFunction::class.java)
        .filter { function ->
            function.annotationEntries.any { entry ->
                val name = entry.shortName?.asString().orEmpty()
                name.endsWith("Preview") || name.endsWith("Previews")
            }
        }
        .map { it.textRange.startOffset until it.textRange.endOffset }

    fun inPreview(element: PsiElement) = previews.any { element.textRange.startOffset in it }

    fun inZone(element: PsiElement) = zones.any { element.textRange.startOffset in it } || inPreview(element)

    fun report(rule: PolymorphRule, element: PsiElement, message: String) {
        if (!reported.add(rule.id to element.textRange.startOffset)) return
        context.report(rule.issue, element, context.getLocation(element), message)
    }

    fun style(element: PsiElement, message: String) {
        if (inZone(element)) return
        report(Rules.noRawStyles, element, message)
    }

    fun run() {
        findZones()
        readImports()
        file.accept(object : KtTreeVisitorVoid() {
            override fun visitCallExpression(expression: KtCallExpression) {
                super.visitCallExpression(expression)
                readCall(expression)
            }

            override fun visitDotQualifiedExpression(expression: KtDotQualifiedExpression) {
                super.visitDotQualifiedExpression(expression)
                readQualified(expression)
            }

            override fun visitAnnotationEntry(annotationEntry: KtAnnotationEntry) {
                super.visitAnnotationEntry(annotationEntry)
                readSuppression(annotationEntry)
            }

            override fun visitComment(comment: PsiComment) {
                super.visitComment(comment)
                readComment(comment)
            }
        })
        readOpeners()
    }

    // Zones, scopes and patches.

    fun findZones() {
        file.accept(object : KtTreeVisitorVoid() {
            override fun visitCallExpression(expression: KtCallExpression) {
                super.visitCallExpression(expression)
                val name = expression.calleeExpression?.text
                if (name == "PMBespoke") {
                    val start = (expression.valueArgumentList ?: expression.lambdaArguments.firstOrNull())
                        ?.textRange?.startOffset ?: return
                    zones += start until expression.textRange.endOffset
                    declare(expression, 4, "Bespoke", argument(expression, "reason", 0)?.let(::written))
                }
                if (name == "PMDensityScope" || name == "PMToneScope") {
                    val value = argument(expression, "value", null)?.text?.substringAfterLast('.')
                    declare(expression, 2, name.removePrefix("PM"), value?.replaceFirstChar(Char::lowercase))
                }
                if (isMemberName(name)) {
                    argument(expression, "patch", null)?.let { declare(it, 3, "patch", it.text) }
                }
            }
        })
    }

    fun declare(element: PsiElement, rung: Int, what: String, why: String?) {
        report(
            Rules.declaredException,
            element,
            "Declared exception, rung $rung: $what. ${why ?: "(no reason written out)"}",
        )
    }

    /** A call's argument by its name, or at a position when it has none. */
    fun argument(call: KtCallExpression, name: String, position: Int?): KtExpression? {
        val arguments = call.valueArguments
        arguments.firstOrNull { it.getArgumentName()?.asName?.asString() == name }?.let {
            return it.getArgumentExpression()
        }
        if (position == null) return null
        return arguments.filter { it.getArgumentName() == null }.getOrNull(position)?.getArgumentExpression()
    }

    /** What an expression writes out: a string's text, strings joined by `+`, or the code. */
    fun written(expression: KtExpression): String {
        if (expression is KtStringTemplateExpression && !expression.hasInterpolation()) {
            return expression.entries.joinToString("") { it.text }
        }
        if (expression is KtBinaryExpression && expression.operationReference.text == "+") {
            val left = expression.left?.let(::written) ?: ""
            val right = expression.right?.let(::written) ?: ""
            return left + right
        }
        return expression.text
    }

    // Imports.

    fun readImports() {
        if (zones.isNotEmpty()) return
        for (directive in file.importDirectives) {
            val path = directive.importPath?.pathStr ?: continue
            val element = directive.importedReference ?: directive
            when {
                path.startsWith("androidx.compose.animation") || path.contains("lottie") ||
                    path.startsWith("app.rive") -> report(
                    Rules.noExternalMotion,
                    element,
                    "Unexpected motion library `$path`. Members animate with the pairing's motion (rung 1); " +
                        "a one-off goes in `PMBespoke`, in a file that declares it (rung 4).",
                )
                Regex("""(^|\.)(charts?|charting|vico|koalaplot)(\.|$)""").containsMatchIn(path) -> report(
                    Rules.noExternalDataviz,
                    element,
                    "Unexpected chart library `$path`. A chart is a chart member where Android draws one " +
                        "(rung 1); a library goes in `PMBespoke`, in a file that declares it (rung 4).",
                )
                !path.startsWith("androidx.compose.material.icons") &&
                    Regex("""(^|\.)icons?(\.|$)""", RegexOption.IGNORE_CASE).containsMatchIn(path) -> report(
                    Rules.noExternalIcons,
                    element,
                    "Unexpected icon set `$path`. A glyph is `PMIcon` with a role (rung 1); a meaning no " +
                        "role has becomes a new role in polymorph's icon set (rung 5).",
                )
            }
        }
    }

    /** Whether a name the file calls is the one a package declares: imported by name, or by `*`. */
    fun importedFrom(name: String, packages: List<String>): Boolean =
        name !in declared && imports.any { path ->
            packages.any { path == "$it.$name" || path == "$it.*" }
        }

    // Calls: controls, glyphs, colours, fonts, gestures, members.

    fun readCall(call: KtCallExpression) {
        val name = call.calleeExpression?.text ?: return
        val parent = call.parent
        val qualified = parent is KtDotQualifiedExpression && parent.selectorExpression == call
        val receiver = if (qualified) (parent as KtDotQualifiedExpression).receiverExpression.text else null

        if (name in archetypes || name == "PMPageHeader" || name == "PMHero") seeOpener(name, call)
        if (inZone(call)) return

        val packaged = receiver != null && controlPackages.any { receiver == it }
        val material = packaged || (!qualified && importedFrom(name, controlPackages))
        materialControls[name]?.let { members ->
            if (material) {
                report(
                    Rules.noRawInteractive,
                    call.calleeExpression ?: call,
                    "Unexpected `$name`. Use $members (rung 1): it carries the control's states, its touch " +
                        "area and what TalkBack reads.",
                )
            }
        }
        if (name == "Icon" && material) {
            report(
                Rules.noExternalIcons,
                call.calleeExpression ?: call,
                "Unexpected `Icon`. A glyph is `PMIcon` with a role (rung 1): it takes the icon set's " +
                    "size and colour from the theme.",
            )
        }

        if (name == "Color" && name !in declared && (receiver == null || receiver.endsWith("graphics"))) {
            style(
                call.calleeExpression ?: call,
                "Unexpected colour `Color(…)`: a colour made in application code. Use a member's `tone` " +
                    "(rung 1), or a role the theme holds, `PM.theme.colors.<role>.color`.",
            )
        }
        if (name == "colorResource" || (name == "getColor" && receiver == "ContextCompat")) {
            style(
                call.calleeExpression ?: call,
                "Unexpected colour `$name(…)`: a resource's colour, not the pairing's. Use a member's " +
                    "`tone` (rung 1), or a role the theme holds, `PM.theme.colors.<role>.color`.",
            )
        }
        if ((name == "TextStyle" || name == "FontFamily" || name == "Font") && !qualified &&
            importedFrom(name, listOf("androidx.compose.ui.text", "androidx.compose.ui.text.font"))
        ) {
            style(call.calleeExpression ?: call, fontMessage("$name(…)"))
        }

        gestures[name]?.let { answer ->
            if (qualified) report(Rules.noRawInteractive, call.calleeExpression ?: call, "Unexpected `.$name`: $answer")
        }

        if (isMemberName(name) && !qualified) readMember(name, call)
    }

    fun readMember(name: String, call: KtCallExpression) {
        for (argument in call.valueArguments) {
            when (argument.getArgumentName()?.asName?.asString()) {
                "modifier" -> style(
                    argument,
                    "Unexpected `modifier` on `$name`: a member draws itself from the theme. Use its props " +
                        "(rung 1), place it with `PMStack` or `PMInline` (rung 1), or `PMBespoke` (rung 4).",
                )
                "trailingIcon" -> readTrailingIcon(argument)
            }
        }
    }

    fun readTrailingIcon(argument: KtValueArgument) {
        val value = argument.getArgumentExpression() as? KtDotQualifiedExpression ?: return
        if (value.receiverExpression.text != "PMIconRole") return
        val role = rolesByEntry[value.selectorExpression?.text] ?: return
        if (role in trailingRoles) return
        val allowed = trailingRoles.sorted()
        report(
            Rules.trailingIcon,
            value,
            "Unexpected trailing icon \"$role\" on `PMButton`: an icon leads its label. Use `icon` (rung 1). " +
                "Only ${allowed.dropLast(1).joinToString(", ")} and ${allowed.last()} follow it.",
        )
    }

    fun fontMessage(found: String) =
        "Unexpected font `$found`: type is the system's. Use `PMHeading` with `level` or `PMText` with " +
            "`size` (rung 1), or a step the theme holds, `PM.theme.text.<step>`."

    // Qualified names: lengths, colours, fonts, glyphs.

    fun readQualified(expression: KtDotQualifiedExpression) {
        if (inZone(expression)) return
        val selector = expression.selectorExpression
        val selected = (selector as? KtNameReferenceExpression)?.getReferencedName()
        val receiver = expression.receiverExpression

        if (selected in setOf("dp", "sp", "em") && isNumberWrittenOut(receiver)) {
            if (!isZero(receiver)) style(expression, lengthMessage(expression.text, selected!!, expression))
            return
        }

        val owner = receiver.text
        if (owner == "Color" || owner.endsWith(".Color")) {
            val called = (selector as? KtCallExpression)?.calleeExpression?.text
            when {
                selected != null && selected in namedColours -> style(
                    expression,
                    "Unexpected colour `Color.$selected`: the platform's, not the pairing's. Use a member's " +
                        "`tone` (rung 1), or a role the theme holds, `PM.theme.colors.<role>.color`.",
                )
                called != null && called in colourFunctions -> style(
                    expression,
                    "Unexpected colour `Color.$called(…)`: a colour made in application code. Use a member's " +
                        "`tone` (rung 1), or a role the theme holds, `PM.theme.colors.<role>.color`.",
                )
            }
            return
        }

        if ((owner == "FontWeight" || owner == "FontFamily" || owner == "FontStyle") && selected != null &&
            selected.first().isUpperCase()
        ) {
            style(expression, fontMessage("$owner.$selected"))
            return
        }

        // `Icons.Outlined.Delete`, once, at the whole name.
        if (expression.parent !is KtDotQualifiedExpression && rootName(expression) == "Icons" && selected != null) {
            val roles = rolesByVector[selected].orEmpty()
            val answer = if (roles.isEmpty()) {
                "A glyph is `PMIcon` with a role (rung 1); a meaning no role has becomes a new role (rung 5)."
            } else {
                "A glyph is `PMIcon` with a role: `$selected` is " +
                    roles.joinToString(" or ") { role -> "`PMIconRole.${entryOf(role)}`" } + " (rung 1)."
            }
            report(Rules.noExternalIcons, expression, "Unexpected glyph `${expression.text}`. $answer")
        }
    }

    fun entryOf(role: String): String = rolesByEntry.entries.first { it.value == role }.key

    /** The first name of a qualified expression: `Icons` in `Icons.AutoMirrored.Outlined.ArrowBack`. */
    fun rootName(expression: KtDotQualifiedExpression): String? {
        var receiver: KtExpression = expression.receiverExpression
        while (receiver is KtDotQualifiedExpression) receiver = receiver.receiverExpression
        return (receiver as? KtNameReferenceExpression)?.getReferencedName()
    }

    /** Whether an expression is a number written out: a literal, its negation, arithmetic on literals. */
    fun isNumberWrittenOut(expression: KtExpression?): Boolean = when (expression) {
        is KtConstantExpression -> expression.text.firstOrNull()?.isDigit() == true
        is KtPrefixExpression -> isNumberWrittenOut(expression.baseExpression)
        is KtParenthesizedExpression -> isNumberWrittenOut(expression.expression)
        is KtBinaryExpression -> expression.operationReference.text in setOf("+", "-", "*", "/") &&
            isNumberWrittenOut(expression.left) && isNumberWrittenOut(expression.right)
        else -> false
    }

    fun isZero(expression: KtExpression): Boolean =
        expression is KtConstantExpression &&
            expression.text.trimEnd('f', 'F', 'L').replace("_", "").toDoubleOrNull() == 0.0

    /** The family of a length: by its unit, then by the call it is passed to. */
    fun lengthMessage(found: String, unit: String, at: PsiElement): String {
        if (unit != "dp") return fontMessage(found)
        var parent: PsiElement? = at.parent
        var called: String? = null
        while (parent != null && parent !is KtFile) {
            if (parent is KtCallExpression) {
                called = parent.calleeExpression?.text
                break
            }
            parent = parent.parent
        }
        return when (called) {
            in sizeCalls ->
                "Unexpected size `$found`: members size themselves and the archetypes set the measure. " +
                    "Compose `PMStack`, `PMGrid` or a page archetype (rung 1), or `PMBespoke` (rung 4)."
            in radiusCalls ->
                "Unexpected radius `$found`: a radius is the system's. `PMCard` and `PMImage` round " +
                    "themselves (rung 1), or use a radius the theme holds, `PM.theme.radius.<step>`."
            in strokeCalls ->
                "Unexpected width `$found`: a border is the system's. `PMCard` and `PMSeparator` draw " +
                    "their own (rung 1), or keep a one-off in `PMBespoke` (rung 4)."
            in shadowCalls ->
                "Unexpected length `$found`: a shadow is the system's. `PMCard` takes the pairing's " +
                    "elevation (rung 1), or use one the theme holds, `PM.theme.shadows`."
            else ->
                "Unexpected length `$found`: spacing is the theme's. Use `PMStack` or `PMInline` with " +
                    "`gap` and `p` (rung 1), or a step the theme holds, `PM.theme.defaultDensity.spacing.<step>`."
        }
    }

    // One opener.

    fun seeOpener(name: String, call: KtCallExpression) {
        if (inPreview(call)) return
        if (call.parent is KtDotQualifiedExpression && (call.parent as KtDotQualifiedExpression).selectorExpression == call) return
        if (name in archetypes) {
            archetype = archetype ?: name
            return
        }
        val seen = first
        if (seen == null) {
            first = name to (call.calleeExpression ?: call)
        } else if (second == null && name != seen.first) {
            second = name to (call.calleeExpression ?: call)
        }
    }

    fun readOpeners() {
        val first = first ?: return
        val second = second ?: return
        val advice = archetype?.let { "`$it` draws its PageHeader from its `title`: keep that and drop both here (rung 1)." }
            ?: "Keep `PMPageHeader` on a working screen or `PMHero` on an opening page (rung 1)."
        report(
            Rules.oneOpener,
            second.second,
            "Unexpected `${second.first}` beside `${first.first}`: each draws the page's title heading. $advice",
        )
    }

    // Annotations and comments that try to turn a rule off.

    fun readSuppression(entry: KtAnnotationEntry) {
        val name = entry.shortName?.asString() ?: return
        if (name != "Suppress" && name != "SuppressLint" && name != "SuppressWarnings") return
        if (entry.valueArguments.none { it.getArgumentExpression()?.text?.contains("Polymorph") == true }) return
        report(Rules.noUndeclaredExceptions, entry, undeclared)
    }

    fun readComment(comment: PsiComment) {
        val text = comment.text.lowercase()
        val tries = Regex("""noinspection\s+[\w, ]*polymorph""").containsMatchIn(text) ||
            Regex("""polymorph[\w/-]*\s*:?\s*(disable|ignore)""").containsMatchIn(text) ||
            Regex("""(disable|ignore)[\w-]*\s*:?\s*polymorph""").containsMatchIn(text)
        if (tries) report(Rules.noUndeclaredExceptions, comment, undeclared)
    }

    val undeclared =
        "Unexpected suppression: nothing turns a red rule off. Declare the exception: `PMBespoke` with its " +
            "`reason` (rung 4), which the inventory lists."
}
