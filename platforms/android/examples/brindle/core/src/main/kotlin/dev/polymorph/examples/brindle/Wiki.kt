// The wiki's store: everything a person changes, from the seed, kept in a file
// after each change and read at the next launch. An act that takes something
// away or rewrites a page keeps what was before it, for Undo.

package dev.polymorph.examples.brindle

import java.time.Instant
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** Where the state is kept between launches. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

/** The pages, threads and accounts as they were before an act, for its Undo. */
private data class Snapshot(val label: String, val pages: List<Page>, val threads: List<Thread>, val accounts: List<Account>)

class Wiki(private val seed: Seed, private val storage: Storage? = null, private val clock: () -> Instant = { Instant.now() }) {
    private val mutable = MutableStateFlow(storage?.read()?.let { Persist.read(it, seed) } ?: WikiState.of(seed))
    val state: StateFlow<WikiState> = mutable.asStateFlow()
    private val undos = ArrayDeque<Snapshot>()

    val now: Instant get() = clock()

    private fun set(next: WikiState) {
        mutable.value = next
        storage?.write(Persist.write(next))
    }

    private fun update(change: (WikiState) -> WikiState) = set(change(mutable.value))

    /** Keeps the state before an act, so `undo` can put it back. */
    private fun keep(label: String) {
        val now = mutable.value
        undos.addLast(Snapshot(label, now.pages, now.threads, now.accounts))
        while (undos.size > 20) undos.removeFirst()
    }

    /** Puts back what the last act changed. Returns that act's label, or null when there is none. */
    fun undo(): String? {
        val last = undos.removeLastOrNull() ?: return null
        update { it.copy(pages = last.pages, threads = last.threads, accounts = last.accounts) }
        return last.label
    }

    val canUndo: Boolean get() = undos.isNotEmpty()

    /* The session -------------------------------------------------------------- */

    fun signIn(personId: String) = update { it.copy(me = personId) }

    fun signOut() {
        undos.clear()
        update { it.copy(me = null) }
    }

    /** The seed again. The look stays, and so does who is signed in. */
    fun reset() {
        undos.clear()
        update { WikiState.of(seed).copy(me = it.me, look = it.look) }
    }

    fun setLook(change: (Look) -> Look) = update { it.copy(look = change(it.look)) }

    private fun forMe(state: WikiState, change: (Account) -> Account): WikiState {
        val me = state.me ?: return state
        val held = state.accounts.firstOrNull { it.personId == me }
        val next = change(held ?: Account(me))
        return state.copy(accounts = if (held == null) state.accounts + next else state.accounts.map { if (it.personId == me) next else it })
    }

    private fun mine(change: (Account) -> Account) = update { forMe(it, change) }

    fun setPrefs(change: (Prefs) -> Prefs) = mine { it.copy(prefs = change(it.prefs)) }

    /* Stars, follows, searches ---------------------------------------------------- */

    private fun toggle(list: List<String>, id: String) = if (id in list) list - id else list + id

    fun star(pageId: String) = mine { it.copy(starred = toggle(it.starred, pageId)) }

    fun follow(pageId: String) = mine { it.copy(following = toggle(it.following, pageId)) }

    private fun following(account: Account, pageId: String, wanted: Boolean) =
        if (wanted && pageId !in account.following) account.copy(following = account.following + pageId) else account

    fun searched(query: String) {
        val text = query.trim()
        if (text.isEmpty()) return
        mine { account -> account.copy(recentSearches = (listOf(text) + account.recentSearches.filterNot { it.equals(text, ignoreCase = true) }).take(RECENT_SEARCHES)) }
    }

    fun clearSearches() = mine { it.copy(recentSearches = emptyList()) }

    /* Drafts and publishing --------------------------------------------------------- */

    fun saveDraft(key: String, draft: Draft) = mine { it.copy(drafts = it.drafts + (key to draft.copy(savedAt = now))) }

    fun discardDraft(key: String) = mine { it.copy(drafts = it.drafts - key) }

    private fun onPage(state: WikiState, pageId: String, change: (Page) -> Page) = state.copy(pages = state.pages.map { if (it.id == pageId) change(it) else it })

    /**
     * The page's threads anchored again in a new body, each to the first place its words still
     * stand. A thread whose words are gone keeps its quote and has no anchor.
     */
    private fun anchored(body: JsonObject, threads: List<Thread>): JsonObject =
        threads.fold(body) { doc, thread -> Doc.annotateQuote(doc, thread.quote, thread.id) ?: doc }

