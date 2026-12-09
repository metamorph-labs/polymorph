// Everything a person changes, and the functions that change it: who is signed
// in, the issues, the saved views, the notifications, the list's filters, the
// preferences and the drafts. It starts from the seed or from what was stored,
// and hands the whole state to `Storage` after every change, so a relaunch finds
// it as it was left. One change to issues, views or notifications can be undone.

package dev.polymorph.examples.cairn

import java.time.LocalDate
import java.time.LocalDateTime
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.json.JsonElement

enum class ModeChoice { System, Light, Dark }

enum class Density { Compact, Standard, Comfortable }

enum class StartPage { MyWork, Issues, Inbox }

data class Prefs(
    /** The pairing worn, as `system/palette`. */
    val pairing: String = DEFAULT_PAIRING,
    val mode: ModeChoice = ModeChoice.System,
    /** Null leaves the density to the theme. */
    val density: Density? = null,
    val perPage: Int = 25,
    val startPage: StartPage = StartPage.MyWork,
    val notifyAssigned: Boolean = true,
    val notifyMentions: Boolean = true,
    val notifyStatus: Boolean = true,
) {
    companion object {
        const val DEFAULT_PAIRING = "desktop/azure"
        val PER_PAGE = listOf(25, 50, 100)
    }
}

/** What the issue list shows: its filters, sort and page, the saved view it started from, the ticked rows. */
data class ListState(
    val filters: Filters = Filters(),
    val sort: Sort = DEFAULT_SORT,
    val page: Int = 1,
    val viewId: String? = null,
    val selection: Set<String> = emptySet(),
) {
    companion object {
        val DEFAULT_SORT = Sort(SortKey.Updated, ascending = false)
    }
}

/** What undo puts back: the three lists as they were before the last change, and what that change was. */
data class UndoPoint(val label: String, val issues: List<Issue>, val notifications: List<Notification>, val views: List<View>)

data class TrackerState(
    val accountId: String?,
    val people: List<Person>,
    val issues: List<Issue>,
    val views: List<View>,
    val notifications: List<Notification>,
    val list: ListState = ListState(),
    val prefs: Prefs = Prefs(),
    val undo: UndoPoint? = null,
    /** The comment each issue's composer holds, so leaving the issue does not lose it. */
    val commentDrafts: Map<String, String> = emptyMap(),
    val draft: Draft? = null,
) {
    val me: Person? get() = people.firstOrNull { it.id == accountId }

    fun person(id: String?): Person? = people.firstOrNull { it.id == id }

    fun issue(id: String?): Issue? = issues.firstOrNull { it.id == id }

    /** The signed-in person's notifications, newest first. */
    val inbox: List<Notification> get() = notifications.filter { it.personId == accountId }.sortedByDescending { it.at }

    val unread: Int get() = inbox.count { !it.read }

    /** Whether the list has moved off the saved view it started from. */
    val viewChanged: Boolean
        get() {
            val view = views.firstOrNull { it.id == list.viewId } ?: return false
            return view.filters != list.filters || view.sort != list.sort
        }
}

/** One change to the fields of an issue. */
sealed interface Change {
    data class Title(val value: String) : Change
    data class Description(val value: JsonElement) : Change
    data class ToStatus(val value: Status) : Change
    data class ToPriority(val value: Priority) : Change
    data class Assign(val personId: String?) : Change
    data class Labels(val value: List<String>) : Change

    /** Labels added to what each issue has, for a change to several issues. */
    data class AddLabels(val value: List<String>) : Change
    data class Estimate(val value: Int?) : Change
    data class Due(val value: LocalDate?) : Change
    data class Parent(val issueId: String?) : Change
    data class ToCycle(val cycleId: String?) : Change
    data class ToComponent(val componentId: String?) : Change
}

/** Where the state is kept between launches. */
interface Storage {
    fun read(): String?
    fun write(text: String)
}

