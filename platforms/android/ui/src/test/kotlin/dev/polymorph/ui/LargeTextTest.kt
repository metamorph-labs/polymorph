package dev.polymorph.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.mutableStateOf
import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import dev.polymorph.tokens.PMThemes
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.width
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.v2.runComposeUiTest
import org.jetbrains.skia.Bitmap
import kotlin.test.Test
import kotlin.test.assertContentEquals
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/**
 * What a member draws at a font scale of 2, Android's largest, where it differs from what its
 * text alone would do.
 */
@OptIn(ExperimentalTestApi::class)
class LargeTextTest {
    /** The pixels of `content` under the default pairing in light mode, 120 by 80 dp at `fontScale`. */
    private fun pixels(fontScale: Float, content: @Composable () -> Unit): ByteArray {
        val scene = ImageComposeScene(240, 160, Density(Harness.SCALE)) {
            CompositionLocalProvider(LocalDensity provides Density(Harness.SCALE, fontScale)) {
                Harness.Scene(Harness.passes.first()) { content() }
            }
        }
        try {
            return assertNotNull(Bitmap.makeFromImage(Harness.settle(scene)).readPixels())
        } finally {
            scene.close()
        }
    }

    /**
     * An Avatar's initials are a picture of the name, sized with the circle: at a font scale of 2
     * the avatar draws exactly what it draws at 1, where the letters used to outgrow the circle
     * and be cut by it.
     */
    @Test
    fun anAvatarsInitialsKeepTheirSizeAtLargeText() {
        for (size in PMControlSize.entries) {
            val drawn = { scale: Float -> pixels(scale) { PMAvatar(name = "Grace Moreno", size = size) } }
            assertContentEquals(drawn(1f), drawn(2f), "the $size avatar changed at a font scale of 2")
        }
    }

