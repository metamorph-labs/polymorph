// The routes of the emitted screens. Each reads the store, builds the model its
// screen's spec declares, and implements the screen's actions against the store
// and the router. The screens themselves (`*Screen.kt`, written by
// `pnpm emit:examples` from `Screens/*.json`) hold none of this.

package dev.polymorph.examples.cairn

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDonutCenter
import dev.polymorph.ui.PMDonutSegment
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone

/* Sign in ------------------------------------------------------------------ */

@Composable
fun SignInRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    var account by rememberSaveable { mutableStateOf(app.seed.accountIds.first()) }
    val people = app.seed.accountIds.mapNotNull { state.person(it) }
    val chosen = people.firstOrNull { it.id == account } ?: people.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.SignIn.TITLE,
            description = Words.SignIn.DESCRIPTION,
            accountsLabel = Words.SignIn.ACCOUNTS,
            accounts = people.map { PMChoiceCardOption(value = it.id, label = it.name, description = "${it.role} · ${it.team}") },
            account = chosen.id,
            continueLabel = Words.SignIn.continueAs(chosen.firstName),
            footer = Words.SignIn.FOOTER,
            art = Art.CAIRN,
            artAlt = Words.SignIn.ART,
        ),
        actions = object : SignInActions {
            override fun onAccountChange(value: String) {
                account = value
            }
            override fun onContinue() = app.signIn(chosen.id)
        },
    )
}

/* My work ------------------------------------------------------------------ */

/** An activity entry as a person reads it: who did what, and the change. */
fun activityLine(entry: Activity, state: TrackerState): Pair<String, String?> {
    val name = state.person(entry.actorId)?.name ?: Words.Activity.SOMEONE
    return when (entry) {
        is Activity.Created -> Words.Activity.created(name) to null
        is Activity.Commented -> Words.Activity.commented(name) to null
        is Activity.Changed -> when {
            entry.field == Field.Title || entry.field == Field.Description -> Words.Activity.edited(name, entry.field.label) to null
            entry.from.isEmpty() && entry.to.isNotEmpty() -> Words.Activity.set(name, entry.field.label) to entry.to
            entry.to.isEmpty() -> Words.Activity.cleared(name, entry.field.label) to entry.from.takeIf { it.isNotEmpty() }
            else -> Words.Activity.changed(name, entry.field.label) to Words.Activity.fromTo(entry.from, entry.to)
        }
    }
}

private const val MINE_SHOWN = 6

