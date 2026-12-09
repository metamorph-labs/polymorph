package dev.polymorph.examples.cairn

import java.time.LocalDate
import java.time.LocalDateTime
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class CoreTest {
    private val today = LocalDate.of(2027, 3, 3)
    private val seed = Seeds.bundled(today)
    private val now = today.atTime(11, 0)

    private class Memory : Storage {
        var text: String? = null
        override fun read(): String? = text
        override fun write(text: String) {
            this.text = text
        }
    }

    private fun tracker(storage: Storage? = null) = Tracker(seed, storage) { now }.also { it.signIn("ines") }

    @Test
    fun theSeedResolvesItsDatesAgainstToday() {
        assertEquals(220, seed.issues.size)
        assertEquals(12, seed.people.size)
        assertEquals(listOf("ines", "tomasz", "mireille"), seed.accountIds)
        assertEquals(5, seed.projects.size)
        val current = assertNotNull(Logic.currentCycle(seed.cycles, today))
        assertEquals("Cycle 24", current.name)
        assertEquals(today.minusDays(9), current.start)
        val onboarding = assertNotNull(seed.issues.firstOrNull { it.id == "MOB-123" })
        assertEquals(today.plusDays(6), onboarding.due)
        assertTrue(onboarding.createdAt.isBefore(today.atStartOfDay()))
        assertTrue(seed.issues.single { it.flaky }.id == "API-249")
        assertTrue(seed.issues.none { it.projectId == "heat" })
    }

    @Test
    fun filtersSortAndPagesAgree() {
        val state = tracker().state.value
        val mobileOpen = Logic.filter(state.issues, Filters(projectId = "mobile", status = OPEN), "ines", today)
        assertTrue(mobileOpen.isNotEmpty())
        assertTrue(mobileOpen.all { it.projectId == "mobile" && it.open })
        val mine = Logic.filter(state.issues, Filters(assigneeId = Assignee.ME), "ines", today)
        assertTrue(mine.all { it.assigneeId == "ines" })
        val searched = Logic.filter(state.issues, Filters(query = "onboarding household"), "ines", today)
        assertEquals("MOB-123", searched.first().id)
        val byPriority = Logic.sort(mobileOpen, Sort(SortKey.Priority, ascending = true), state.people)
        assertEquals(Priority.Urgent, byPriority.first().priority.takeIf { it == Priority.Urgent } ?: byPriority.first().priority)
        assertTrue(byPriority.zipWithNext().all { (a, b) -> a.priority.ordinal <= b.priority.ordinal })
        val byDue = Logic.sort(state.issues, Sort(SortKey.Due, ascending = false), state.people)
        assertNull(byDue.last().due)
        val page = Logic.page(state.issues, 99, 25)
        assertEquals(9, page.pageCount)
        assertEquals(9, page.page)
        assertEquals(220 - 8 * 25, page.rows.size)
    }

    @Test
    fun aChangeIsRecordedNotifiesAndUndoes() {
        val tracker = tracker()
        val before = tracker.state.value.issue("MOB-123")!!
        tracker.edit(listOf("MOB-123"), listOf(Change.ToStatus(Status.InReview)), Words.Said.status(listOf("MOB-123"), "In review"))
        val after = tracker.state.value.issue("MOB-123")!!
        assertEquals(Status.InReview, after.status)
        val change = after.activity.last() as Activity.Changed
        assertEquals(Field.Status, change.field)
        assertEquals("In progress", change.from)
        assertEquals("In review", change.to)
        // Tomasz is assigned, is a stand-in account and wants status changes.
        assertTrue(tracker.state.value.notifications.any { it.personId == "tomasz" && it.kind == NotificationKind.Status && it.issueId == "MOB-123" })
        assertEquals("MOB-123 moved to In review", tracker.undo())
        assertEquals(before, tracker.state.value.issue("MOB-123"))
        assertNull(tracker.undo())
    }

    @Test
    fun aChangeToNothingIsNotRecorded() {
        val tracker = tracker()
        val before = tracker.state.value
        tracker.edit(listOf("MOB-123"), listOf(Change.ToStatus(Status.InProgress)), "nothing")
        assertEquals(before, tracker.state.value)
    }

    @Test
    fun bulkChangesAndDeletesHoldTheSelection() {
        val tracker = tracker()
        val ids = tracker.state.value.issues.take(3).map { it.id }
        tracker.select(ids.toSet())
        tracker.edit(ids, listOf(Change.AddLabels(listOf("triage"))), Words.Said.labels(ids))
        assertTrue(ids.all { "triage" in tracker.state.value.issue(it)!!.labels })
        tracker.delete(ids.take(2), Words.Said.deleted(ids.take(2)))
        assertEquals(setOf(ids[2]), tracker.state.value.list.selection)
        assertEquals(218, tracker.state.value.issues.size)
        tracker.undo()
        assertEquals(220, tracker.state.value.issues.size)
    }

    @Test
    fun aNewIssueTakesTheNextKeyAndNeedsATitleAndAProject() {
        val tracker = tracker()
        assertNull(tracker.create(Draft(title = "")))
        val errors = Logic.draftErrors(Draft(due = today.minusDays(1)), today).map { it.field }
        assertEquals(listOf(Logic.DraftField.Title, Logic.DraftField.Project, Logic.DraftField.Due), errors)
        val bug = Logic.draftFor(Logic.Template.Bug, "mobile").copy(title = "The meter list is empty", assigneeId = "tomasz")
        val id = assertNotNull(tracker.create(bug))
        assertEquals("MOB-${seed.issues.filter { it.projectId == "mobile" }.maxOf { it.number } + 1}", id)
        val issue = tracker.state.value.issue(id)!!
        assertEquals(listOf("bug"), issue.labels)
        assertEquals(Priority.High, issue.priority)
        assertTrue(RichText.plainText(issue.description).contains(Words.Create.Bug.STEPS))
        assertTrue(tracker.state.value.notifications.any { it.personId == "tomasz" && it.issueId == id })
    }

    @Test
    fun aCommentMentionsATeammateByFirstName() {
        val tracker = tracker()
        val notified = tracker.comment("MOB-123", "Can you look at this, @tomasz? It touches MOB-130.")
        assertEquals(listOf("Tomasz"), notified)
        val comment = tracker.state.value.issue("MOB-123")!!.comments.last()
        assertEquals(setOf("tomasz"), RichText.mentions(comment.body))
        assertTrue(comment.body.toString().contains("\"kind\":\"issue\""))
        assertTrue(tracker.state.value.notifications.any { it.personId == "tomasz" && it.kind == NotificationKind.Mentioned })
        tracker.comment("MOB-123", "Done.", replyTo = comment.id)
        assertEquals(1, tracker.state.value.issue("MOB-123")!!.comments.last().replies.size)
        tracker.editComment("MOB-123", comment.id, "Edited words")
        assertTrue(tracker.state.value.issue("MOB-123")!!.comments.last().edited)
        tracker.deleteComment("MOB-123", comment.id, Words.Said.COMMENT_DELETED)
        assertTrue(tracker.state.value.issue("MOB-123")!!.comments.none { it.id == comment.id })
    }

    @Test
    fun aDescriptionSurvivesBeingEditedAsText() {
        val issue = seed.issues.first { it.id == "MOB-123" }
        val text = RichText.editable(issue.description)
        assertTrue(text.contains("# Scope"))
        assertTrue(text.contains("- A sample home"))
        assertTrue(text.contains("@Omar Haddadin"))
        val again = RichText.fromText(text, seed.people, seed.issues.map { it.id }.toSet())
        assertEquals(RichText.plainText(issue.description), RichText.plainText(again))
        assertEquals(setOf("omar"), RichText.mentions(again))
        assertEquals(text, RichText.editable(again))
    }

    @Test
    fun theStateIsStoredAndReadBack() {
        val memory = Memory()
        val tracker = tracker(memory)
        tracker.setPrefs { it.copy(pairing = "pebble/azure", mode = ModeChoice.Dark, perPage = 50, density = Density.Compact) }
        tracker.edit(listOf("MOB-123"), listOf(Change.Due(today.plusDays(2))), "due")
        tracker.setFilters(Filters(projectId = "web"))
        tracker.saveView("Web work")
        tracker.setCommentDraft("MOB-123", "half a thought")
        tracker.setDraft(Draft(title = "Draft", projectId = "web"))
        val later = Tracker(seed, memory) { now }
        val state = later.state.value
        assertEquals("ines", state.accountId)
        assertEquals("pebble/azure", state.prefs.pairing)
        assertEquals(ModeChoice.Dark, state.prefs.mode)
        assertEquals(Density.Compact, state.prefs.density)
        assertEquals(50, state.prefs.perPage)
        assertEquals(today.plusDays(2), state.issue("MOB-123")!!.due)
        assertEquals(tracker.state.value.issues, state.issues)
        assertEquals("web", state.list.filters.projectId)
        assertTrue(state.views.any { it.name == "Web work" })
        assertEquals("half a thought", state.commentDrafts["MOB-123"])
        assertEquals("Draft", state.draft?.title)
        tracker.reset()
        assertEquals(seed.issues, Tracker(seed, memory) { now }.state.value.issues)
    }

    @Test
    fun viewsAreSavedRenamedUpdatedAndDeleted() {
        val tracker = tracker()
        tracker.applyView("view-mine")
        assertEquals(Assignee.ME, tracker.state.value.list.filters.assigneeId)
        assertFalse(tracker.state.value.viewChanged)
        tracker.setFilters(tracker.state.value.list.filters.copy(priority = Priority.High))
        assertTrue(tracker.state.value.viewChanged)
        tracker.updateView("view-mine")
        assertFalse(tracker.state.value.viewChanged)
        assertEquals(Words.Views.NAME_TAKEN, tracker.viewNameFault("urgent bugs"))
        assertNull(tracker.viewNameFault("My open issues", except = "view-mine"))
        tracker.renameView("view-mine", "Mine")
        tracker.deleteView("view-mine", "deleted")
        assertNull(tracker.state.value.list.viewId)
        tracker.undo()
        assertTrue(tracker.state.value.views.any { it.name == "Mine" })
    }

    @Test
    fun theInboxFollowsTheAccount() {
        val tracker = tracker()
        val inbox = tracker.state.value.inbox
        assertTrue(inbox.isNotEmpty())
        assertTrue(inbox.all { it.personId == "ines" })
        tracker.markAllRead()
        assertEquals(0, tracker.state.value.unread)
        tracker.markRead(listOf(inbox.first().id), read = false)
        assertEquals(1, tracker.state.value.unread)
        tracker.archive(listOf(inbox.first().id), Words.Said.archived(1))
        assertEquals(inbox.size - 1, tracker.state.value.inbox.size)
        tracker.undo()
        assertEquals(inbox.size, tracker.state.value.inbox.size)
        tracker.signIn("tomasz")
        assertTrue(tracker.state.value.inbox.all { it.personId == "tomasz" })
    }

    @Test
    fun aCycleCountsItsDoneIssuesDayByDay() {
        val cycle = Logic.currentCycle(seed.cycles, today)!!
        val scope = Logic.cycleIssues(seed.issues, cycle.id)
        val burn = Logic.burnUp(cycle, scope, today)
        assertEquals(14, burn.size)
        assertNull(burn.last().done)
        assertEquals(scope.size.toDouble(), burn.last().ideal)
        assertTrue(burn.mapNotNull { it.done }.zipWithNext().all { (a, b) -> a <= b })
        assertEquals(5, Logic.daysLeft(cycle, today))
        val tracker = tracker()
        val next = Logic.nextCycle(seed.cycles, today)!!
        val moved = tracker.moveUnfinished(cycle.id, next.id) { Words.Said.moved(it, next.name) }
        assertEquals(scope.count { it.open }, moved)
        assertTrue(Logic.cycleIssues(tracker.state.value.issues, cycle.id).none { it.open })
    }

    @Test
    fun aFlakyLoadFailsOnceThenLoads() = kotlinx.coroutines.test.runTest {
        val loads = LoadsStore(loadMillis = 1)
        loads.load("issue:API-249", fails = true)
        assertEquals(Load.Failed, LoadsStore.status(loads.state.value, "issue:API-249"))
        loads.retry("issue:API-249")
        loads.load("issue:API-249", fails = true)
        assertEquals(Load.Ready, LoadsStore.status(loads.state.value, "issue:API-249"))
        loads.hold(Hold.Loading)
        assertEquals(Load.Loading, LoadsStore.status(loads.state.value, "issue:API-249"))
    }

    @Test
    fun theRouterKeepsAStackPerTab() {
        val router = Router()
        router.select(Tab.Issues)
        router.open(Destination.IssueDetail("MOB-123"))
        router.select(Tab.Inbox)
        router.select(Tab.Issues)
        assertEquals(Destination.IssueDetail("MOB-123"), router.place.value.top)
        router.replace(Destination.IssueDetail("MOB-124"))
        assertTrue(router.back())
        assertNull(router.place.value.top)
        assertTrue(router.back())
        assertEquals(Tab.MyWork, router.place.value.tab)
        assertFalse(router.back())
    }

    @Test
    fun numbersMatchTheirDefinitions() {
        val flow = Logic.weeklyFlow(seed.issues, today, 8)
        assertEquals(8, flow.size)
        assertEquals(Logic.monday(today), flow.last().week)
        val load = Logic.workload(seed.issues, seed.people, today)
        assertTrue(load.zipWithNext().all { (a, b) -> a.points >= b.points })
        assertNotNull(Logic.medianLeadDays(seed.issues, today, 90))
        assertEquals("a-b-c", Logic.cleanLabel("  A b  C! "))
        val moment: LocalDateTime = seed.issues.first().createdAt
        assertTrue(moment.isBefore(now))
    }
}