class Tracker(
    val seed: Seed,
    private val storage: Storage? = null,
    private val now: () -> LocalDateTime = { LocalDateTime.now() },
) {
    private fun fresh(prefs: Prefs = Prefs(), accountId: String? = null) = TrackerState(
        accountId = accountId,
        people = seed.people,
        issues = seed.issues,
        views = seed.views,
        notifications = seed.notifications,
        prefs = prefs,
    )

    private val mutable = MutableStateFlow(storage?.read()?.let { Persist.read(it, seed) } ?: fresh())
    val state: StateFlow<TrackerState> = mutable.asStateFlow()
    private var made = 0

    val today: LocalDate get() = seed.today

    private fun update(change: (TrackerState) -> TrackerState) {
        val before = mutable.value
        val after = change(before)
        if (after === before) return
        mutable.value = after
        storage?.write(Persist.write(after))
    }

    /** A new id that no stored one has: the moment, and a count within the launch. */
    private fun newId(prefix: String): String {
        made += 1
        return "$prefix-${now().toString().filter(Char::isDigit)}-$made"
    }

    private fun snapshot(state: TrackerState, label: String) = UndoPoint(label, state.issues, state.notifications, state.views)

    /** A notification for another account, when that account is one of the stand-ins. */
    private fun note(personId: String, actorId: String, kind: NotificationKind, issueId: String, summary: String, at: LocalDateTime): List<Notification> {
        if (personId == actorId || personId !in seed.accountIds) return emptyList()
        return listOf(Notification("note-$personId-$at-$issueId-${kind.key}", personId, at, kind, issueId, actorId, summary, read = false))
    }

    /* The session -------------------------------------------------------------- */

    fun signIn(accountId: String) = update { it.copy(accountId = accountId, list = it.list.copy(selection = emptySet()), undo = null) }

    fun signOut() = update { it.copy(accountId = null, list = it.list.copy(selection = emptySet()), undo = null) }

    /** Renames the signed-in person. A blank name is refused. */
    fun rename(name: String): Boolean {
        if (name.isBlank()) return false
        update { state -> state.copy(people = state.people.map { if (it.id == state.accountId) it.copy(name = name.trim()) else it }) }
        return true
    }

    fun setPrefs(change: (Prefs) -> Prefs) = update { it.copy(prefs = change(it.prefs), list = it.list.copy(page = 1)) }

    /** Puts every issue, view and notification back to the seed. The preferences and the account stay. */
    fun reset() = update { fresh(it.prefs, it.accountId) }

    /* The list ----------------------------------------------------------------- */

    fun setFilters(filters: Filters) = update {
        // Clearing every filter leaves the view. Changing one keeps it, as a view with changes.
        it.copy(list = it.list.copy(filters = filters, page = 1, viewId = if (Logic.isFiltered(filters)) it.list.viewId else null))
    }

    fun setSort(sort: Sort) = update { it.copy(list = it.list.copy(sort = sort, page = 1)) }

    fun setPage(page: Int) = update { it.copy(list = it.list.copy(page = page)) }

    fun select(ids: Set<String>) = update { it.copy(list = it.list.copy(selection = ids)) }

    fun applyView(viewId: String?) = update { state ->
        val view = state.views.firstOrNull { it.id == viewId }
        if (view == null) {
            state.copy(list = ListState())
        } else {
            state.copy(list = ListState(filters = view.filters, sort = view.sort, viewId = view.id))
        }
    }

    /** Why a view's name cannot be used, or null. */
    fun viewNameFault(name: String, except: String? = null): String? = when {
        name.isBlank() -> Words.Views.NAME_REQUIRED
        mutable.value.views.any { it.id != except && it.name.equals(name.trim(), ignoreCase = true) } -> Words.Views.NAME_TAKEN
        else -> null
    }

    fun saveView(name: String): String {
        val id = newId("view")
        update { it.copy(views = it.views + View(id, name.trim(), it.list.filters, it.list.sort), list = it.list.copy(viewId = id)) }
        return id
    }

    fun updateView(viewId: String) = update { state ->
        state.copy(views = state.views.map { if (it.id == viewId) it.copy(filters = state.list.filters, sort = state.list.sort) else it })
    }

    fun renameView(viewId: String, name: String) = update { state ->
        state.copy(views = state.views.map { if (it.id == viewId) it.copy(name = name.trim()) else it })
    }

    fun deleteView(viewId: String, label: String) = update { state ->
        state.copy(
            undo = snapshot(state, label),
            views = state.views.filterNot { it.id == viewId },
            list = if (state.list.viewId == viewId) state.list.copy(viewId = null) else state.list,
        )
    }

    /* Issues ------------------------------------------------------------------- */

    private fun projectOf(issue: Issue) = seed.project(issue.projectId)

    /** Changes issues' fields and records each change in their activity. A change to nothing is not recorded. */
    fun edit(ids: Collection<String>, changes: List<Change>, label: String) = update { state ->
        val actorId = state.accountId ?: ""
        val at = now()
        val notes = mutableListOf<Notification>()
        fun name(id: String?) = state.person(id)?.name ?: ""
        fun cycleName(id: String?) = seed.cycle(id)?.name ?: ""
        var changedAny = false
        val issues = state.issues.map { issue ->
            if (issue.id !in ids) return@map issue
            var next = issue
            val recorded = mutableListOf<Activity>()
            fun record(field: Field, from: String, to: String) {
                recorded += Activity.Changed("act-${issue.id}-$at-${field.key}", at, actorId, field, from, to)
            }
            for (change in changes) {
                when (change) {
                    is Change.Title -> if (change.value.isNotBlank() && change.value != next.title) {
                        record(Field.Title, next.title, change.value)
                        next = next.copy(title = change.value.trim())
                    }
                    is Change.Description -> if (change.value != next.description) {
                        record(Field.Description, "", "")
                        next = next.copy(description = change.value)
                    }
                    is Change.ToStatus -> if (change.value != next.status) {
                        record(Field.Status, Words.status(next.status), Words.status(change.value))
                        val closed = !change.value.open
                        next = next.copy(status = change.value, completedAt = if (closed) at else null)
                        val assignee = next.assigneeId
                        if (assignee != null && state.prefs.notifyStatus) {
                            notes += note(assignee, actorId, NotificationKind.Status, issue.id, "moved this to ${Words.status(change.value)}", at)
                        }
                    }
                    is Change.ToPriority -> if (change.value != next.priority) {
                        record(Field.Priority, Words.priority(next.priority), Words.priority(change.value))
                        next = next.copy(priority = change.value)
                    }
                    is Change.Assign -> if (change.personId != next.assigneeId) {
                        record(Field.Assignee, name(next.assigneeId), name(change.personId))
                        next = next.copy(assigneeId = change.personId)
                        if (change.personId != null && state.prefs.notifyAssigned) {
                            notes += note(change.personId, actorId, NotificationKind.Assigned, issue.id, "assigned this to you", at)
                        }
                    }
                    is Change.Labels -> if (change.value != next.labels) {
                        record(Field.Labels, next.labels.joinToString(", "), change.value.joinToString(", "))
                        next = next.copy(labels = change.value)
                    }
                    is Change.AddLabels -> {
                        val merged = (next.labels + change.value).distinct()
                        if (merged != next.labels) {
                            record(Field.Labels, next.labels.joinToString(", "), merged.joinToString(", "))
                            next = next.copy(labels = merged)
                        }
                    }
                    is Change.Estimate -> if (change.value != next.estimate) {
                        record(Field.Estimate, next.estimate?.toString() ?: "", change.value?.toString() ?: "")
                        next = next.copy(estimate = change.value)
                    }
                    is Change.Due -> if (change.value != next.due) {
                        record(Field.Due, next.due?.let { Words.day(it, today) } ?: "", change.value?.let { Words.day(it, today) } ?: "")
                        next = next.copy(due = change.value)
                    }
                    is Change.Parent -> if (change.issueId != next.parentId && change.issueId != issue.id) {
                        record(Field.Parent, next.parentId ?: "", change.issueId ?: "")
                        next = next.copy(parentId = change.issueId)
                    }
                    is Change.ToCycle -> if (change.cycleId != next.cycleId) {
                        record(Field.Cycle, cycleName(next.cycleId), cycleName(change.cycleId))
                        next = next.copy(cycleId = change.cycleId)
                    }
                    is Change.ToComponent -> if (change.componentId != next.componentId) {
                        val components = projectOf(issue)?.components ?: emptyList()
                        fun component(id: String?) = Logic.component(components, id)?.name ?: ""
                        record(Field.Component, component(next.componentId), component(change.componentId))
                        next = next.copy(componentId = change.componentId)
                    }
                }
            }
            if (recorded.isEmpty()) {
                issue
            } else {
                changedAny = true
                next.copy(updatedAt = at, activity = issue.activity + recorded)
            }
        }
        if (!changedAny) {
            state
        } else {
            state.copy(undo = snapshot(state, label), issues = issues, notifications = notes + state.notifications)
        }
    }

    /** The key the next issue of a project takes: one past the highest number the project has used. */
    fun nextKey(projectId: String): Pair<String, Int> {
        val number = (mutable.value.issues.filter { it.projectId == projectId }.maxOfOrNull { it.number } ?: 0) + 1
        return "${seed.project(projectId)?.key ?: "ISSUE"}-$number" to number
    }

    private fun issueIds(state: TrackerState): Set<String> = state.issues.map { it.id }.toSet()

    /** Makes an issue from a draft, or returns null while the draft has errors. */
    fun create(draft: Draft, keepDraft: Boolean = false): String? {
        if (Logic.draftErrors(draft, today).isNotEmpty()) return null
        val projectId = draft.projectId ?: return null
        val (id, number) = nextKey(projectId)
        update { state ->
            val at = now()
            val reporter = state.accountId ?: ""
            val issue = Issue(
                id = id,
                projectId = projectId,
                number = number,
                title = draft.title.trim(),
                description = Logic.document(draft.description, state.people, issueIds(state)),
                status = draft.status,
                priority = draft.priority,
                assigneeId = draft.assigneeId,
                reporterId = reporter,
                labels = draft.labels,
                estimate = draft.estimate,
                due = draft.due,
                parentId = draft.parentId,
                cycleId = draft.cycleId,
                componentId = draft.componentId,
                createdAt = at,
                updatedAt = at,
                completedAt = if (draft.status.open) null else at,
                activity = listOf(Activity.Created("act-$id-created", at, reporter)),
                comments = emptyList(),
            )
            val notes = if (draft.assigneeId != null && state.prefs.notifyAssigned) {
                note(draft.assigneeId, reporter, NotificationKind.Assigned, id, "assigned this to you", at)
            } else {
                emptyList()
            }
            state.copy(
                undo = snapshot(state, Words.Said.created(id)),
                issues = state.issues + issue,
                notifications = notes + state.notifications,
                draft = if (keepDraft) state.draft else null,
            )
        }
        return id
    }

    /** A sub-issue of `parentId` with a title and the parent's project, cycle and component. */
    fun addSubIssue(parentId: String, title: String): String? {
        val parent = mutable.value.issue(parentId) ?: return null
        return create(
            Draft(
                projectId = parent.projectId,
                title = title,
                parentId = parent.id,
                cycleId = parent.cycleId,
                componentId = parent.componentId,
            ),
            keepDraft = true,
        )
    }

    fun duplicate(id: String): String? {
        val issue = mutable.value.issue(id) ?: return null
        return create(
            Draft(
                projectId = issue.projectId,
                title = Words.Issue.copyOf(issue.title),
                description = RichText.editable(issue.description),
                status = issue.status,
                priority = issue.priority,
                assigneeId = issue.assigneeId,
                labels = issue.labels,
                estimate = issue.estimate,
                due = issue.due,
                cycleId = issue.cycleId,
                componentId = issue.componentId,
                parentId = issue.parentId,
            ),
            keepDraft = true,
        )
    }

    fun delete(ids: Collection<String>, label: String) = update { state ->
        val gone = ids.toSet()
        state.copy(
            undo = snapshot(state, label),
            issues = state.issues.filterNot { it.id in gone }.map { if (it.parentId in gone) it.copy(parentId = null) else it },
            notifications = state.notifications.filterNot { it.issueId in gone },
            list = state.list.copy(selection = state.list.selection - gone),
        )
    }

    /** Moves a cycle's unfinished issues to another cycle. Returns how many moved. */
    fun moveUnfinished(fromCycleId: String, toCycleId: String, label: (Int) -> String): Int {
        val ids = Logic.cycleIssues(mutable.value.issues, fromCycleId).filter { it.open }.map { it.id }
        if (ids.isNotEmpty()) edit(ids, listOf(Change.ToCycle(toCycleId)), label(ids.size))
        return ids.size
    }

    /* Comments ----------------------------------------------------------------- */

    /**
     * Posts a comment, or a reply to one, from the text a person wrote. Returns the names of the
     * stand-in accounts it notifies by mention, or null when there was nothing to post.
     */
    fun comment(issueId: String, text: String, replyTo: String? = null): List<String>? {
        if (text.isBlank()) return null
        var notified: List<String>? = null
        update { state ->
            val target = state.issue(issueId) ?: return@update state
            val at = now()
            val author = state.accountId ?: ""
            val body = RichText.fromText(text, state.people, issueIds(state))
            val comment = Comment(newId("comment"), author, at, body, edited = false)
            val mentioned = RichText.mentions(body)
            val notes = mutableListOf<Notification>()
            if (state.prefs.notifyMentions) {
                mentioned.forEach { notes += note(it, author, NotificationKind.Mentioned, issueId, "mentioned you in a comment", at) }
            }
            val assignee = target.assigneeId
            if (assignee != null && assignee !in mentioned) {
                notes += note(assignee, author, NotificationKind.Commented, issueId, "commented", at)
            }
            notified = mentioned.filter { it in seed.accountIds && it != author }.mapNotNull { state.person(it)?.firstName }
            state.copy(
                commentDrafts = if (replyTo == null) state.commentDrafts - issueId else state.commentDrafts,
                notifications = notes + state.notifications,
                issues = state.issues.map { issue ->
                    if (issue.id != issueId) {
                        issue
                    } else {
                        issue.copy(
                            updatedAt = at,
                            activity = issue.activity + Activity.Commented("act-${comment.id}", at, author),
                            comments = if (replyTo == null) {
                                issue.comments + comment
                            } else {
                                issue.comments.map { if (it.id == replyTo) it.copy(replies = it.replies + comment) else it }
                            },
                        )
                    }
                },
            )
        }
        return notified
    }

    fun editComment(issueId: String, commentId: String, text: String) = update { state ->
        if (text.isBlank()) return@update state
        val body = RichText.fromText(text, state.people, issueIds(state))
        fun edit(comment: Comment): Comment =
            if (comment.id == commentId) comment.copy(body = body, edited = true) else comment.copy(replies = comment.replies.map(::edit))
        state.copy(issues = state.issues.map { if (it.id == issueId) it.copy(comments = it.comments.map(::edit)) else it })
    }

    fun deleteComment(issueId: String, commentId: String, label: String) = update { state ->
        state.copy(
            undo = snapshot(state, label),
            issues = state.issues.map { issue ->
                if (issue.id != issueId) {
                    issue
                } else {
                    issue.copy(comments = issue.comments.filterNot { it.id == commentId }.map { c -> c.copy(replies = c.replies.filterNot { it.id == commentId }) })
                }
            },
        )
    }

    fun setCommentDraft(issueId: String, text: String) = update {
        it.copy(commentDrafts = if (text.isEmpty()) it.commentDrafts - issueId else it.commentDrafts + (issueId to text))
    }

    fun setDraft(draft: Draft?) = update { it.copy(draft = draft) }

    /* Notifications ------------------------------------------------------------ */

    fun markRead(ids: Collection<String>, read: Boolean) = update { state ->
        state.copy(notifications = state.notifications.map { if (it.id in ids) it.copy(read = read) else it })
    }

    fun markAllRead() = update { state ->
        state.copy(notifications = state.notifications.map { if (it.personId == state.accountId) it.copy(read = true) else it })
    }

    fun archive(ids: Collection<String>, label: String) = update { state ->
        state.copy(undo = snapshot(state, label), notifications = state.notifications.filterNot { it.id in ids })
    }

    /* Undo --------------------------------------------------------------------- */

    /** Puts back the lists as they were before the last change. Returns what was undone. */
    fun undo(): String? {
        val point = mutable.value.undo ?: return null
        update { state ->
            state.copy(
                issues = point.issues,
                notifications = point.notifications,
                views = point.views,
                undo = null,
                list = state.list.copy(selection = state.list.selection.filter { id -> point.issues.any { it.id == id } }.toSet()),
            )
        }
        return point.label
    }
}