@Composable
fun MyWorkRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val me = state.me ?: return
    val today = app.today
    val mine = state.issues.filter { it.assigneeId == me.id && it.open }
    val sorted = mine.sortedWith(compareBy<Issue>({ it.priority.ordinal }, { it.due ?: today.plusYears(10) }, { it.id }))
    val cycle = Logic.currentCycle(app.seed.cycles, today)
    val scope = cycle?.let { Logic.cycleIssues(state.issues, it.id) } ?: emptyList()
    val progress = Logic.progress(scope)
    val weekEnd = today.plusDays(7)
    val dueSoon = mine.filter { issue -> issue.due?.let { it >= today && it <= weekEnd } == true }
    val overdue = mine.count { Logic.isOverdue(it, today) }
    val doneThisCycle = scope.filter { it.assigneeId == me.id && it.status == Status.Done }
    val activity = state.issues
        .filter { it.assigneeId == me.id || it.reporterId == me.id }
        .flatMap { issue -> issue.activity.filter { it.actorId != me.id && it !is Activity.Created }.map { issue to it } }
        .sortedByDescending { it.second.at }
        .take(8)
    val status = loadStatus(app, "my-work")
    fun openIssues(filters: Filters, sort: Sort) {
        app.tracker.setFilters(filters)
        app.tracker.setSort(sort)
        app.router.show(Tab.Issues)
    }
    MyWorkScreen(
        model = MyWorkModel(
            loadStatus = status,
            title = Words.MyWork.title(me.firstName),
            description = cycle?.let { Words.MyWork.description(it.name, Logic.daysLeft(it, today) - 1) } ?: Words.MyWork.NO_CYCLE,
            refreshing = refreshing,
            newIssueLabel = Words.MyWork.NEW_ISSUE,
            stats = listOf(
                PMStatProps(label = Words.MyWork.OPEN, value = mine.size.toString(), numeric = true, description = Words.MyWork.openDetail(mine.sumOf { it.estimate ?: 0 })),
                PMStatProps(label = Words.MyWork.DUE, value = dueSoon.size.toString(), numeric = true, description = Words.MyWork.overdue(overdue)),
                PMStatProps(label = Words.MyWork.REVIEW, value = mine.count { it.status == Status.InReview }.toString(), numeric = true, description = Words.MyWork.REVIEW_DETAIL),
                PMStatProps(label = Words.MyWork.DONE, value = doneThisCycle.size.toString(), numeric = true, description = Words.MyWork.doneDetail(doneThisCycle.sumOf { it.estimate ?: 0 })),
            ),
            mineTitle = Words.MyWork.MINE,
            mine = sorted.take(MINE_SHOWN).map { issue ->
                issueRow(issue, listOfNotNull(issue.id, Words.status(issue.status), issue.due?.let { Words.due(it, today) }).joinToString(" · "))
            },
            hasMine = mine.isNotEmpty(),
            mineEmptyTitle = Words.MyWork.MINE_EMPTY_TITLE,
            mineEmptyBody = Words.MyWork.MINE_EMPTY_BODY,
            mineEmptyAction = Words.MyWork.MINE_EMPTY_ACTION,
            seeAllLabel = if (mine.size > MINE_SHOWN) Words.MyWork.more(mine.size - MINE_SHOWN) else Words.MyWork.SEE_ALL,
            cycleTitle = Words.MyWork.CYCLE,
            hasCycle = cycle != null,
            cycleName = cycle?.let { "${it.name} · ${Words.span(it.start, it.end, today)}" } ?: "",
            cycleProgress = progress.percent.toDouble(),
            cycleProgressLabel = Words.Cycles.progress(cycle?.name ?: ""),
            cycleSummary = Words.MyWork.cycleProgress(progress.done, progress.total),
            noCycle = Words.MyWork.NO_CYCLE,
            cycleLink = Words.MyWork.CYCLE_LINK,
            activityTitle = Words.MyWork.ACTIVITY,
            activity = activity.map { (issue, entry) ->
                val (title, change) = activityLine(entry, state)
                PMTimelineEvent(
                    title = title,
                    time = Words.whenAt(entry.at, today),
                    detail = listOfNotNull("${issue.id}: ${issue.title}", change).joinToString("\n"),
                    icon = if (entry is Activity.Commented) PMIconRole.Comment else PMIconRole.Edit,
                    tone = PMTimelineTone.Neutral,
                    href = issue.id,
                )
            },
            hasActivity = activity.isNotEmpty(),
            activityEmpty = Words.MyWork.ACTIVITY_EMPTY,
        ),
        actions = object : MyWorkActions {
            override fun onRetry() = app.loads.retry("my-work")
            override fun onRefresh() = app.refresh()
            override fun onNewIssue() = startIssue(app)
            override fun onBrowseBacklog() = openIssues(Filters(status = Status.Backlog.key), Sort(SortKey.Priority, ascending = true))
            override fun onSeeAll() = openIssues(Filters(status = OPEN, assigneeId = Assignee.ME), Sort(SortKey.Priority, ascending = true))
            override fun onOpenIssue(issueId: String) = app.router.open(Destination.IssueDetail(issueId))
            override fun onOpenCycle() {
                app.cycleShown.value = cycle?.id
                app.router.show(Tab.More, Destination.Cycles)
            }
            override fun onOpenActivity(href: String) = app.router.open(Destination.IssueDetail(href))
        },
    )
}

/** Opens the new-issue form, on the draft left earlier when there is one. */
fun startIssue(app: Cairn, template: Logic.Template = Logic.Template.Blank, projectId: String? = null, status: Status = Status.Todo) {
    val held = app.tracker.state.value.draft
    if (held == null || template != Logic.Template.Blank || projectId != null) {
        app.tracker.setDraft(Logic.draftFor(template, projectId ?: app.tracker.state.value.list.filters.projectId, status))
        app.draftRestored = false
    } else {
        app.draftRestored = true
    }
    app.router.open(Destination.NewIssue)
}

/* Projects ----------------------------------------------------------------- */

