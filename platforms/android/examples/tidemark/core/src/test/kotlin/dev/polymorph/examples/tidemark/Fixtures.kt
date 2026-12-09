package dev.polymorph.examples.tidemark

/** Noon UTC on 3 December 2026, the moment the web's own tests start at. */
const val NOW = 1_796_299_200_000L
val SEED_DAY = Time.dayOfMs(NOW)

/** The stream at `NOW`, made once for the whole run. */
val testData: Dataset by lazy { generate(SEED_DAY) }

fun testContext(
    segments: List<Segment> = emptyList(),
    workspace: Workspace = Workspace(WeekStart.Monday, 0),
    annotations: List<Annotation> = emptyList(),
) = RunContext(testData, segments, workspace, 1.0, annotations) { day, grain -> "${grain.value}:$day" }
