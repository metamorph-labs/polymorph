// What the screens compute from the workspace: the list's filters, sort and
// pages, the numbers on My work and a project, a cycle's progress and burn-up,
// and the templates a new issue starts from. The same rules as the web app's
// `logic/` folder.

package dev.polymorph.examples.cairn

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters
import kotlinx.serialization.json.JsonObject
import kotlin.math.ceil
import kotlin.math.roundToInt

object Logic {
    fun isOverdue(issue: Issue, today: LocalDate): Boolean = issue.due != null && issue.due < today && issue.open

    /** How many filters narrow the list. The search text counts as one. */
    fun filterCount(filters: Filters): Int =
        (if (filters.query.isBlank()) 0 else 1) +
            listOf(filters.projectId, filters.status, filters.priority, filters.assigneeId, filters.label, filters.cycleId, filters.due)
                .count { it != null }

    fun isFiltered(filters: Filters): Boolean = filterCount(filters) > 0

    /** The issues the filters leave. The search text matches the key, the title and the labels, every word of it. */
    fun filter(issues: List<Issue>, filters: Filters, meId: String, today: LocalDate): List<Issue> {
        val words = filters.query.trim().lowercase().split(Regex("\\s+")).filter { it.isNotEmpty() }
        val assignee = if (filters.assigneeId == Assignee.ME) meId else filters.assigneeId
        val weekEnd = today.plusDays(7)
        return issues.filter { issue ->
            when {
                filters.projectId != null && issue.projectId != filters.projectId -> false
                filters.status == OPEN && !issue.open -> false
                filters.status != null && filters.status != OPEN && issue.status.key != filters.status -> false
                filters.priority != null && issue.priority != filters.priority -> false
                assignee == Assignee.UNASSIGNED && issue.assigneeId != null -> false
                assignee != null && assignee != Assignee.UNASSIGNED && issue.assigneeId != assignee -> false
                filters.label != null && filters.label !in issue.labels -> false
                filters.cycleId != null && issue.cycleId != filters.cycleId -> false
                filters.due == DueFilter.Overdue && !isOverdue(issue, today) -> false
                filters.due == DueFilter.Week && (issue.due == null || issue.due < today || issue.due > weekEnd) -> false
                filters.due == DueFilter.None && issue.due != null -> false
                words.isNotEmpty() -> {
                    val text = "${issue.id} ${issue.title} ${issue.labels.joinToString(" ")}".lowercase()
                    words.all { it in text }
                }
                else -> true
            }
        }
    }

    private val byKey: Comparator<Issue> = compareBy<Issue>({ it.id.substringBefore('-') }, { it.number })

    /**
     * The issues in a sort's order. An issue with no value for the column comes last in both
     * directions, and equal rows keep the order of their keys.
     */
    fun sort(issues: List<Issue>, sort: Sort, people: List<Person>): List<Issue> {
        val names = people.associate { it.id to it.name }
        val sign = if (sort.ascending) 1 else -1
        fun <T : Comparable<T>> blanksLast(a: T?, b: T?): Int = when {
            a == null && b == null -> 0
            a == null -> 1
            b == null -> -1
            else -> sign * a.compareTo(b)
        }
        val compare = Comparator<Issue> { a, b ->
            when (sort.key) {
                SortKey.Id -> sign * byKey.compare(a, b)
                SortKey.Title -> sign * a.title.compareTo(b.title, ignoreCase = true)
                SortKey.Status -> sign * a.status.ordinal.compareTo(b.status.ordinal)
                SortKey.Priority -> sign * a.priority.ordinal.compareTo(b.priority.ordinal)
                SortKey.Assignee -> blanksLast(a.assigneeId?.let { names[it] }?.lowercase(), b.assigneeId?.let { names[it] }?.lowercase())
                SortKey.Estimate -> blanksLast(a.estimate, b.estimate)
                SortKey.Due -> blanksLast(a.due, b.due)
                SortKey.Updated -> sign * a.updatedAt.compareTo(b.updatedAt)
            }
        }
        return issues.sortedWith(compare.then(byKey))
    }

    data class Page<T>(val rows: List<T>, val page: Int, val pageCount: Int)

    /** One page of a list. A page past the end is the last page, so a filter never leaves a blank one. */
    fun <T> page(rows: List<T>, page: Int, perPage: Int): Page<T> {
        val pageCount = maxOf(1, ceil(rows.size / perPage.toDouble()).toInt())
        val at = page.coerceIn(1, pageCount)
        return Page(rows.drop((at - 1) * perPage).take(perPage), at, pageCount)
    }

    /** Every label in use, most used first. */
    fun labelsInUse(issues: List<Issue>): List<String> = issues.flatMap { it.labels }
        .groupingBy { it }.eachCount().entries
        .sortedWith(compareByDescending<Map.Entry<String, Int>> { it.value }.thenBy { it.key })
        .map { it.key }

    fun subIssues(issues: List<Issue>, id: String): List<Issue> = issues.filter { it.parentId == id }.sortedBy { it.number }