@Composable
fun ProjectsRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    ProjectsScreen(
        model = ProjectsModel(
            loadStatus = loadStatus(app, "projects", empty = app.seed.projects.isEmpty()),
            title = Words.Projects.TITLE,
            description = Words.Projects.DESCRIPTION,
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(title = Words.Projects.EMPTY_TITLE, description = Words.Projects.EMPTY_BODY, icon = PMIconRole.Folder),
            projects = app.seed.projects.map { project ->
                val issues = state.issues.filter { it.projectId == project.id }
                val done = issues.count { it.status == Status.Done }
                val open = issues.count { it.open }
                val lead = state.person(project.leadId)
                ProjectCard(
                    id = project.id,
                    href = "cairn://projects/${project.id}",
                    label = project.name,
                    name = project.name,
                    key = project.key,
                    summary = project.summary,
                    percent = if (issues.isEmpty()) 0.0 else done * 100.0 / issues.size,
                    progressLabel = Words.Projects.progress(project.name),
                    counts = if (issues.isEmpty()) Words.Projects.NONE else "${Words.Projects.open(open)}, ${Words.Projects.done(done)}",
                    leadName = lead?.name ?: "",
                    lead = Words.Projects.lead(lead?.firstName ?: ""),
                )
            },
        ),
        actions = object : ProjectsActions {
            override fun onRetry() = app.loads.retry("projects")
            override fun onRefresh() = app.refresh()
            override fun onOpen(projectId: String, href: String) = app.router.open(Destination.ProjectDetail(projectId))
        },
    )
}

private const val FLOW_WEEKS = 8

@Composable
fun ProjectRoute(app: Cairn, projectId: String) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val project = app.seed.project(projectId)
    if (project == null) {
        Missing(
            title = Words.Project.NOT_FOUND_TITLE,
            body = Words.Project.NOT_FOUND_BODY,
            back = Words.Project.BACK,
            onBack = { app.router.back() },
        )
        return
    }
    val today = app.today
    val issues = state.issues.filter { it.projectId == project.id }
    val open = issues.filter { it.open }
    val (doneLately, doneBefore) = Logic.completedIn(issues, today, 30)
    val lead = Logic.medianLeadDays(issues, today, 90)
    val shares = Logic.statusShares(open)
    val load = Logic.workload(issues, state.people, today).filter { it.points > 0 }
    val recent = issues.sortedByDescending { it.updatedAt }.take(6)
    val key = "project:$projectId"
    val status = loadStatus(app, key)
    // A Dashboard draws an empty load as ready, so the page's own empty state stands for it,
    // and the numbers of the issues it holds back are left out with them.
    val empty = issues.isEmpty() || status == PMLoadStatus.Empty
    ProjectScreen(
        model = ProjectModel(
            loadStatus = status,
            title = project.name,
            description = project.summary,
            backLabel = Words.Project.BACK,
            refreshing = refreshing,
            boardLabel = Words.Project.BOARD,
            issuesLabel = Words.Project.ISSUES,
            stats = if (empty) emptyList() else listOf(
                PMStatProps(label = Words.Project.OPEN, value = open.size.toString(), numeric = true, description = Words.Project.openDetail(open.sumOf { it.estimate ?: 0 })),
                PMStatProps(label = Words.Project.DONE, value = doneLately.toString(), numeric = true, description = Words.Project.doneDelta(doneBefore)),
                PMStatProps(label = Words.Project.LEAD, value = lead?.let(Words.Project::leadValue) ?: Words.Project.LEAD_NONE, description = Words.Project.LEAD_DETAIL),
                PMStatProps(label = Words.Project.OVERDUE, value = open.count { Logic.isOverdue(it, today) }.toString(), numeric = true, description = Words.Project.OVERDUE_DETAIL),
            ),
            flowTitle = Words.Project.FLOW,
            flowData = Logic.weeklyFlow(issues, today, FLOW_WEEKS).map {
                mapOf(
                    "week" to PMChartValue.Text(Words.day(it.week, today)),
                    "created" to PMChartValue.Number(it.created.toDouble()),
                    "completed" to PMChartValue.Number(it.completed.toDouble()),
                )
            },
            flowSeries = listOf(
                PMChartSeries(key = "created", label = Words.Project.FLOW_CREATED),
                PMChartSeries(key = "completed", label = Words.Project.FLOW_COMPLETED),
            ),
            flowX = PMChartXAxis(key = "week", label = Words.Project.WEEK),
            flowY = PMChartYAxis(label = Words.Project.FLOW_AXIS),
            hasShares = shares.isNotEmpty(),
            statusTitle = Words.Project.STATUS,
            statusSegments = shares.map { (status, count) -> PMDonutSegment(key = status.key, label = Words.status(status), value = count.toDouble()) },
            statusCenter = PMDonutCenter(value = open.size.toString(), label = Words.Project.STATUS_CENTRE),
            hasLoad = load.isNotEmpty(),
            loadTitle = Words.Project.LOAD,
            loadData = load.map { mapOf("person" to PMChartValue.Text(it.person.firstName), "points" to PMChartValue.Number(it.points.toDouble())) },
            loadSeries = listOf(PMChartSeries(key = "points", label = Words.Project.LOAD_SERIES)),
            loadX = PMChartXAxis(key = "person", label = Words.Project.PERSON),
            loadY = PMChartYAxis(label = Words.Project.LOAD_SERIES),
            recentTitle = Words.Project.RECENT,
            recent = recent.map { issueRow(it, "${it.id} · ${Words.whenAt(it.updatedAt, today)}") },
            hasRecent = recent.isNotEmpty(),
            recentEmpty = Words.Project.RECENT_EMPTY,
            aboutTitle = Words.Project.ABOUT,
            about = listOf(
                PMDescriptionListItem(term = Words.Project.KEY, detail = { PMText(project.key) }),
                PMDescriptionListItem(term = Words.Project.LEAD_TERM, detail = { PMText(state.person(project.leadId)?.name ?: "") }),
                PMDescriptionListItem(term = Words.Project.STARTED, detail = { PMText(Words.day(project.startedOn, today)) }),
                PMDescriptionListItem(
                    term = Words.Project.PEOPLE,
                    detail = { PMText(project.memberIds.mapNotNull { state.person(it)?.name }.joinToString(", ")) },
                ),
            ),
            hasIssues = !empty,
            emptyTitle = Words.Project.EMPTY_TITLE,
            emptyBody = Words.Project.EMPTY_BODY,
            emptyAction = Words.Project.EMPTY_ACTION,
        ),
        actions = object : ProjectActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onRetry() = app.loads.retry(key)
            override fun onRefresh() = app.refresh()
            override fun onBoard() = app.router.open(Destination.Board(project.id))
            override fun onIssues() {
                app.tracker.setFilters(Filters(projectId = project.id))
                app.router.show(Tab.Issues)
            }
            override fun onOpenIssue(issueId: String) = app.router.open(Destination.IssueDetail(issueId))
            override fun onWriteFirst() = startIssue(app, projectId = project.id)
        },
    )
}

