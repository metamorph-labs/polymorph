package dev.polymorph.examples.brindle

import java.time.Instant
import java.time.ZoneId
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

class MemoryStorage : Storage {
    var text: String? = null
    override fun read(): String? = text
    override fun write(text: String) {
        this.text = text
    }
}

class CoreTest {
    private val now: Instant = Instant.parse("2026-12-09T12:00:00Z")
    private val seed = Seeds.bundled(now, ZoneId.of("UTC"))

    private fun wiki(storage: Storage? = null) = Wiki(seed, storage) { now }.also { it.signIn("priya") }

    @Test
    fun theSeedIsTheWebs() {
        assertEquals(85, seed.pages.size)
        assertEquals(4, seed.pages.count { !it.live })
        assertEquals(19, seed.threads.size)
        assertEquals(6, seed.spaces.size)
        assertEquals(6, seed.templates.size)
        assertEquals(listOf("priya", "tomas", "ines"), seed.accountIds)
        assertTrue(seed.pages.single { it.flaky }.title == "Vendor contracts")
        // Every instant is in the past, and Priya's seeded draft is text.
        assertTrue(seed.pages.all { it.updatedAt <= now && it.versions.all { version -> version.at <= now } })
        val draft = seed.accounts.first { it.personId == "priya" }.drafts.getValue("eng-runbook-db")
        assertTrue(draft.text.contains("If the promoted replica"))
        // Every thread's anchor is in its page.
        seed.threads.forEach { thread -> assertTrue(thread.id in Doc.annotations(seed.pages.first { it.id == thread.pageId }.body), thread.id) }
    }

    @Test
    fun aPageIsCutIntoParts() {
        val page = seed.pages.first { it.id == "eng-start" }
        val parts = Doc.parts(page.body)
        val table = parts.filterIsInstance<Part.Table>().single()
        assertEquals(listOf("Team", "Lead", "Owns"), table.head)
        assertEquals(3, table.rows.size)
        assertEquals(CalloutTone.Success, parts.filterIsInstance<Part.Callout>().single().tone)
        assertEquals(listOf("where-to-start", "what-we-expect-of-each-other", "teams-and-their-areas"), Doc.outline(page.body).map { it.id })
    }

    @Test
    fun everyPageReadsTheSameAfterARoundTripThroughText() {
        for (page in seed.pages) {
            val text = Markup.text(page.body, page.sources)
            val again = Markup.document(text, seed.people, page.sources)
            assertEquals(Doc.plain(page.body), Doc.plain(again), page.id)
            assertEquals(Doc.parts(page.body).map { it::class }, Doc.parts(again).map { it::class }, page.id)
            assertEquals(Doc.mentions(page.body), Doc.mentions(again), page.id)
        }
    }

    @Test
    fun publishingAddsAVersionAndKeepsTheAnchors() {
        val wiki = wiki()
        val page = seed.pages.first { it.id == "eng-incident" }
        val threads = seed.threads.filter { it.pageId == page.id }
        val text = Markup.text(page.body, page.sources) + "\n\nA new closing line."
        wiki.publish(page.id, page.title, text, page.sources, "Added a closing line")
        val after = wiki.state.value.page(page.id)!!
        assertEquals(page.latest + 1, after.latest)
        assertEquals("Added a closing line", after.versions.last().note)
        assertTrue(Doc.plain(after.body).endsWith("A new closing line."))
        assertEquals(threads.map { it.id }.toSet(), Doc.annotations(after.body))
        assertTrue(page.id in wiki.state.value.account.following)
        assertEquals("Added a closing line", wiki.undo())
        assertEquals(page.latest, wiki.state.value.page(page.id)!!.latest)
    }

    @Test
    fun aThreadIsStartedOnASentenceAndDeletedWithItsAnchor() {
        val wiki = wiki()
        val page = seed.pages.first { it.id == "hb-time-off" }
        val sentence = Doc.sentences(page.body).first()
        val id = assertNotNull(wiki.startThread(page.id, sentence, "Is this still true, @Tomás?"))
        val held = wiki.state.value
        assertTrue(id in Doc.annotations(held.page(page.id)!!.body))
        assertEquals(setOf("tomas"), Doc.mentions(held.threads.first { it.id == id }.comments.first().body))
        wiki.reply(id, "It is.")
        wiki.resolve(id)
        assertFalse(wiki.state.value.threads.first { it.id == id }.open)
        wiki.reopen(id)
        val thread = wiki.state.value.threads.first { it.id == id }
        thread.comments.forEach { wiki.deleteComment(id, it.id, "deleted") }
        assertNull(wiki.state.value.threads.firstOrNull { it.id == id })
        assertFalse(id in Doc.annotations(wiki.state.value.page(page.id)!!.body))
        wiki.undo()
        assertNotNull(wiki.state.value.threads.firstOrNull { it.id == id })
    }