    /** The share of sub-issues done, from 0 to 100. Cancelled ones do not count. */
    fun subProgress(children: List<Issue>): Int {
        val counted = children.filter { it.status != Status.Cancelled }
        if (counted.isEmpty()) return 0
        return (counted.count { it.status == Status.Done } * 100.0 / counted.size).roundToInt()
    }

    /** A label as the list keeps it: lower case, hyphens for spaces. Empty when nothing is left. */
    fun cleanLabel(raw: String): String =
        raw.trim().lowercase().replace(Regex("\\s+"), "-").replace(Regex("[^a-z0-9-]"), "")

    /** The issues before and after one in an order. */
    data class Neighbours(val previous: Issue?, val next: Issue?, val at: Int, val total: Int)

    fun neighbours(issues: List<Issue>, listed: List<Issue>, id: String): Neighbours {
        val current = issues.firstOrNull { it.id == id }
        val order = if (listed.any { it.id == id }) listed else issues.filter { it.projectId == current?.projectId }.sortedBy { it.number }
        val at = order.indexOfFirst { it.id == id }
        return Neighbours(order.getOrNull(at - 1), if (at == -1) null else order.getOrNull(at + 1), at + 1, order.size)
    }

    /** A component's name with the areas above it: "Onboarding / Sign-up". */
    fun componentPath(components: List<Component>, id: String): String? {
        for (component in components) {
            if (component.id == id) return component.name
            componentPath(component.children, id)?.let { return "${component.name} / $it" }
        }
        return null
    }

    fun component(components: List<Component>, id: String?): Component? {
        if (id == null) return null
        for (component in components) {
            if (component.id == id) return component
            component(component.children, id)?.let { return it }
        }
        return null
    }

    /* Cycles ------------------------------------------------------------------- */

    enum class Phase { Past, Current, Next }

    fun phase(cycle: Cycle, today: LocalDate): Phase = when {
        cycle.end < today -> Phase.Past
        cycle.start > today -> Phase.Next
        else -> Phase.Current
    }

    fun currentCycle(cycles: List<Cycle>, today: LocalDate): Cycle? = cycles.firstOrNull { phase(it, today) == Phase.Current }

    fun nextCycle(cycles: List<Cycle>, today: LocalDate): Cycle? =
        cycles.filter { phase(it, today) == Phase.Next }.minByOrNull { it.start }

    data class Progress(val total: Int, val done: Int, val points: Int, val donePoints: Int, val percent: Int)

    /** A cycle's issues. Cancelled issues are out of its scope. */
    fun cycleIssues(issues: List<Issue>, cycleId: String): List<Issue> =
        issues.filter { it.cycleId == cycleId && it.status != Status.Cancelled }

    fun progress(scope: List<Issue>): Progress {
        val done = scope.filter { it.status == Status.Done }
        return Progress(
            total = scope.size,
            done = done.size,
            points = scope.sumOf { it.estimate ?: 0 },
            donePoints = done.sumOf { it.estimate ?: 0 },
            percent = if (scope.isEmpty()) 0 else (done.size * 100.0 / scope.size).roundToInt(),
        )
    }

    data class BurnPoint(val day: LocalDate, val done: Int?, val ideal: Double)

    /** A cycle day by day: what was done by each day, against an even pace to its scope. */
    fun burnUp(cycle: Cycle, scope: List<Issue>, today: LocalDate): List<BurnPoint> {
        val days = ChronoUnit.DAYS.between(cycle.start, cycle.end).toInt() + 1
        return (0 until days).map { at ->
            val day = cycle.start.plusDays(at.toLong())
            val done = scope.count { it.status == Status.Done && it.completedAt != null && !it.completedAt.toLocalDate().isAfter(day) }
            BurnPoint(day, if (day > today) null else done, ((at + 1) * scope.size * 10.0 / days).roundToInt() / 10.0)
        }
    }

    /** Whole days left in a cycle, today included. Zero once it has ended. */
    fun daysLeft(cycle: Cycle, today: LocalDate): Int = maxOf(0, ChronoUnit.DAYS.between(today, cycle.end).toInt() + 1)

    /* Numbers ------------------------------------------------------------------ */

    data class WeekFlow(val week: LocalDate, val created: Int, val completed: Int)