/* More --------------------------------------------------------------------- */

private enum class MorePlace(val title: String, val detail: String, val icon: PMIconRole, val destination: Destination) {
    Cycles(Words.Nav.CYCLES, Words.More.CYCLES_DETAIL, PMIconRole.Calendar, Destination.Cycles),
    Team(Words.Nav.TEAM, Words.More.TEAM_DETAIL, PMIconRole.Team, Destination.Team),
    Settings(Words.Nav.SETTINGS, Words.More.SETTINGS_DETAIL, PMIconRole.Settings, Destination.Settings),
}

/** What a saved view narrows the list by, in a line. */
fun viewSummary(view: View, state: TrackerState, seed: Seed): String {
    val filters = view.filters
    val parts = listOfNotNull(
        filters.projectId?.let { seed.project(it)?.name },
        filters.status?.let { if (it == OPEN) Words.Issues.OPEN else Status.of(it)?.let(Words::status) },
        filters.priority?.let(Words::priority),
        filters.assigneeId?.let {
            when (it) {
                Assignee.ME -> Words.Issues.ME
                Assignee.UNASSIGNED -> Words.Issues.UNASSIGNED
                else -> state.person(it)?.name
            }
        },
        filters.label,
        filters.cycleId?.let { seed.cycle(it)?.name },
        filters.due?.let {
            when (it) {
                DueFilter.Overdue -> Words.Issues.OVERDUE
                DueFilter.Week -> Words.Issues.WEEK
                DueFilter.None -> Words.Issues.NO_DUE
            }
        },
        filters.query.takeIf { it.isNotBlank() }?.let { "“$it”" },
    )
    return parts.joinToString(" · ")
}

