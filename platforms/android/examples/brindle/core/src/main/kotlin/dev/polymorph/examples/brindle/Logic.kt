// The wiki's rules, as plain functions over its data: the tree of a space and
// how a page moves in it, the archive, search, what happened and when, and
// what a version changed. The web app holds the same rules in `src/logic/`.

package dev.polymorph.examples.brindle

import java.time.Duration
import java.time.Instant

/** A page of a space's tree, with the pages under it. */
data class TreeNode(val page: Page, val children: List<TreeNode>, val disabled: Boolean = false)

enum class Within(val days: Long?) { Any(null), Week(7), Month(30), Quarter(90), Year(365) }

enum class SortBy { Relevance, Updated, Title }

data class Query(
    val text: String = "",
    val spaceId: String? = null,
    /** A person who wrote any version of the page. */
    val authorId: String? = null,
    val within: Within = Within.Any,
    val sort: SortBy = SortBy.Relevance,
) {
    val filtered: Boolean get() = spaceId != null || authorId != null || within != Within.Any
}

data class Hit(val page: Page, val excerpt: String, val score: Int)

enum class EventKind { Created, Edited, Commented, Resolved }

data class WikiEvent(
    val id: String,
    val kind: EventKind,
    val pageId: String,
    val by: String,
    val at: Instant,
    /** The change note, or the comment's opening words. */
    val detail: String,
    val version: Int? = null,
)

data class Paged<T>(val items: List<T>, val page: Int, val pageCount: Int)

object Logic {
    /* The tree ----------------------------------------------------------------- */

    /** The live pages directly under a parent, in their order. */
    fun childrenOf(pages: List<Page>, spaceId: String, parentId: String?): List<Page> = pages
        .filter { it.live && it.spaceId == spaceId && it.parentId == parentId }
        .sortedWith(compareBy<Page>({ it.order }, { it.title }))

    /** The pages above a page, the top one first. */
    fun ancestors(pages: List<Page>, pageId: String): List<Page> {
        val byId = pages.associateBy { it.id }
        val out = mutableListOf<Page>()
        var at = byId[pageId]?.parentId
        while (at != null && out.size < 32) {
            val page = byId[at] ?: break
            out.add(0, page)
            at = page.parentId
        }
        return out
    }

    /** Every page under a page, at any depth, archived or not. */
    fun descendants(pages: List<Page>, pageId: String): List<String> {
        val out = mutableListOf<String>()
        fun walk(id: String) {
            pages.filter { it.parentId == id && it.id !in out }.forEach {
                out += it.id
                walk(it.id)
            }
        }
        walk(pageId)
        return out
    }

    /** A space's live pages as a tree. `without` and the pages under it cannot be picked. */
    fun tree(pages: List<Page>, spaceId: String, without: String? = null): List<TreeNode> {
        fun level(parentId: String?): List<TreeNode> = childrenOf(pages, spaceId, parentId).map { page ->
            val disabled = page.id == without
            TreeNode(page, if (disabled) emptyList() else level(page.id), disabled)
        }
        return level(null)
    }

    /** The ids of every page that has live pages under it. */
    fun branches(pages: List<Page>, spaceId: String): Set<String> =
        pages.filter { it.live && it.spaceId == spaceId }.mapNotNull { it.parentId }.toSet()

    fun nextOrder(pages: List<Page>, spaceId: String, parentId: String?): Int =
        (childrenOf(pages, spaceId, parentId).maxOfOrNull { it.order } ?: -1) + 1

    /** Whether a page can go under a parent: never under itself or a page under it. */
    fun canMove(pages: List<Page>, pageId: String, parentId: String?): Boolean =
        parentId == null || (parentId != pageId && parentId !in descendants(pages, pageId))

    /** The pages with one moved to the end of another parent's pages. Everything under it follows. */
    fun move(pages: List<Page>, pageId: String, spaceId: String, parentId: String?): List<Page> {
        val page = pages.firstOrNull { it.id == pageId } ?: return pages
        if (!canMove(pages, pageId, parentId)) return pages
        if (page.spaceId == spaceId && page.parentId == parentId) return pages
        val under = descendants(pages, pageId).toSet()
        val order = nextOrder(pages, spaceId, parentId)
        return pages.map {
            when {
                it.id == pageId -> it.copy(spaceId = spaceId, parentId = parentId, order = order)
                it.id in under -> it.copy(spaceId = spaceId)
                else -> it
            }
        }
    }