    /** Publishes a new version of a page from the text written for it. */
    fun publish(pageId: String, title: String, text: String, sources: List<Source>, note: String) {
        val me = mutable.value.me ?: return
        val at = now
        keep(note)
        update { state ->
            val body = anchored(Markup.document(text, state.people, sources), state.threadsOf(pageId))
            val next = onPage(state, pageId) { page ->
                page.copy(
                    title = title,
                    body = body,
                    sources = sources,
                    updatedBy = me,
                    updatedAt = at,
                    reviewedAt = at,
                    versions = page.versions + Version(page.latest + 1, me, at, note, title, body),
                )
            }
            forMe(next) { following(it.copy(drafts = it.drafts - pageId), pageId, it.prefs.followOnEdit) }
        }
    }

    /** A new page's id from its title, unused by any page. */
    private fun idFor(title: String, pages: List<Page>): String {
        val base = "p-" + Doc.slug(title).take(40)
        var id = base
        var count = 2
        while (pages.any { it.id == id }) id = "$base-${count++}"
        return id
    }

    /** Makes a page. Returns its id. */
    fun create(spaceId: String, parentId: String?, title: String, text: String, sources: List<Source>): String? {
        val me = mutable.value.me ?: return null
        val at = now
        val id = idFor(title, mutable.value.pages)
        update { state ->
            val body = Markup.document(text, state.people, sources)
            val page = Page(
                id = id,
                spaceId = spaceId,
                parentId = parentId,
                order = Logic.nextOrder(state.pages, spaceId, parentId),
                title = title,
                body = body,
                sources = sources,
                versions = listOf(Version(1, me, at, CREATED_NOTE, title, body)),
                createdBy = me,
                createdAt = at,
                updatedBy = me,
                updatedAt = at,
                reviewedAt = at,
                archivedAt = null,
            )
            forMe(state.copy(pages = state.pages + page)) { following(it.copy(drafts = it.drafts - NEW_DRAFT), id, it.prefs.followOnEdit) }
        }
        return id
    }

    /** Publishes an old version again, as a new one. */
    fun restoreVersion(pageId: String, number: Int, note: String) {
        val me = mutable.value.me ?: return
        val at = now
        keep(note)
        update { state ->
            onPage(state, pageId) { page ->
                val version = page.versions.firstOrNull { it.number == number } ?: return@onPage page
                val body = anchored(version.body, state.threadsOf(pageId))
                page.copy(
                    title = version.title,
                    body = body,
                    updatedBy = me,
                    updatedAt = at,
                    reviewedAt = at,
                    versions = page.versions + Version(page.latest + 1, me, at, note, version.title, body),
                )
            }
        }
    }

    /** Says the page is still right today. */
    fun reviewed(pageId: String) = update { onPage(it, pageId) { page -> page.copy(reviewedAt = now) } }

    /* Where pages sit ------------------------------------------------------------- */

    fun move(pageId: String, spaceId: String, parentId: String?, label: String) {
        keep(label)
        update { it.copy(pages = Logic.move(it.pages, pageId, spaceId, parentId)) }
    }

    fun shift(pageId: String, by: Int, label: String) {
        keep(label)
        update { it.copy(pages = Logic.shift(it.pages, pageId, by)) }
    }

    fun archive(pageId: String, label: String) {
        keep(label)
        update { it.copy(pages = Logic.archive(it.pages, pageId, now)) }
    }

    fun unarchive(pageId: String, label: String) {
        keep(label)
        update { it.copy(pages = Logic.restore(it.pages, pageId)) }
    }

    /** Deletes a page and every page under it, with their threads, stars, follows and drafts. */
    fun delete(pageId: String, label: String) {
        keep(label)
        update { state ->
            val gone = (Logic.descendants(state.pages, pageId) + pageId).toSet()
            state.copy(
                pages = state.pages.filterNot { it.id in gone },
                threads = state.threads.filterNot { it.pageId in gone },
                accounts = state.accounts.map { account ->
                    account.copy(
                        starred = account.starred.filterNot { it in gone },
                        following = account.following.filterNot { it in gone },
                        drafts = account.drafts.filterKeys { it !in gone },
                    )
                },
            )
        }
    }

    /* Comments ----------------------------------------------------------------- */

    private fun comment(text: String, state: WikiState): JsonObject = Markup.document(text, state.people, emptyList())

    private fun onThread(state: WikiState, threadId: String, change: (Thread) -> Thread) =
        state.copy(threads = state.threads.map { if (it.id == threadId) change(it) else it })

    /** Starts a thread on a sentence of a page. Returns its id, or null when the words are not in the page. */
    fun startThread(pageId: String, quote: String, text: String): String? {
        val state = mutable.value
        val me = state.me ?: return null
        val page = state.page(pageId) ?: return null
        val id = "t-${pageId}-${state.threads.size + 1}-${now.toEpochMilli() % 100_000}"
        val body = Doc.annotateQuote(page.body, quote, id) ?: return null
        val at = now
        update { held ->
            val thread = Thread(id, pageId, quote, null, null, listOf(Comment("$id-c1", me, at, comment(text, held))))
            val next = onPage(held, pageId) { it.copy(body = body) }.let { it.copy(threads = it.threads + thread) }
            forMe(next) { following(it, pageId, it.prefs.followOnComment) }
        }
        return id
    }