@Composable
fun MoreRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    MoreScreen(
        model = MoreModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.More.TITLE,
            description = Words.More.DESCRIPTION,
            placesLabel = Words.More.PLACES,
            places = MorePlace.entries.map { MoreRow(it.name, it.title, it.detail, it.icon) },
            viewsTitle = Words.More.VIEWS,
            views = state.views.map { MoreRow(it.id, it.name, viewSummary(it, state, app.seed), PMIconRole.Filter) },
            hasViews = state.views.isNotEmpty(),
            noViews = Words.More.NO_VIEWS,
            emptyState = PMEmptyStateProps(title = Words.More.TITLE),
        ),
        actions = object : MoreActions {
            override fun onPlace(id: String) {
                MorePlace.entries.firstOrNull { it.name == id }?.let { app.router.open(it.destination) }
            }
            override fun onView(id: String) {
                app.tracker.applyView(id)
                app.router.show(Tab.Issues)
            }
        },
    )
}

/* Settings ----------------------------------------------------------------- */

@Composable
fun SettingsRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val me = state.me ?: return
    var resetOpen by remember { mutableStateOf(false) }
    var signOutOpen by remember { mutableStateOf(false) }
    var nameError by remember { mutableStateOf<String?>(null) }
    val prefs = state.prefs
    BackHandler { app.router.back() }
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.Settings.TITLE,
            description = Words.Settings.DESCRIPTION,
            backLabel = Words.More.TITLE,
            words = SettingsWords(),
            name = me.name,
            nameError = nameError,
            role = me.role,
            email = me.email,
            pairing = prefs.pairing,
            pairingOptions = Pairings.options,
            mode = when (prefs.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(system = Words.Settings.MODE_SYSTEM, light = Words.Settings.MODE_LIGHT, dark = Words.Settings.MODE_DARK),
            density = prefs.density?.name ?: THEME_DENSITY,
            densityOptions = listOf(
                option(THEME_DENSITY, Words.Settings.DENSITY_THEME),
                option(Density.Compact.name, Words.Settings.DENSITY_COMPACT),
                option(Density.Standard.name, Words.Settings.DENSITY_STANDARD),
                option(Density.Comfortable.name, Words.Settings.DENSITY_COMFORTABLE),
            ),
            startPage = prefs.startPage.name,
            startPageOptions = listOf(
                option(StartPage.MyWork.name, Words.Nav.MY_WORK),
                option(StartPage.Issues.name, Words.Nav.ISSUES),
                option(StartPage.Inbox.name, Words.Nav.INBOX),
            ),
            perPage = prefs.perPage.toString(),
            perPageOptions = Prefs.PER_PAGE.map { PMSegmentedControlOption(value = it.toString(), label = it.toString()) },
            notifyAssigned = prefs.notifyAssigned,
            notifyMentions = prefs.notifyMentions,
            notifyStatus = prefs.notifyStatus,
            resetOpen = resetOpen,
            signOutHelp = Words.Settings.signOutHelp(me.name),
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onNameCommit(value: String) {
                if (app.tracker.rename(value)) {
                    nameError = null
                    app.notify(Words.Said.RENAMED)
                } else {
                    nameError = Words.Settings.NAME_REQUIRED
                }
            }
            override fun onPairingChange(value: String?) {
                value?.let { pairing -> app.tracker.setPrefs { it.copy(pairing = pairing) } }
            }
            override fun onModeChange(value: PMModePreference) = app.tracker.setPrefs {
                it.copy(
                    mode = when (value) {
                        PMModePreference.System -> ModeChoice.System
                        PMModePreference.Light -> ModeChoice.Light
                        PMModePreference.Dark -> ModeChoice.Dark
                    },
                )
            }
            override fun onDensityChange(value: String?) = app.tracker.setPrefs { it.copy(density = Density.entries.firstOrNull { d -> d.name == value }) }
            override fun onStartPageChange(value: String?) {
                StartPage.entries.firstOrNull { it.name == value }?.let { page -> app.tracker.setPrefs { it.copy(startPage = page) } }
            }
            override fun onPerPageChange(value: String) {
                value.toIntOrNull()?.let { count -> app.tracker.setPrefs { it.copy(perPage = count) } }
            }
            override fun onNotifyAssignedChange(next: Boolean) = app.tracker.setPrefs { it.copy(notifyAssigned = next) }
            override fun onNotifyMentionsChange(next: Boolean) = app.tracker.setPrefs { it.copy(notifyMentions = next) }
            override fun onNotifyStatusChange(next: Boolean) = app.tracker.setPrefs { it.copy(notifyStatus = next) }
            override fun onResetAsk() {
                resetOpen = true
            }
            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }
            override fun onReset() {
                resetOpen = false
                app.tracker.reset()
                app.notify(Words.Said.RESET)
            }
            override fun onSignOutAsk() {
                signOutOpen = true
            }
            override fun onSignOutOpenChange(open: Boolean) {
                signOutOpen = open
            }
            override fun onSignOut() {
                signOutOpen = false
                app.signOut()
            }
        },
    )
}