    /**
     * SplitButton at a large font scale: the chevron half is as tall as the primary half, whose
     * label grew, where it used to keep the size's height beside it. The scale is 3, so the
     * halves outgrow the hit target each already reserves.
     */
    @Test
    fun aSplitButtonsHalvesStayOneHeightAtLargeText() = runComposeUiTest {
        setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, 3f)) {
                Harness.Scene(Harness.passes.first()) {
                    PMSplitButton(
                        entries = listOf(PMMenuEntry.Item(PMMenuItemEntry(label = "Resolve as duplicate", onSelect = {}))),
                        label = "Resolve",
                        menuLabel = "More resolve options",
                    )
                }
            }
        }
        waitForIdle()
        val primary = onNode(hasContentDescription("Resolve") and hasClickAction()).fetchSemanticsNode().size.height
        val chevron = onNode(hasContentDescription("More resolve options")).fetchSemanticsNode().size.height
        assertEquals(primary, chevron, "the halves are $primary and $chevron px tall")
    }

    /** The Stat nodes' bounds in a Dashboard 360dp wide at `fontScale`, in order. */
    private fun statBounds(fontScale: Float): List<androidx.compose.ui.geometry.Rect> {
        var bounds = emptyList<androidx.compose.ui.geometry.Rect>()
        runComposeUiTest {
            setContent {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale)) {
                    Harness.Scene(Harness.passes.first()) {
                        androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.width(360.dp)) {
                            PMDashboard(
                                loadStatus = PMLoadStatus.Ready,
                                primary = {},
                                stats = listOf(
                                    PMStatProps(label = "In the waiting room", value = "12"),
                                    PMStatProps(label = "No-shows", value = "3", description = "this week"),
                                ),
                                title = "Today",
                            )
                        }
                    }
                }
            }
            waitForIdle()
            bounds = onAllNodes(identity("Stat")).fetchSemanticsNodes().map { it.boundsInRoot }
        }
        return bounds
    }

    /** The nodes whose identity is `name`. */
    private fun identity(name: String) = androidx.compose.ui.test.SemanticsMatcher("member $name") { node ->
        node.config.getOrNull(PMMemberKey)?.name == name
    }

    /**
     * Dashboard's stat row on a phone: two stats side by side at a font scale of 1, and one to a
     * row at 2, where a half-width card would break "WAITING" inside itself.
     */
    @Test
    fun aDashboardsStatRowDropsToOneColumnWhenItsWordsDoNotFit() {
        val one = statBounds(1f)
        assertEquals(one[0].top, one[1].top, "at a font scale of 1 the two stats share a row")
        val two = statBounds(2f)
        assertTrue(two[1].top >= two[0].bottom, "at a font scale of 2 the second stat shares the first one's row")
    }

    /** The bounds of a five-step Stepper's labels, 360dp wide at `fontScale`, in order. */
    private fun stepBounds(
        fontScale: Float,
        labels: List<String> = listOf("Patient", "Service", "Doctor", "Time", "Confirm"),
        descriptions: List<String?> = labels.map { null },
        width: Int = 360,
    ): List<androidx.compose.ui.geometry.Rect> {
        var bounds = emptyList<androidx.compose.ui.geometry.Rect>()
        runComposeUiTest {
            setContent {
                val density = LocalDensity.current
                CompositionLocalProvider(LocalDensity provides Density(density.density, fontScale)) {
                    Harness.Scene(Harness.passes.first()) {
                        androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.width(width.dp)) {
                            PMStepper(activeIndex = 1.0, steps = labels.mapIndexed { at, label -> PMStep(label, description = descriptions[at]) })
                        }
                    }
                }
            }
            waitForIdle()
            bounds = labels.map { label ->
                // The row's inline form is composed to be measured and never placed: the drawn label is the placed one.
                onAllNodes(hasContentDescription("$label,", substring = true), useUnmergedTree = true)
                    .fetchSemanticsNodes().map { it.boundsInRoot }.first { it.width > 0f }
            }
        }
        return bounds
    }

    /**
     * Stepper on a phone: five steps in one row at a font scale of 1, and stacked one to a row
     * at 2, where a fifth of the width would break "Service" inside itself.
     */
    @Test
    fun aSteppersStepsStackWhenAWordWouldBreak() {
        val one = stepBounds(1f)
        assertTrue(one.all { it.top == one[0].top }, "at a font scale of 1 the steps share a row")
        val two = stepBounds(2f)
        assertTrue(two.zipWithNext().all { (a, b) -> b.top >= a.bottom }, "at a font scale of 2 a step shares a row")
        // An invoicing app's setup, in a page's column, at the font scale where its words first break.
        val setup = stepBounds(
            1.3f,
            labels = listOf("You", "Business", "First invoice", "Team", "Plan"),
            descriptions = listOf("Who is invoicing", "Where and how", "A draft to start from", "Optional", "Starter is free"),
            width = 320,
        )
        assertTrue(setup.zipWithNext().all { (a, b) -> b.top >= a.bottom }, "at a font scale of 1.3 a setup step shares a row")
    }

    /**
     * A Stepper's numbers keep their size at a font scale of 2, inside a disc that keeps its
     * own, where they used to outgrow it and be cut.
     */
    @Test
    fun aSteppersNumbersKeepTheirSizeAtLargeText() {
        val drawn = { scale: Float ->
            pixels(scale) {
                PMStepper(activeIndex = 0.0, orientation = PMStepperOrientation.Vertical, steps = listOf(PMStep("A"), PMStep("B")))
            }
        }
        // The first mark, 24dp square at the start, left of the label, which does grow.
        val mark = { bytes: ByteArray -> (0 until 48).flatMap { y -> (0 until 48 * 4).map { bytes[y * 240 * 4 + it] } } }
        assertEquals(mark(drawn(1f)), mark(drawn(2f)), "the first mark changed at a font scale of 2")
    }

    /**
     * FormField's `labelEnd` at a font scale of 2 on a phone: the link moves under the label,
     * which keeps "Password" on one line, where the label used to be squeezed to "Passw / ord".
     */
    @Test
    fun aFormFieldsLabelEndMovesUnderTheLabelAtLargeText() = runComposeUiTest {
        val scale = mutableStateOf(1f)
        setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, scale.value)) {
                Harness.Scene(Harness.passes.first()) {
                    androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.width(320.dp)) {
                        PMFormField(
                            label = "Password",
                            labelEnd = { PMLink(children = "Forgot password?", href = "/reset", variant = PMLinkVariant.Standalone) },
                        ) { PMInput(type = PMInputType.Password) }
                    }
                }
            }
        }
        waitForIdle()
        val label = { onNode(androidx.compose.ui.test.hasText("Password"), useUnmergedTree = true).fetchSemanticsNode().boundsInRoot }
        val link = { onAllNodes(androidx.compose.ui.test.hasText("Forgot password?"), useUnmergedTree = true).fetchSemanticsNodes().first().boundsInRoot }
        assertEquals(label().center.y, link().center.y, 1f, "at a font scale of 1 the link is not beside the label")
        scale.value = 2f
        waitForIdle()
        assertTrue(link().top >= label().bottom, "at a font scale of 2 the link at ${link()} is beside the label at ${label()}")
        val oneLine = onNode(androidx.compose.ui.test.hasText("Password"), useUnmergedTree = true)
            .fetchSemanticsNode().let { node ->
                val results = mutableListOf<androidx.compose.ui.text.TextLayoutResult>()
                node.config[androidx.compose.ui.semantics.SemanticsActions.GetTextLayoutResult].action?.invoke(results)
                results.first().lineCount
            }
        assertEquals(1, oneLine, "the label breaks inside a word")
    }

    /**
     * At a font scale of 2 a ProviderButton's and a Button's long label wraps and the button grows
     * to hold it, as Material's Button does, where it used to be cut to "Continue with Goo…": each
     * is taller than a one-word button beside it. At a scale of 1 both keep one line.
     */
    @Test
    fun aButtonsLabelWrapsAtLargeText() {
        for (scale in listOf(1f, 2f)) {
            runComposeUiTest {
                setContent {
                    val density = LocalDensity.current
                    CompositionLocalProvider(LocalDensity provides Density(density.density, scale)) {
                        Harness.Scene(Harness.passes.first()) {
                            androidx.compose.foundation.layout.Column(androidx.compose.ui.Modifier.width(300.dp)) {
                                PMProviderButton(label = "Continue with Google", provider = PMProviderButtonProvider.Google)
                                PMButton(label = "Load sample invoices for the year")
                                PMButton(label = "Go")
                            }
                        }
                    }
                }
                waitForIdle()
                val height = { name: String -> onNode(hasContentDescription(name)).fetchSemanticsNode().size.height }
                val one = height("Go")
                for (name in listOf("Continue with Google", "Load sample invoices for the year")) {
                    if (scale > 1f) {
                        assertTrue(height(name) > one, "at a font scale of $scale \"$name\" is ${height(name)} px tall, a one-line button $one")
                    } else {
                        assertEquals(one, height(name), "at a font scale of 1 \"$name\" is not one line")
                    }
                }
            }
        }
    }

    /**
     * Breadcrumbs at a font scale of 2 on a phone: the crumb between the first and the current
     * page narrows to `space.6` and no further, where it used to give up its whole width and
     * leave two separators side by side.
     */
    @Test
    fun aBreadcrumbsMiddleCrumbKeepsItsFloorAtLargeText() = runComposeUiTest {
        setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, 2f)) {
                Harness.Scene(Harness.passes.first()) {
                    androidx.compose.foundation.layout.Box(androidx.compose.ui.Modifier.width(320.dp)) {
                        PMBreadcrumbs(
                            items = listOf(
                                PMBreadcrumbItem(href = "#engineering", label = "Engineering"),
                                PMBreadcrumbItem(href = "#runbooks", label = "Runbooks"),
                                PMBreadcrumbItem(label = "Incident response"),
                            ),
                        )
                    }
                }
            }
        }
        waitForIdle()
        val middle = onNode(androidx.compose.ui.test.hasText("Runbooks") and hasClickAction()).fetchSemanticsNode().size.width
        val floor = with(density) { PMThemes.default.defaultDensity.spacing.s6.roundToPx() }
        assertTrue(middle >= floor, "the middle crumb is ${middle}px wide, under the ${floor}px floor")
    }

    /** How the row narrows its crumbs: the middle ones first, in proportion, none below the floor. */
    @Test
    fun breadcrumbsNarrowTheMiddleFirst() {
        val widths = mutableListOf(100, 80, 40, 120)
        assertEquals(0, PMBreadcrumbsFit.narrow(widths, listOf(1, 2), 24, 36))
        assertEquals(listOf(100, 52, 32, 120), widths)
        assertEquals(30, PMBreadcrumbsFit.narrow(widths, listOf(1, 2), 24, 66))
        assertEquals(listOf(100, 24, 24, 120), widths)
    }
}
