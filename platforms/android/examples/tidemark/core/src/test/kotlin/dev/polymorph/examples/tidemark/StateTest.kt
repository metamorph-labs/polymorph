package dev.polymorph.examples.tidemark

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNull
import kotlin.test.assertSame
import kotlin.test.assertTrue

class StateTest {
    private fun seeded() = Seed.seedState(NOW).copy(accountId = "noor")

    @Test
    fun theSeededWorkspaceIsLivedIn() {
        val state = seeded()
        assertTrue(state.reports.size > 24)
        assertEquals(7, state.reports.map { it.def.kind }.toSet().size)
        assertEquals(6, state.pins.size)
        assertTrue(state.segments.size > 4)
        assertEquals(5, state.annotations.size)
        for (pin in state.pins) assertTrue(state.reports.any { it.id == pin.reportId })
        for (report in state.reports) assertTrue(report.folderId == null || state.folders.any { it.id == report.folderId })
        assertEquals(Time.isoOfDay(SEED_DAY - 150), state.annotations.first { it.id == "n-launch" }.date)
        assertTrue(Reports.fault(state.report("r-broken")!!.def)!!.contains("pageviews"))
        for (report in state.reports.filter { it.id != "r-broken" }) assertNull(Reports.fault(report.def), report.id)
    }

    @Test
    fun everySeededReportRuns() {
        val state = seeded()
        val context = testContext(segments = state.segments, annotations = state.annotations)
        for (report in state.reports.filter { Reports.fault(it.def) == null }) {
            val result = Reports.run(report.def, context)
            assertTrue(result.table.columns.isNotEmpty(), report.id)
        }
    }

    @Test
    fun aDraftBecomesTheReportWhenSaved() {
        var state = seeded()
        val def = (Reports.blank(ReportKind.Trend, SEED_DAY - 1) as TrendDef).copy(measure = "upgrades")
        state = reduce(state, Action.Draft("r-signups", def))
        assertNotEquals<ReportDef>(def, state.report("r-signups")!!.def)
        state = reduce(state, Action.UpdateReport("r-signups", def, NOW + 5))
        assertEquals<ReportDef>(def, state.report("r-signups")!!.def)
        assertNull(state.drafts["r-signups"])
    }

    @Test
    fun aNewReportIsOwnedByWhoIsSignedIn() {
        var state = seeded().copy(accountId = "amara")
        val def = Reports.blank(ReportKind.Funnel, SEED_DAY - 1)
        state = reduce(state, Action.Draft("new:funnel", def))
        state = reduce(state, Action.CreateReport("r-900", ReportDetails("A funnel", "", null, listOf("x")), def, "new:funnel", NOW))
        assertEquals("r-900", state.reports[0].id)
        assertEquals("amara", state.reports[0].ownerId)
        assertNull(state.drafts["new:funnel"])
    }

    @Test
    fun aDeleteTakesThePinAndARestorePutsBothBack() {
        val before = seeded()
        val after = reduce(before, Action.DeleteReports(listOf("r-signups")))
        assertTrue(after.reports.none { it.id == "r-signups" })
        assertTrue(after.pins.none { it.reportId == "r-signups" })
        val back = reduce(after, Action.Restore(reports = before.reports, pins = before.pins))
        assertEquals(before.reports, back.reports)
        assertEquals(before.pins, back.pins)
    }

    @Test
    fun pinsMoveWithinTheListAndPinOnce() {
        val state = seeded()
        val first = state.pins[0].reportId
        assertSame(state, reduce(state, Action.MovePin(first, -1)))
        assertEquals(first, reduce(state, Action.MovePin(first, 1)).pins[1].reportId)
        assertSame(state, reduce(state, Action.PinReport("r-signups")))
        assertEquals(7, reduce(state, Action.PinReport("r-uses")).pins.size)
    }

    @Test
    fun aSegmentIsSavedOverItsIdOrAdded() {
        val state = seeded()
        val first = state.segments[0]
        val renamed = reduce(state, Action.SaveSegment(first.copy(name = "Renamed")))
        assertEquals(state.segments.size, renamed.segments.size)
        assertEquals("Renamed", renamed.segments[0].name)
        assertEquals(state.segments.size + 1, reduce(state, Action.SaveSegment(first.copy(id = "s-new"))).segments.size)
    }

    @Test
    fun aResetKeepsWhoIsSignedInAndTheirSettings() {
        var state = seeded()
        state = reduce(state, Action.SetPreferences { it.copy(currency = Currency.EUR) })
        state = reduce(state, Action.DeleteReports(state.reports.map { it.id }))
        state = reduce(state, Action.Reset(NOW))
        assertTrue(state.reports.size > 24)
        assertEquals("noor", state.accountId)
        assertEquals(Currency.EUR, state.settings.preferences.currency)
    }

    @Test
    fun foldersAreNamedByTheirPath() {
        val folders = seeded().folders
        assertEquals("Product / Feature adoption", folderPath(folders, "f-features"))
        assertEquals("", folderPath(folders, null))
        assertEquals(setOf("f-product", "f-features"), folderWithin(folders, "f-product"))
        assertEquals(listOf("Board pack", "Growth", "Product", "Revenue"), folderTree(folders).map { it.label })
    }

    @Test
    fun theStateFileReadsBackWhatItWrote() {
        var state = seeded()
        state = reduce(state, Action.Draft("new:scatter", Reports.blank(ReportKind.Scatter, SEED_DAY - 1)))
        state = reduce(state, Action.SetDrill(Drill("Sign-ups · week", listOf(1, 2, 3))))
        state = reduce(state, Action.SetSettings { it.copy(pairing = "terminal/petrol", mode = ModeChoice.Dark, density = Density.Compact) })
        assertEquals(state, StateFile.read(StateFile.write(state)))
        assertNull(StateFile.read("{\"version\": 2}"))
        assertNull(StateFile.read("not json"))
    }
}