/** The density choice that leaves it to the theme. */
private const val THEME_DENSITY = "theme"

/* New issue ---------------------------------------------------------------- */

@Composable
fun NewIssueRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val draft = state.draft ?: Draft()
    var tried by remember { mutableStateOf(false) }
    var discardOpen by remember { mutableStateOf(false) }
    val errors = if (tried) Logic.draftErrors(draft, app.today) else emptyList()
    fun errorOf(field: Logic.DraftField) = errors.firstOrNull { it.field == field }?.message
    val project = app.seed.project(draft.projectId)
    val dirty = draft.title.isNotBlank() || (draft.description.isNotBlank() && draft.template == Logic.Template.Blank)
    fun edit(change: Draft.() -> Draft) = app.tracker.setDraft(draft.change())
    fun leave() {
        if (dirty) discardOpen = true else {
            app.tracker.setDraft(null)
            app.router.back()
        }
    }
    BackHandler { leave() }
    NewIssueScreen(
        model = NewIssueModel(
            loadStatus = PMLoadStatus.Ready,
            title = when (draft.template) {
                Logic.Template.Blank -> Words.Create.TITLE
                Logic.Template.Bug -> Words.Create.BUG_TITLE
                Logic.Template.Feature -> Words.Create.FEATURE_TITLE
            },
            description = Words.Create.DESCRIPTION,
            words = NewIssueWords(),
            errorsTitle = Words.Create.ERRORS,
            errors = errors.map { PMErrorSummaryError(label = it.message, fieldId = it.field.name.lowercase()) },
            restored = app.draftRestored && dirty,
            titleText = draft.title,
            titleError = errorOf(Logic.DraftField.Title),
            projectId = draft.projectId,
            projectError = errorOf(Logic.DraftField.Project),
            projectOptions = Options.projects(app.seed),
            status = draft.status.key,
            statusOptions = Options.statuses(),
            priority = draft.priority.key,
            priorityOptions = Options.priorities(),
            assigneeId = draft.assigneeId,
            people = Options.people(state, project),
            descriptionText = draft.description,
            labels = draft.labels,
            estimate = draft.estimate?.toDouble(),
            due = draft.due?.calendar(),
            dueError = errorOf(Logic.DraftField.Due),
            cycleId = draft.cycleId,
            cycleOptions = Options.cycles(app.seed, app.today),
            componentId = draft.componentId,
            components = project?.components?.let(Options::components) ?: emptyList(),
            hasComponents = project != null,
            discardOpen = discardOpen,
        ),
        actions = object : NewIssueActions {
            override fun onBack() = leave()
            override fun onSubmit() {
                tried = true
                val id = app.tracker.create(draft) ?: return
                app.router.replace(Destination.IssueDetail(id))
                app.notify(Words.Said.created(id), Words.Undo.ACTION) { app.undo() }
            }
            override fun onDiscardAsk() {
                if (dirty) discardOpen = true else leave()
            }
            override fun onTitleChange(value: String) = edit { copy(title = value) }
            override fun onProjectChange(value: String?) = edit {
                // A component belongs to a project, so a new project clears it.
                copy(projectId = value, componentId = if (value == projectId) componentId else null)
            }
            override fun onStatusChange(value: String?) = edit { copy(status = value?.let(Status::of) ?: status) }
            override fun onPriorityChange(value: String?) = edit { copy(priority = value?.let(Priority::of) ?: priority) }
            override fun onAssigneeChange(value: String?) = edit { copy(assigneeId = value) }
            override fun onDescriptionChange(value: String) = edit { copy(description = value) }
            override fun onLabelsChange(value: List<String>) = edit { copy(labels = value.map(Logic::cleanLabel).filter { it.isNotEmpty() }.distinct()) }
            override fun onEstimateChange(value: Double?) = edit { copy(estimate = value?.toInt()) }
            override fun onDueChange(value: dev.polymorph.ui.PMCalendarDate?) = edit { copy(due = value?.local()) }
            override fun onCycleChange(value: String?) = edit { copy(cycleId = value) }
            override fun onComponentChange(value: String?) = edit { copy(componentId = value) }
            override fun onDiscardOpenChange(open: Boolean) {
                discardOpen = open
            }
            override fun onDiscard() {
                discardOpen = false
                app.tracker.setDraft(null)
                app.router.back()
            }
        },
    )
}

