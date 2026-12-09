package dev.polymorph.ui

import androidx.compose.ui.ImageComposeScene
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import kotlin.test.Test
import kotlin.test.assertTrue

/**
 * Every states fixture entry answers its intrinsic widths with no bound on them, as a SettingsRow
 * asks its control and a `Row` with `IntrinsicSize` asks its children. A member built on a
 * `SubcomposeLayout` (a lazy list, a pager) cannot answer, which Compose reports by name; any other
 * failure is a layout that does arithmetic on an unbounded width.
 */
class IntrinsicMeasureTest {
    @Test
    fun everyEntryAnswersAnUnboundedIntrinsicWidth() {
        val faults = mutableListOf<String>()
        for (fixture in Harness.fixtures) {
            for (entry in fixture.entries) {
                val scene = ImageComposeScene(Harness.px(Harness.WIDTH), Harness.px(Harness.TALLEST), Density(Harness.SCALE)) {
                    Harness.Scene(Harness.passes.first()) {
                        Layout({ entry.render() }) { measurables, constraints ->
                            for (measurable in measurables) {
                                measurable.maxIntrinsicWidth(Constraints.Infinity)
                                measurable.minIntrinsicWidth(Constraints.Infinity)
                            }
                            val placeables = measurables.map { it.measure(constraints.copy(minWidth = 0, minHeight = 0)) }
                            layout(constraints.maxWidth, constraints.maxHeight) { placeables.forEach { it.place(0, 0) } }
                        }
                    }
                }
                try {
                    Harness.settle(scene)
                } catch (fault: IllegalStateException) {
                    if (fault.message?.contains("SubcomposeLayout") != true) faults += "${fixture.member} — ${entry.name}: $fault"
                } catch (fault: IllegalArgumentException) {
                    faults += "${fixture.member} — ${entry.name}: $fault"
                } finally {
                    scene.close()
                }
            }
        }
        assertTrue(faults.isEmpty(), faults.joinToString("\n"))
    }
}