    /** Whether a page has a sibling before it (-1) or after it (1). */
    fun canShift(pages: List<Page>, pageId: String, by: Int): Boolean {
        val page = pages.firstOrNull { it.id == pageId } ?: return false
        val siblings = childrenOf(pages, page.spaceId, page.parentId)
        val index = siblings.indexOfFirst { it.id == pageId }
        return index != -1 && siblings.getOrNull(index + by) != null
    }

    /** The pages with one moved one place up or down among its siblings. */
    fun shift(pages: List<Page>, pageId: String, by: Int): List<Page> {
        val page = pages.firstOrNull { it.id == pageId } ?: return pages
        val siblings = childrenOf(pages, page.spaceId, page.parentId).toMutableList()
        val index = siblings.indexOfFirst { it.id == pageId }
        val other = siblings.getOrNull(index + by)
        if (index == -1 || other == null) return pages
        siblings[index] = other
        siblings[index + by] = page
        val orders = siblings.mapIndexed { at, held -> held.id to at }.toMap()
        return pages.map { held -> orders[held.id]?.let { held.copy(order = it) } ?: held }
    }

    /** The pages with one and everything under it moved to the archive at one instant. */
    fun archive(pages: List<Page>, pageId: String, at: Instant): List<Page> {
        val ids = (descendants(pages, pageId) + pageId).toSet()
        return pages.map { if (it.id in ids && it.live) it.copy(archivedAt = at) else it }
    }

    /**
     * The pages with one brought back from the archive, and with it the pages archived in the same
     * act. A page whose parent is still archived, or gone, comes back at the top of its space.
     */
    fun restore(pages: List<Page>, pageId: String): List<Page> {
        val page = pages.firstOrNull { it.id == pageId } ?: return pages
        val stamp = page.archivedAt ?: return pages
        val under = descendants(pages, pageId).toSet()
        val parent = pages.firstOrNull { it.id == page.parentId }
        val orphan = page.parentId != null && (parent == null || !parent.live)
        val order = nextOrder(pages, page.spaceId, if (orphan) null else page.parentId)
        return pages.map {
            when {
                it.id == pageId -> it.copy(archivedAt = null, parentId = if (orphan) null else it.parentId, order = order)
                it.id in under && it.archivedAt == stamp -> it.copy(archivedAt = null)
                else -> it
            }
        }
    }

    /* Search ------------------------------------------------------------------- */

    fun terms(text: String): List<String> = text.lowercase().split(Regex("\\s+")).filter { it.isNotEmpty() }

    /** The people who wrote any version of a page, the latest first, each once. */
    fun contributors(page: Page): List<String> = page.versions.reversed().map { it.by }.distinct()

    private const val EXCERPT = 220
    private const val LEAD = 60

    private fun excerptAt(text: String, at: Int): String {
        if (text.length <= EXCERPT) return text
        var start = maxOf(0, at - LEAD)
        if (start > 0) {
            val space = text.indexOf(' ', start)
            if (space != -1 && space <= at) start = space + 1
        }
        var end = minOf(text.length, start + EXCERPT)
        if (end < text.length) {
            val space = text.lastIndexOf(' ', end)
            if (space > start) end = space
        }
        return (if (start > 0) "…" else "") + text.substring(start, end) + (if (end < text.length) "…" else "")
    }

    private fun count(text: String, word: String): Int = text.split(word).size - 1