    fun monday(day: LocalDate): LocalDate = day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))

    /** Issues written and finished in each of the last `weeks` weeks, oldest first. */
    fun weeklyFlow(issues: List<Issue>, today: LocalDate, weeks: Int): List<WeekFlow> {
        val thisWeek = monday(today)
        return (0 until weeks).map { at ->
            val week = thisWeek.plusWeeks((at - weeks + 1).toLong())
            val end = week.plusDays(6)
            fun inWeek(day: LocalDate?) = day != null && day >= week && day <= end
            WeekFlow(
                week,
                issues.count { inWeek(it.createdAt.toLocalDate()) },
                issues.count { it.status == Status.Done && inWeek(it.completedAt?.toLocalDate()) },
            )
        }
    }

    /** The open statuses and done, with how many issues each holds. Empty statuses are left out. */
    fun statusShares(issues: List<Issue>): List<Pair<Status, Int>> = Status.entries
        .filter { it != Status.Cancelled }
        .map { status -> status to issues.count { it.status == status } }
        .filter { it.second > 0 }

    data class Load(val person: Person, val open: Int, val points: Int, val overdue: Int, val inReview: Int)

    /** What each person is carrying now, heaviest first. */
    fun workload(issues: List<Issue>, people: List<Person>, today: LocalDate): List<Load> = people.map { person ->
        val mine = issues.filter { it.assigneeId == person.id && it.open }
        Load(person, mine.size, mine.sumOf { it.estimate ?: 0 }, mine.count { isOverdue(it, today) }, mine.count { it.status == Status.InReview })
    }.sortedWith(compareByDescending<Load> { it.points }.thenBy { it.person.name })

    /** Median days from written to done, over the issues finished in the last `days` days. */
    fun medianLeadDays(issues: List<Issue>, today: LocalDate, days: Long): Double? {
        val since = today.minusDays(days)
        val leads = issues
            .filter { it.status == Status.Done && it.completedAt != null && !it.completedAt.toLocalDate().isBefore(since) }
            .map { ChronoUnit.MINUTES.between(it.createdAt, it.completedAt) / 1440.0 }
            .sorted()
        if (leads.isEmpty()) return null
        val middle = leads.size / 2
        val median = if (leads.size % 2 == 1) leads[middle] else (leads[middle - 1] + leads[middle]) / 2
        return (median * 10).roundToInt() / 10.0
    }

    /** How many issues were finished in the `days` up to today, and in the `days` before that. */
    fun completedIn(issues: List<Issue>, today: LocalDate, days: Long): Pair<Int, Int> {
        val from = today.minusDays(days)
        val before = today.minusDays(2 * days)
        val done = issues.filter { it.status == Status.Done && it.completedAt != null }.map { it.completedAt!!.toLocalDate() }
        return done.count { it > from } to done.count { it > before && it <= from }
    }

    /* New issues --------------------------------------------------------------- */

    enum class Template { Blank, Bug, Feature }

    private fun heading(text: String) = "# $text"

    /** The outline a bug report starts from, as the text a person edits. */
    fun bugOutline(): String = listOf(
        heading(Words.Create.Bug.WHAT), Words.Create.Bug.WHAT_BODY,
        heading(Words.Create.Bug.EXPECTED), Words.Create.Bug.EXPECTED_BODY,
        heading(Words.Create.Bug.STEPS), "1. ${Words.Create.Bug.STEP_1}\n2. ${Words.Create.Bug.STEP_2}",
    ).joinToString("\n\n")

    /** The outline a feature request starts from, as the text a person edits. */
    fun featureOutline(): String = listOf(
        heading(Words.Create.Feature.WHY), Words.Create.Feature.WHY_BODY,
        heading(Words.Create.Feature.SCOPE), "- ${Words.Create.Feature.SCOPE_1}",
        heading(Words.Create.Feature.DONE), "- ${Words.Create.Feature.DONE_1}",
    ).joinToString("\n\n")

    /** A new issue's first values for a template: a bug starts high, labelled and outlined. */
    fun draftFor(template: Template, projectId: String?, status: Status = Status.Todo): Draft = when (template) {
        Template.Blank -> Draft(projectId = projectId, status = status)
        Template.Bug -> Draft(
            projectId = projectId,
            status = status,
            labels = listOf("bug"),
            priority = Priority.High,
            description = bugOutline(),
            template = template,
        )
        Template.Feature -> Draft(
            projectId = projectId,
            status = Status.Backlog,
            labels = listOf("feature"),
            description = featureOutline(),
            template = template,
        )
    }

    enum class DraftField { Title, Project, Due }

    data class DraftError(val field: DraftField, val message: String)

    /** What stops a draft from becoming an issue. An empty list means it can be created. */
    fun draftErrors(draft: Draft, today: LocalDate): List<DraftError> = buildList {
        val title = draft.title.trim()
        if (title.isEmpty()) add(DraftError(DraftField.Title, Words.Create.E_TITLE))
        else if (title.length > 140) add(DraftError(DraftField.Title, Words.Create.E_TITLE_LONG))
        if (draft.projectId == null) add(DraftError(DraftField.Project, Words.Create.E_PROJECT))
        if (draft.due != null && draft.due < today) add(DraftError(DraftField.Due, Words.Create.E_DUE))
    }

    /** A document the editor's text stands for, an empty one for blank text. */
    fun document(text: String, people: List<Person>, issueIds: Set<String>): JsonObject =
        if (text.isBlank()) RichText.empty() else RichText.fromText(text, people, issueIds)
}

/** What the new-issue form holds while it is being written. */
data class Draft(
    val projectId: String? = null,
    val title: String = "",
    /** The description as the text a person edits. */
    val description: String = "",
    val status: Status = Status.Todo,
    val priority: Priority = Priority.Medium,
    val assigneeId: String? = null,
    val labels: List<String> = emptyList(),
    val estimate: Int? = null,
    val due: LocalDate? = null,
    val cycleId: String? = null,
    val componentId: String? = null,
    val parentId: String? = null,
    /** The template the draft started from, which names the form. */
    val template: Logic.Template = Logic.Template.Blank,
)