    @Test
    fun theTreeMovesShiftsArchivesAndRestores() {
        val wiki = wiki()
        val pages = seed.pages
        val first = Logic.childrenOf(pages, "engineering", null)
        val second = first[1]
        wiki.shift(second.id, -1, "up")
        assertEquals(second.id, Logic.childrenOf(wiki.state.value.pages, "engineering", null).first().id)
        val parent = first.first { Logic.childrenOf(pages, "engineering", it.id).isNotEmpty() }
        val under = Logic.descendants(pages, parent.id)
        wiki.move(parent.id, "sandbox", null, "moved")
        assertTrue(wiki.state.value.pages.filter { it.id in under }.all { it.spaceId == "sandbox" })
        assertFalse(Logic.canMove(wiki.state.value.pages, parent.id, under.first()))
        wiki.archive(parent.id, "archived")
        assertTrue(wiki.state.value.pages.filter { it.id in under + parent.id }.none { it.live })
        wiki.unarchive(parent.id, "restored")
        assertTrue(wiki.state.value.pages.filter { it.id in under + parent.id }.all { it.live })
        wiki.delete(parent.id, "deleted")
        assertNull(wiki.state.value.page(parent.id))
        wiki.undo()
        assertNotNull(wiki.state.value.page(parent.id))
    }

    @Test
    fun searchFindsMarksFiltersAndOrders() {
        val hits = Logic.search(seed.pages, Query(text = "first week"), now)
        assertEquals("Your first week", hits.first().page.title)
        assertTrue(Logic.search(seed.pages, Query(text = "no page says this word zzz"), now).isEmpty())
        val inSupport = Logic.search(seed.pages, Query(text = "", spaceId = "support"), now)
        assertTrue(inSupport.all { it.page.spaceId == "support" } && inSupport.isNotEmpty())
        assertTrue(Logic.search(seed.pages, Query(sort = SortBy.Title), now).zipWithNext().all { (a, b) -> a.page.title <= b.page.title })
        assertTrue(Logic.search(seed.pages, Query(), now).none { !it.page.live })
        val paged = Logic.paged((1..23).toList(), 9, 10)
        assertEquals(3, paged.page)
        assertEquals(listOf(21, 22, 23), paged.items)
    }

    @Test
    fun eventsComeFromVersionsAndThreads() {
        val events = Logic.events(seed.pages, seed.threads)
        assertEquals(seed.pages.sumOf { it.versions.size }, events.count { it.kind == EventKind.Created || it.kind == EventKind.Edited })
        assertEquals(seed.threads.sumOf { it.comments.size }, events.count { it.kind == EventKind.Commented })
        assertTrue(events.zipWithNext().all { (a, b) -> a.at >= b.at })
        assertEquals(14, Logic.perDay(events, now, 14).size)
    }

    @Test
    fun aCreatedPageIsFollowedAndTheStateSurvivesARelaunch() {
        val storage = MemoryStorage()
        val wiki = wiki(storage)
        val id = assertNotNull(wiki.create("sandbox", null, "Bus stop audit", "# Why\n\nWe count the stops.", emptyList()))
        wiki.star(id)
        wiki.setPrefs { it.copy(textSize = TextSize.Smaller) }
        wiki.setLook { it.copy(pairing = "press/carmine", mode = ModeChoice.Dark) }
        wiki.searched("audit")
        val again = Wiki(seed, storage) { now }
        val state = again.state.value
        assertEquals("priya", state.me)
        assertEquals("Bus stop audit", state.page(id)!!.title)
        assertTrue(id in state.account.starred && id in state.account.following)
        assertEquals(TextSize.Smaller, state.prefs.textSize)
        assertEquals(Look("press/carmine", ModeChoice.Dark), state.look)
        assertEquals(listOf("audit"), state.account.recentSearches)
        assertEquals(seed.accounts.first { it.personId == "priya" }.drafts.keys, state.account.drafts.keys)
        again.reset()
        assertNull(again.state.value.page(id))
        assertEquals("press/carmine", again.state.value.look.pairing)
    }

    @Test
    fun restoringAVersionPublishesItAgain() {
        val wiki = wiki()
        val page = seed.pages.first { it.versions.size >= 3 }
        wiki.restoreVersion(page.id, 1, "Restored version 1.")
        val after = wiki.state.value.page(page.id)!!
        assertEquals(page.latest + 1, after.latest)
        assertEquals(Doc.plain(page.versions.first().body), Doc.plain(after.body))
        val (added, removed) = Logic.changesOf(page, page.versions[1].number)
        assertTrue(added + removed > 0)
    }

    @Test
    fun theRouterKeepsAStackPerTab() {
        val router = Router(Tab.Home)
        router.open(Destination.PageView("eng-start"))
        router.select(Tab.Search)
        router.open(Destination.PageView("hb-time-off"))
        router.select(Tab.Home)
        assertEquals(Destination.PageView("eng-start"), router.place.value.top)
        assertTrue(router.back())
        assertTrue(router.place.value.stack.isEmpty())
        router.select(Tab.Search)
        router.forget(setOf("hb-time-off"))
        assertNull(router.place.value.top)
        assertTrue(router.back())
        assertEquals(Tab.Home, router.place.value.tab)
        assertFalse(router.back())
    }
}