/* Writing ------------------------------------------------------------------ */

@Composable
fun WriteRoute(app: Cairn, destination: Destination.Write) {
    val state by app.tracker.state.collectAsState()
    val issue = state.issue(destination.issueId)
    if (issue == null) {
        Missing(Words.Issue.NOT_FOUND_TITLE, Words.Issue.NOT_FOUND_BODY, Words.Issue.BACK) { app.router.back() }
        return
    }
    val comment = issue.comments.flatMap { listOf(it) + it.replies }.firstOrNull { it.id == destination.commentId }
    val start = when (destination.writing) {
        Writing.Description -> RichText.editable(issue.description)
        Writing.EditComment -> comment?.let { RichText.editable(it.body) } ?: ""
        Writing.Reply -> ""
    }
    var text by rememberSaveable(destination) { mutableStateOf(start) }
    var error by remember { mutableStateOf<String?>(null) }
    val author = state.person(comment?.authorId)?.name ?: ""
    BackHandler { app.router.back() }
    WriteScreen(
        model = WriteModel(
            loadStatus = PMLoadStatus.Ready,
            title = when (destination.writing) {
                Writing.Description -> if (RichText.isEmpty(issue.description)) Words.Issue.ADD_DESCRIPTION else Words.Issue.EDIT_DESCRIPTION
                Writing.Reply -> Words.Comments.replyTo(author)
                Writing.EditComment -> Words.Comments.editTitle(author)
            },
            description = "${issue.id}: ${issue.title}",
            backLabel = issue.id,
            fieldLabel = when (destination.writing) {
                Writing.Description -> Words.Issue.DESCRIPTION
                Writing.Reply -> Words.Comments.REPLY
                Writing.EditComment -> Words.Comments.FIELD
            },
            hint = Words.Comments.WRITE_HINT,
            text = text,
            placeholder = if (destination.writing == Writing.Reply) Words.Comments.REPLY_PLACEHOLDER else Words.Comments.PLACEHOLDER,
            error = error,
            saveLabel = if (destination.writing == Writing.Reply) Words.Comments.REPLY else Words.Issue.SAVE,
            cancelLabel = Words.Issue.CANCEL,
        ),
        actions = object : WriteActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onTextChange(value: String) {
                text = value
                error = null
            }
            override fun onSave() {
                when (destination.writing) {
                    Writing.Description -> {
                        val doc = Logic.document(text, state.people, state.issues.map { it.id }.toSet())
                        app.tracker.edit(listOf(issue.id), listOf(Change.Description(doc)), Words.Said.field(issue.id, Field.Description.label))
                        app.router.back()
                        app.changed(Words.Said.field(issue.id, Field.Description.label))
                    }
                    Writing.Reply -> {
                        val notified = app.tracker.comment(issue.id, text, replyTo = destination.commentId)
                        if (notified == null) {
                            error = Words.Comments.REPLY_PLACEHOLDER
                            return
                        }
                        app.router.back()
                        app.notify(if (notified.isEmpty()) Words.Said.REPLY_POSTED else Words.Said.mentioned(notified.joinToString(", ")))
                    }
                    Writing.EditComment -> {
                        if (text.isBlank()) {
                            error = Words.Comments.PLACEHOLDER
                            return
                        }
                        destination.commentId?.let { app.tracker.editComment(issue.id, it, text) }
                        app.router.back()
                        app.notify(Words.Said.COMMENT_SAVED)
                    }
                }
            }
        },
    )
}

/* Missing ------------------------------------------------------------------ */

/** What an address that names nothing draws: the page's own empty state, and the way back. */
@Composable
fun Missing(title: String, body: String, back: String, onBack: () -> Unit) {
    MissingPage(title, body, back, onBack)
}

@Composable
private fun MissingPage(title: String, body: String, back: String, onBack: () -> Unit) {
    dev.polymorph.ui.PMListPage(
        loadStatus = PMLoadStatus.Empty,
        title = Words.Load.NOT_FOUND,
        backLabel = back,
        onBack = onBack,
        emptyState = PMEmptyStateProps(
            title = title,
            description = body,
            icon = PMIconRole.Search,
            action = { PMButton(label = back, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Back, onClick = onBack) },
        ),
    ) {}
}