    fun reply(threadId: String, text: String) {
        val me = mutable.value.me ?: return
        val pageId = mutable.value.threads.firstOrNull { it.id == threadId }?.pageId ?: return
        val at = now
        update { state ->
            val next = onThread(state, threadId) { thread ->
                thread.copy(comments = thread.comments + Comment("$threadId-c${thread.comments.size + 1}-${at.toEpochMilli() % 100_000}", me, at, comment(text, state)))
            }
            forMe(next) { following(it, pageId, it.prefs.followOnComment) }
        }
    }

    fun editComment(threadId: String, commentId: String, text: String) = update { state ->
        onThread(state, threadId) { thread ->
            thread.copy(comments = thread.comments.map { if (it.id == commentId) it.copy(body = comment(text, state), edited = true) else it })
        }
    }

    /** Deletes a comment. A thread with no comment left is gone, and so is its anchor in the page. */
    fun deleteComment(threadId: String, commentId: String, label: String) {
        val thread = mutable.value.threads.firstOrNull { it.id == threadId } ?: return
        keep(label)
        val comments = thread.comments.filterNot { it.id == commentId }
        if (comments.isNotEmpty()) {
            update { onThread(it, threadId) { held -> held.copy(comments = comments) } }
            return
        }
        update { state ->
            onPage(state, thread.pageId) { it.copy(body = Doc.removeAnnotation(it.body, threadId)) }.let { next ->
                next.copy(threads = next.threads.filterNot { it.id == threadId })
            }
        }
    }

    fun resolve(threadId: String) {
        val me = mutable.value.me ?: return
        val at = now
        update { onThread(it, threadId) { thread -> thread.copy(resolvedBy = me, resolvedAt = at) } }
    }

    fun reopen(threadId: String) = update { onThread(it, threadId) { thread -> thread.copy(resolvedBy = null, resolvedAt = null) } }

    companion object {
        const val RECENT_SEARCHES = 6
        const val CREATED_NOTE = "Created the page."
    }
}

/** The stored state's JSON. Undo is not stored: it belongs to the launch it was made in. */
object Persist {
    /** The stored format. A file of another version is ignored and the app starts from the seed. */
    const val VERSION = 1

    fun write(state: WikiState): String = buildJsonObject {
        put("version", VERSION)
        put("me", state.me)
        put("people", kotlinx.serialization.json.JsonArray(state.people.map(Codec::write)))
        put("spaces", kotlinx.serialization.json.JsonArray(state.spaces.map { space -> buildJsonObject { put("id", space.id); put("name", space.name); put("summary", space.summary); put("icon", space.icon) } }))
        put("pages", kotlinx.serialization.json.JsonArray(state.pages.map(Codec::write)))
        put("threads", kotlinx.serialization.json.JsonArray(state.threads.map(Codec::write)))
        put("templates", kotlinx.serialization.json.JsonArray(state.templates.map(Codec::write)))
        put("accounts", kotlinx.serialization.json.JsonArray(state.accounts.map(Codec::write)))
        put("pairing", state.look.pairing)
        put("mode", state.look.mode.name)
    }.toString()

    /** The stored state, or null when the text is not a stored state this version reads. */
    fun read(text: String, seed: Seed): WikiState? = runCatching {
        val root = Codec.json.parseToJsonElement(text) as JsonObject
        if (Codec.run { root.text("version") } != VERSION.toString()) return null
        val clock = Codec.Clock(seed.now, java.time.ZoneId.systemDefault())
        fun objects(key: String) = (root[key] as? kotlinx.serialization.json.JsonArray)?.mapNotNull { it as? JsonObject } ?: emptyList()
        WikiState(
            me = Codec.run { root.text("me") },
            people = objects("people").map { Codec.person(it, clock) },
            spaces = objects("spaces").map(Codec::space),
            pages = objects("pages").map { Codec.page(it, clock) },
            threads = objects("threads").map { Codec.thread(it, clock) },
            templates = objects("templates").map(Codec::template),
            accounts = objects("accounts").map { Codec.account(it, clock) },
            look = Look(
                pairing = Codec.run { root.text("pairing") } ?: Look().pairing,
                mode = ModeChoice.entries.firstOrNull { it.name == Codec.run { root.text("mode") } } ?: ModeChoice.System,
            ),
        )
    }.getOrNull()
}