    /** The live pages that hold every word of the query and pass its filters, in the query's order. */
    fun search(pages: List<Page>, query: Query, now: Instant): List<Hit> {
        val words = terms(query.text)
        val oldest = query.within.days?.let { now.minus(Duration.ofDays(it)) }
        val hits = mutableListOf<Hit>()
        for (page in pages) {
            if (!page.live) continue
            if (query.spaceId != null && page.spaceId != query.spaceId) continue
            if (query.authorId != null && query.authorId !in contributors(page)) continue
            if (oldest != null && page.updatedAt < oldest) continue
            val text = Doc.plain(page.body)
            val title = page.title.lowercase()
            val lower = text.lowercase()
            if (!words.all { it in title || it in lower }) continue
            var score = 0
            var first = -1
            for (word in words) {
                if (word in title) score += 12
                score += minOf(8, count(lower, word))
                val at = lower.indexOf(word)
                if (at != -1 && (first == -1 || at < first)) first = at
            }
            hits += Hit(page, excerptAt(text, maxOf(0, first)), score)
        }
        val byUpdated = compareByDescending<Hit> { it.page.updatedAt }
        return when {
            query.sort == SortBy.Title -> hits.sortedBy { it.page.title }
            query.sort == SortBy.Updated || words.isEmpty() -> hits.sortedWith(byUpdated)
            else -> hits.sortedWith(compareByDescending<Hit> { it.score }.then(byUpdated))
        }
    }

    /** One page of a list. A page past the end reads as the last. */
    fun <T> paged(items: List<T>, page: Int, size: Int): Paged<T> {
        val pageCount = maxOf(1, (items.size + size - 1) / size)
        val at = page.coerceIn(1, pageCount)
        return Paged(items.drop((at - 1) * size).take(size), at, pageCount)
    }

    /* What happened ------------------------------------------------------------ */

    private const val OPENING = 120

    /** Every event, the newest first. */
    fun events(pages: List<Page>, threads: List<Thread>): List<WikiEvent> {
        val out = mutableListOf<WikiEvent>()
        for (page in pages) {
            for (version in page.versions) {
                out += WikiEvent(
                    id = "${page.id}:v${version.number}",
                    kind = if (version.number == 1) EventKind.Created else EventKind.Edited,
                    pageId = page.id,
                    by = version.by,
                    at = version.at,
                    detail = version.note,
                    version = version.number,
                )
            }
        }
        val held = pages.map { it.id }.toSet()
        for (thread in threads) {
            if (thread.pageId !in held) continue
            for (comment in thread.comments) {
                val words = Doc.plain(comment.body)
                out += WikiEvent(
                    id = "${thread.id}:${comment.id}",
                    kind = EventKind.Commented,
                    pageId = thread.pageId,
                    by = comment.by,
                    at = comment.at,
                    detail = if (words.length > OPENING) words.take(OPENING).trimEnd() + "…" else words,
                )
            }
            if (thread.resolvedAt != null && thread.resolvedBy != null) {
                out += WikiEvent("${thread.id}:resolved", EventKind.Resolved, thread.pageId, thread.resolvedBy, thread.resolvedAt, thread.quote)
            }
        }
        return out.sortedWith(compareByDescending<WikiEvent> { it.at }.thenBy { it.id })
    }

    /** The events of the last `days` days. */
    fun since(events: List<WikiEvent>, now: Instant, days: Long): List<WikiEvent> {
        val oldest = now.minus(Duration.ofDays(days))
        return events.filter { it.at >= oldest }
    }

    /** How many edits and new pages each of the last `days` days had, the oldest day first. */
    fun perDay(events: List<WikiEvent>, now: Instant, days: Int): List<Int> = (days - 1 downTo 0).map { back ->
        val end = now.minus(Duration.ofDays(back.toLong()))
        val start = end.minus(Duration.ofDays(1))
        events.count { (it.kind == EventKind.Created || it.kind == EventKind.Edited) && it.at > start && it.at <= end }
    }

    /* Versions ----------------------------------------------------------------- */

    fun versionLines(version: Version): String = Doc.asLines(version.title, version.body)

    fun previous(page: Page, number: Int): Version? {
        val at = page.versions.indexOfFirst { it.number == number }
        return if (at <= 0) null else page.versions[at - 1]
    }

    /** What a version changed against the one before it: lines added and removed. */
    fun changesOf(page: Page, number: Int): Pair<Int, Int> {
        val version = page.versions.firstOrNull { it.number == number } ?: return 0 to 0
        val before = previous(page, number)
        return Doc.lineChanges(before?.let(::versionLines) ?: "", versionLines(version))
    }

    /** Whether nobody has confirmed a page for longer than the review period. */
    fun isStale(page: Page, now: Instant, months: Int): Boolean = page.reviewedAt < now.minus(Duration.ofDays(months * 30L))
}
