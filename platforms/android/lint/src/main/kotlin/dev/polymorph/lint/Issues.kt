// The red rules for Compose application code, one Lint issue each. Each is a
// decision the web's red rules make (`docs/rules.md`), and its id is its web
// twin's name in Lint's spelling: `polymorph/no-raw-styles` is
// `PolymorphNoRawStyles`. None can be suppressed: `@Suppress`, `@SuppressLint`
// and `//noinspection` turn none of them off, and each is itself reported as an
// undeclared exception. An exception is a `PMBespoke` zone, which the
// informational `PolymorphDeclaredException` lists as the web's inventory does.

package dev.polymorph.lint

import com.android.tools.lint.client.api.IssueRegistry
import com.android.tools.lint.client.api.Vendor
import com.android.tools.lint.detector.api.CURRENT_API
import com.android.tools.lint.detector.api.Category
import com.android.tools.lint.detector.api.Implementation
import com.android.tools.lint.detector.api.Issue
import com.android.tools.lint.detector.api.Scope
import com.android.tools.lint.detector.api.Severity

private val implementation = Implementation(PolymorphDetector::class.java, Scope.JAVA_FILE_SCOPE)

private val category = Category.create("Polymorph", 90)

/** One red rule: its web twin's name, Lint's id for it, and the issue Lint reports. */
class PolymorphRule(val name: String, summary: String, explanation: String, severity: Severity) {
    val id: String = "Polymorph" + name.split('-').joinToString("") { it.replaceFirstChar(Char::uppercase) }
    val issue: Issue = Issue.create(
        id = id,
        briefDescription = "polymorph/$name: $summary",
        explanation = explanation,
        implementation = implementation,
        moreInfo = "https://github.com/metamorph-labs/polymorph/blob/main/docs/rules.md",
        category = category,
        priority = 8,
        severity = severity,
        // No `androidSpecific`: an issue marked not Android-specific is a JDK one, which an
        // Android module's report leaves out. The platforms follow the implementation's scope.
        // An empty list: no annotation or comment suppresses a red rule.
        suppressAnnotations = emptyList(),
    )
}

object Rules {
    val noRawStyles = PolymorphRule(
        "no-raw-styles",
        "a colour, a font or a length written in application code, and a style passed to a member",
        "Colour, type and spacing are the pairing's. Compose the members, which read them from " +
            "the theme, or read a value the theme holds (`PM.theme`). A literal colour, a Material " +
            "or Compose colour, a font weight or family, and a number with a unit are refused, and " +
            "so is a `modifier` passed to a member, which draws itself.",
        Severity.ERROR,
    )
    val noRawInteractive = PolymorphRule(
        "no-raw-interactive",
        "a Material control or a gesture where a member exists",
        "A member carries a control's states, its touch area and what TalkBack reads. A Material " +
            "button, field, check box, switch, slider, menu, dialog, sheet, tab row or drawer is " +
            "refused where a member draws it, and so is a click, toggle or pointer handler on a " +
            "plain view. Material's navigation bar and rail are the app's.",
        Severity.ERROR,
    )
    val noExternalIcons = PolymorphRule(
        "no-external-icons",
        "a glyph or an icon set outside the icon gateway",
        "A glyph is `PMIcon` with a role, so its meaning, its size and its colour are the system's. " +
            "Compose's icon library and any other icon set are refused.",
        Severity.ERROR,
    )
    val noExternalMotion = PolymorphRule(
        "no-external-motion",
        "an animation or a motion library",
        "Members animate their own state with the pairing's motion. Compose's animation " +
            "packages and other motion libraries are refused outside a `PMBespoke` zone's file.",
        Severity.ERROR,
    )
    val noExternalDataviz = PolymorphRule(
        "no-external-dataviz",
        "a chart library",
        "A chart is a chart member drawn in the pairing. A chart library is refused outside a " +
            "`PMBespoke` zone's file.",
        Severity.ERROR,
    )
    val oneOpener = PolymorphRule(
        "one-opener",
        "one file that draws both PMPageHeader and PMHero",
        "Each draws the page's title heading, so a page composes one of them.",
        Severity.ERROR,
    )
    val trailingIcon = PolymorphRule(
        "trailing-icon",
        "a trailing icon that is not a direction or a disclosure",
        "An icon leads its label. Only the roles `design/icons.json` marks trailing follow it.",
        Severity.WARNING,
    )
    val noUndeclaredExceptions = PolymorphRule(
        "no-undeclared-exceptions",
        "an annotation or a comment that tries to turn a rule off",
        "No annotation or comment turns a red rule off. An exception is declared with " +
            "`PMBespoke` and its `reason`, which the inventory lists.",
        Severity.ERROR,
    )
    val declaredException = PolymorphRule(
        "declared-exception",
        "a declared exception, as the inventory lists it",
        "A `PMBespoke` zone (rung 4), a `PMDensityScope` or `PMToneScope` (rung 2) or a `patch` " +
            "(rung 3). Each is lawful; the list is how a reviewer finds them.",
        Severity.INFORMATIONAL,
    )

    val all: List<PolymorphRule> = listOf(
        noRawStyles,
        noRawInteractive,
        noExternalIcons,
        noExternalMotion,
        noExternalDataviz,
        oneOpener,
        trailingIcon,
        noUndeclaredExceptions,
        declaredException,
    )
}

class PolymorphIssueRegistry : IssueRegistry() {
    override val issues: List<Issue> = Rules.all.map { it.issue }
    override val api: Int = CURRENT_API
    override val minApi: Int = 12
    override val vendor: Vendor = Vendor(
        vendorName = "Polymorph",
        identifier = "dev.polymorph:lint",
        feedbackUrl = "https://github.com/metamorph-labs/polymorph/issues",
    )
}
