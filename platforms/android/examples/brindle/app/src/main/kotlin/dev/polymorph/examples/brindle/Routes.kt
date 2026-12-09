// The routes of the emitted screens. Each reads the store, builds the model its
// screen's spec declares, and implements the screen's actions against the store
// and the router. The screens themselves (`*Screen.kt`, written by
// `pnpm emit:examples` from `Screens/*.json`) hold none of this.

package dev.polymorph.examples.brindle

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMStatTrend
import java.time.ZoneId

/* Sign in ------------------------------------------------------------------ */

@Composable
fun SignInRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    var account by rememberSaveable { mutableStateOf(app.seed.accountIds.first()) }
    val people = app.seed.accountIds.mapNotNull { state.person(it) }
    val chosen = people.firstOrNull { it.id == account } ?: people.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.SignIn.TITLE,
            description = Words.SignIn.DESCRIPTION,
            accountsLabel = Words.SignIn.CHOOSE,
            accounts = people.mapIndexed { index, person ->
                val about = when (index) {
                    0 -> Words.SignIn.full(person.role)
                    1 -> Words.SignIn.lead(person.role)
                    else -> Words.SignIn.fresh(person.role)
                }
                PMChoiceCardOption(value = person.id, label = person.name, description = about)
            },
            account = chosen.id,
            continueLabel = Words.SignIn.CONTINUE,
            footer = Words.SignIn.FOOTER,
            art = Art.PAGES,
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

/* Home --------------------------------------------------------------------- */

private const val RECENT = 6
private const val BRIEF = 80

private fun brief(text: String) = if (text.length > BRIEF) text.take(BRIEF).trimEnd() + "…" else text

/** One line for what happened to a page: who did what. */
fun eventLine(state: WikiState, event: WikiEvent): String {
    val name = state.person(event.by)?.firstName ?: Words.Shell.SOMEONE
    return when (event.kind) {
        EventKind.Created -> Words.Home.created(name)
        EventKind.Edited -> Words.Home.edited(name, brief(event.detail))
        EventKind.Commented -> Words.Home.commented(name, brief(event.detail))
        EventKind.Resolved -> Words.Home.resolved(name)
    }
}

/** A page as a row of a list: its title, its space and when it last changed. */
fun pageRow(app: Brindle, state: WikiState, page: Page): PageRow = PageRow(
    id = page.id,
    title = page.title,
    detail = listOfNotNull(state.space(page.spaceId)?.name, Words.Home.updated(Words.ago(page.updatedAt, app.now))).joinToString(" · "),
)

private val WELCOME = listOf("hb-first-week", "hb-how", "hb-writing")

@Composable
fun HomeRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val welcomeHidden by app.welcomeHidden.collectAsState()
    val held = heldEmpty(app)
    val me = state.person(state.me) ?: return
    // Under the empty hold the person has nothing of their own and nothing changed.
    val account = if (held) state.account.copy(starred = emptyList(), following = emptyList(), drafts = emptyMap()) else state.account
    val now = app.now
    val live = state.livePages
    val liveIds = live.map { it.id }.toSet()
    val all = Logic.events(live, state.threads)
    val week = Logic.since(all, now, 7).filter { it.kind == EventKind.Created || it.kind == EventKind.Edited }
    val open = state.threads.filter { it.open && it.pageId in liveIds }
    val mine = open.count { it.pageId in account.following }
    val months = account.prefs.reviewMonths
    val due = live.count { Logic.isStale(it, now, months) }
    val recent = if (held) emptyList() else all.distinctBy { it.pageId }.take(RECENT)
    fun pagesOf(ids: List<String>) = ids.mapNotNull { state.page(it) }.filter { it.live }
    val followed = pagesOf(account.following).sortedByDescending { it.updatedAt }
    val starred = pagesOf(account.starred)
    val newcomer = account.following.isEmpty() && account.starred.isEmpty() && !welcomeHidden
    val hour = now.atZone(ZoneId.systemDefault()).hour
    val spark = Logic.perDay(all, now, 14).map { it.toDouble() }
    val spacesWithPages = state.spaces.count { space -> live.any { it.spaceId == space.id } }

    HomeScreen(
        model = HomeModel(
            loadStatus = loadStatus(app, "home"),
            title = Words.Home.greeting(me.firstName, hour),
            description = Words.Home.DESCRIPTION,
            refreshing = refreshing,
            newPageLabel = Words.Home.NEW_PAGE,
            stats = listOf(
                PMStatProps(label = Words.Home.PAGES, value = Words.count(live.size), numeric = true, description = Words.Home.pagesNote(spacesWithPages)),
                PMStatProps(
                    label = Words.Home.WEEK,
                    value = Words.count(week.size),
                    numeric = true,
                    description = Words.Home.WEEK_NOTE,
                    spark = spark,
                    trend = null,
                ),
                PMStatProps(label = Words.Home.COMMENTS, value = Words.count(open.size), numeric = true, description = Words.Home.commentsNote(mine)),
                PMStatProps(label = Words.Home.REVIEW, value = Words.count(due), numeric = true, description = Words.Home.reviewNote(months)),
            ),
            showWelcome = newcomer,
            welcomeTitle = Words.Home.WELCOME,
            welcomeBody = Words.Home.WELCOME_BODY,
            welcome = WELCOME.mapNotNull { state.page(it) }.filter { it.live }.map { pageRow(app, state, it) },
            welcomeHide = Words.Home.WELCOME_HIDE,
            changedTitle = Words.Home.CHANGED,
            changed = recent.mapNotNull { event ->
                state.page(event.pageId)?.let { PageRow(id = it.id, title = it.title, detail = eventLine(state, event), meta = Words.ago(event.at, now)) }
            },
            hasChanged = recent.isNotEmpty(),
            changedEmpty = Words.Home.CHANGED_EMPTY,
            allChangesLabel = Words.Home.ALL_CHANGES,
            hasDrafts = account.drafts.isNotEmpty(),
            draftsTitle = Words.Home.DRAFTS,
            drafts = account.drafts.entries.sortedByDescending { it.value.savedAt }.map { (key, draft) ->
                val title = draft.title.trim().ifEmpty { if (key == NEW_DRAFT) Words.Home.NEW_DRAFT else Words.Home.UNTITLED }
                PageRow(id = key, title = title, detail = Words.Home.saved(Words.ago(draft.savedAt, now)))
            },
            followingTitle = Words.Home.FOLLOWING,
            hasFollowing = followed.isNotEmpty(),
            following = followed.map { pageRow(app, state, it) },
            followingEmptyTitle = Words.Home.FOLLOWING_EMPTY_TITLE,
            followingEmptyBody = Words.Home.FOLLOWING_EMPTY_BODY,
            followingEmptyAction = Words.Home.FOLLOWING_EMPTY_ACTION,
            starredTitle = Words.Home.STARRED,
            hasStarred = starred.isNotEmpty(),
            starred = starred.map { pageRow(app, state, it) },
            starredEmptyTitle = Words.Home.STARRED_EMPTY_TITLE,
            starredEmptyBody = Words.Home.STARRED_EMPTY_BODY,
            spacesTitle = Words.Home.SPACES,
            spaces = spaceRows(state),
        ),
        actions = object : HomeActions {
            override fun onRetry() = app.loads.retry("home")
            override fun onRefresh() = app.refresh()
            override fun onNewPage() = app.router.open(Destination.NewPage(spaceId = account.prefs.homeSpace))
            override fun onHideWelcome() {
                app.welcomeHidden.value = true
            }
            override fun onAllChanges() = app.router.select(Tab.Changes)
            override fun onOpenDraft(key: String) = app.router.open(if (key == NEW_DRAFT) Destination.Edit(null) else Destination.Edit(key))
            override fun onBrowseHandbook() = app.router.show(Tab.Spaces, Destination.SpaceDetail("handbook"))
            override fun onOpenSpace(spaceId: String) = app.router.show(Tab.Spaces, Destination.SpaceDetail(spaceId))
            override fun onOpenPage(pageId: String) = app.openPage(pageId)
        },
    )
}

/* Spaces ------------------------------------------------------------------- */

private fun spaceRows(state: WikiState): List<SpaceRow> = state.spaces.map { space ->
    val count = state.pages.count { it.live && it.spaceId == space.id }
    SpaceRow(id = space.id, name = space.name, detail = space.summary, icon = iconOf(space.icon), meta = Words.Spaces.pages(count))
}

@Composable
fun SpacesRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    SpacesScreen(
        model = SpacesModel(
            loadStatus = loadStatus(app, "spaces", empty = state.spaces.isEmpty()),
            title = Words.Spaces.TITLE,
            description = Words.Spaces.DESCRIPTION,
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(title = Words.Spaces.EMPTY_TITLE, description = Words.Spaces.EMPTY_BODY, icon = PMIconRole.Folder),
            listLabel = Words.Spaces.TITLE,
            spaces = spaceRows(state),
        ),
        actions = object : SpacesActions {
            override fun onRetry() = app.loads.retry("spaces")
            override fun onRefresh() = app.refresh()
            override fun onOpenSpace(spaceId: String) = app.router.open(Destination.SpaceDetail(spaceId))
        },
    )
}

/* More --------------------------------------------------------------------- */

@Composable
fun MoreRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    var signOutOpen by remember { mutableStateOf(false) }
    val me = state.person(state.me) ?: return
    MoreScreen(
        model = MoreModel(
            loadStatus = PMLoadStatus.Ready,
            words = MoreWords(),
            signedInAs = Words.More.signedInAs(me.name),
            archiveNote = Words.More.archiveNote(state.pages.count { !it.live }),
            signOutOpen = signOutOpen,
        ),
        actions = object : MoreActions {
            override fun onProfile() = app.router.open(Destination.Profile(me.id))
            override fun onPeople() = app.router.open(Destination.People)
            override fun onTemplates() = app.router.open(Destination.Templates)
            override fun onArchive() = app.router.open(Destination.Archive)
            override fun onHelp() = app.router.open(Destination.Help)
            override fun onSettings() = app.router.open(Destination.Settings)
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

/* Recent changes ------------------------------------------------------------------ */

private const val CHANGES_PER_PAGE = 20
private const val ANY = ""

@Composable
fun ChangesRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var kind by rememberSaveable { mutableStateOf(ANY) }
    var space by rememberSaveable { mutableStateOf(ANY) }
    var person by rememberSaveable { mutableStateOf(ANY) }
    var pageAt by rememberSaveable { mutableIntStateOf(1) }
    val pages = state.pages.associateBy { it.id }
    val all = Logic.events(state.livePages, state.threads)
    val shown = all.filter { event ->
        (kind == ANY || event.kind.name == kind) &&
            (space == ANY || pages[event.pageId]?.spaceId == space) &&
            (person == ANY || event.by == person)
    }
    val paged = Logic.paged(shown, pageAt, CHANGES_PER_PAGE)
    val filtered = kind != ANY || space != ANY || person != ANY
    val writers = all.map { it.by }.distinct().mapNotNull { state.person(it) }.sortedBy { it.name }
    fun clear() {
        kind = ANY
        space = ANY
        person = ANY
        pageAt = 1
    }
    ChangesScreen(
        model = ChangesModel(
            loadStatus = loadStatus(app, "changes", empty = shown.isEmpty()),
            words = ChangesWords(),
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(
                title = Words.Changes.EMPTY_TITLE,
                description = Words.Changes.EMPTY_BODY,
                icon = PMIconRole.Filter,
                action = if (filtered) {
                    { dev.polymorph.ui.PMButton(label = Words.Changes.RESET, appearance = dev.polymorph.ui.PMButtonAppearance.SoftAccent, onClick = ::clear) }
                } else {
                    null
                },
            ),
            isFiltered = filtered,
            resultCount = PMFilterResultCount(shown = shown.size.toDouble(), total = all.size.toDouble()),
            filterMessages = filterWords(Words.Changes::shown),
            kind = kind,
            kindOptions = listOf(option(ANY, Words.Changes.ALL)) + EventKind.entries.map { option(it.name, Words.Changes.kindOption(it)) },
            space = space,
            spaceOptions = listOf(option(ANY, Words.Changes.ANY_SPACE)) + state.spaces.map { option(it.id, it.name) },
            person = person,
            personOptions = listOf(option(ANY, Words.Changes.ANYONE)) + writers.map { option(it.id, it.name) },
            changes = paged.items.mapNotNull { event ->
                val target = pages[event.pageId] ?: return@mapNotNull null
                val name = state.nameOf(event.by)
                PageRow(
                    id = event.id,
                    title = target.title,
                    detail = Words.Changes.kind(event.kind) + " · " + name + (if (event.kind == EventKind.Resolved) "" else " · " + brief(event.detail)),
                    meta = Words.ago(event.at, app.now),
                )
            },
            page = paged.page.toDouble(),
            pageCount = paged.pageCount.toDouble(),
        ),
        actions = object : ChangesActions {
            override fun onRetry() = app.loads.retry("changes")
            override fun onRefresh() = app.refresh()
            override fun onClearFilters() = clear()
            override fun onKindChange(value: String?) {
                kind = value ?: ANY
                pageAt = 1
            }
            override fun onSpaceChange(value: String?) {
                space = value ?: ANY
                pageAt = 1
            }
            override fun onPersonChange(value: String?) {
                person = value ?: ANY
                pageAt = 1
            }
            override fun onOpen(rowId: String) {
                val event = all.firstOrNull { it.id == rowId } ?: return
                // An edit opens what it changed; anything else opens the page.
                if (event.kind == EventKind.Edited && event.version != null) {
                    app.versionShown.value = event.version
                    app.router.open(Destination.PageView(event.pageId))
                    app.router.open(Destination.History(event.pageId))
                } else {
                    app.openPage(event.pageId)
                }
            }
            override fun onPageChange(page: Double) {
                pageAt = page.toInt()
            }
        },
    )
}

/* People ------------------------------------------------------------------- */

@Composable
fun PeopleRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    var query by rememberSaveable { mutableStateOf("") }
    var team by rememberSaveable { mutableStateOf(ANY) }
    val words = Logic.terms(query)
    val shown = state.people
        .filter { person -> team == ANY || person.team == team }
        .filter { person -> words.all { word -> listOf(person.name, person.role, person.team).any { it.lowercase().contains(word) } } }
        .sortedBy { it.name }
    val filtered = query.isNotBlank() || team != ANY
    fun clear() {
        query = ""
        team = ANY
    }
    PeopleScreen(
        model = PeopleModel(
            loadStatus = loadStatus(app, "people", empty = shown.isEmpty()),
            words = PeopleWords(),
            backLabel = Words.People.BACK,
            emptyState = PMEmptyStateProps(
                title = Words.People.EMPTY_TITLE,
                description = Words.People.EMPTY_BODY,
                icon = PMIconRole.Team,
                action = if (filtered) {
                    { dev.polymorph.ui.PMButton(label = Words.Search.RESET, appearance = dev.polymorph.ui.PMButtonAppearance.SoftAccent, onClick = ::clear) }
                } else {
                    null
                },
            ),
            isFiltered = filtered,
            resultCount = PMFilterResultCount(shown = shown.size.toDouble(), total = state.people.size.toDouble()),
            filterMessages = filterWords(Words.People::shown),
            query = query,
            team = team,
            teamOptions = listOf(option(ANY, Words.People.ANY_TEAM)) + state.people.map { it.team }.distinct().sorted().map { option(it, it) },
            people = shown.map { person ->
                val wrote = state.pages.count { page -> page.live && page.versions.any { it.by == person.id } }
                PersonRow(id = person.id, name = person.name, detail = Words.People.about(person.role, person.team), meta = Words.People.wrote(wrote))
            },
        ),
        actions = object : PeopleActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onRetry() = app.loads.retry("people")
            override fun onClearFilters() = clear()
            override fun onQueryChange(value: String) {
                query = value
            }
            override fun onTeamChange(value: String?) {
                team = value ?: ANY
            }
            override fun onOpen(personId: String) = app.router.open(Destination.Profile(personId))
        },
    )
}

/* Templates ---------------------------------------------------------------- */

@Composable
fun TemplatesRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    TemplatesScreen(
        model = TemplatesModel(
            loadStatus = loadStatus(app, "templates", empty = state.templates.isEmpty()),
            words = TemplatesWords(),
            backLabel = Words.Page.BACK,
            emptyState = PMEmptyStateProps(title = Words.Templates.EMPTY_TITLE, description = Words.Templates.EMPTY_BODY, icon = PMIconRole.Duplicate),
            templates = state.templates.map {
                TemplateRow(
                    id = it.id,
                    name = it.name,
                    summary = it.summary,
                    icon = iconOf(it.icon),
                    outline = Words.Templates.STARTS_WITH + ": " + it.outline.joinToString(", "),
                    useLabel = Words.Templates.use(it.name),
                )
            },
        ),
        actions = object : TemplatesActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onRetry() = app.loads.retry("templates")
            override fun onUse(templateId: String) = app.router.open(Destination.NewPage(spaceId = state.prefs.homeSpace, templateId = templateId))
            override fun onBlank() = app.router.open(Destination.NewPage(spaceId = state.prefs.homeSpace))
        },
    )
}

/* Settings ----------------------------------------------------------------- */

@Composable
fun SettingsRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    var resetOpen by remember { mutableStateOf(false) }
    var signOutOpen by remember { mutableStateOf(false) }
    val me = state.person(state.me) ?: return
    val prefs = state.prefs
    val account = state.account
    val wiki = app.wiki
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = SettingsWords(),
            backLabel = Words.Settings.BACK,
            pairing = state.look.pairing,
            pairingOptions = Pairings.options,
            mode = when (state.look.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(light = Words.Settings.LIGHT, dark = Words.Settings.DARK, system = Words.Settings.SYSTEM),
            density = prefs.density?.name ?: ANY,
            densityOptions = listOf(option(ANY, Words.Settings.density(null))) + Density.entries.map { option(it.name, Words.Settings.density(it)) },
            startPage = prefs.startPage.name,
            startPageOptions = StartPage.entries.map { option(it.name, Words.Settings.start(it)) },
            homeSpace = prefs.homeSpace,
            spaceOptions = Options.spaces(state),
            textSize = prefs.textSize.name,
            textSizeOptions = TextSize.entries.map { option(it.name, Words.Settings.size(it)) },
            showContents = prefs.showContents,
            reviewMonths = prefs.reviewMonths.toString(),
            reviewOptions = Prefs.REVIEW_MONTHS.map { option(it.toString(), Words.Settings.months(it)) },
            showResolved = prefs.showResolved,
            followOnEdit = prefs.followOnEdit,
            followOnComment = prefs.followOnComment,
            kept = Words.Settings.kept(state.pages.size, state.pages.sumOf { it.versions.size }, state.threads.size, account.drafts.size),
            searchesHelp = Words.Settings.searchesHelp(account.recentSearches.size),
            noSearches = account.recentSearches.isEmpty(),
            resetOpen = resetOpen,
            signOutHelp = Words.Settings.signOutHelp(me.name),
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onPairingChange(value: String?) {
                value?.let { pairing -> wiki.setLook { it.copy(pairing = pairing) } }
            }
            override fun onModeChange(value: PMModePreference) {
                val mode = when (value) {
                    PMModePreference.System -> ModeChoice.System
                    PMModePreference.Light -> ModeChoice.Light
                    PMModePreference.Dark -> ModeChoice.Dark
                }
                wiki.setLook { it.copy(mode = mode) }
            }
            override fun onDensityChange(value: String?) = wiki.setPrefs { it.copy(density = Density.entries.firstOrNull { density -> density.name == value }) }
            override fun onStartPageChange(value: String?) {
                StartPage.entries.firstOrNull { it.name == value }?.let { page -> wiki.setPrefs { it.copy(startPage = page) } }
            }
            override fun onHomeSpaceChange(value: String?) {
                value?.let { space -> wiki.setPrefs { it.copy(homeSpace = space) } }
            }
            override fun onTextSizeChange(value: String?) {
                TextSize.entries.firstOrNull { it.name == value }?.let { size -> wiki.setPrefs { it.copy(textSize = size) } }
            }
            override fun onShowContentsChange(next: Boolean) = wiki.setPrefs { it.copy(showContents = next) }
            override fun onReviewChange(value: String?) {
                value?.toIntOrNull()?.let { months -> wiki.setPrefs { it.copy(reviewMonths = months) } }
            }
            override fun onShowResolvedChange(next: Boolean) = wiki.setPrefs { it.copy(showResolved = next) }
            override fun onFollowOnEditChange(next: Boolean) = wiki.setPrefs { it.copy(followOnEdit = next) }
            override fun onFollowOnCommentChange(next: Boolean) = wiki.setPrefs { it.copy(followOnComment = next) }
            override fun onClearSearches() {
                wiki.clearSearches()
                app.notify(Words.Settings.SEARCHES_CLEARED)
            }
            override fun onResetAsk() {
                resetOpen = true
            }
            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }
            override fun onReset() {
                resetOpen = false
                wiki.reset()
                app.welcomeHidden.value = false
                app.forgetGone()
                app.notify(Words.Settings.RESET_DONE)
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

/* New page ------------------------------------------------------------------ */

private const val BLANK = "blank"

@Composable
fun NewPageRoute(app: Brindle, destination: Destination.NewPage) {
    val state by app.wiki.state.collectAsState()
    var template by rememberSaveable { mutableStateOf(destination.templateId ?: BLANK) }
    var space by rememberSaveable { mutableStateOf(destination.spaceId?.takeIf { state.space(it) != null } ?: state.prefs.homeSpace) }
    var parent by rememberSaveable { mutableStateOf(destination.parentId) }
    var title by rememberSaveable { mutableStateOf(destination.templateId?.let { id -> state.templates.firstOrNull { it.id == id }?.title } ?: "") }
    var titleError by remember { mutableStateOf<String?>(null) }
    val chosen = state.templates.firstOrNull { it.id == template }
    NewPageScreen(
        model = NewPageModel(
            loadStatus = PMLoadStatus.Ready,
            words = NewPageWords(),
            backLabel = Words.New.BACK,
            templates = listOf(PMChoiceCardOption(value = BLANK, label = Words.New.BLANK, description = Words.New.BLANK_DESCRIPTION, icon = PMIconRole.Document)) +
                state.templates.map { PMChoiceCardOption(value = it.id, label = it.name, description = it.summary, icon = iconOf(it.icon)) },
            template = template,
            space = space,
            spaceOptions = Options.spaces(state),
            parents = Options.tree(state, space),
            parent = parent,
            parentLabel = state.page(parent)?.title ?: Words.New.TOP,
            title = title,
            titleError = titleError,
        ),
        actions = object : NewPageActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onTemplateChange(value: String) {
                // A title still at the last template's start follows the new one.
                val before = chosen?.title ?: ""
                if (title.isBlank() || title == before) title = state.templates.firstOrNull { it.id == value }?.title ?: ""
                template = value
            }
            override fun onSpaceChange(value: String?) {
                if (value != null && value != space) {
                    space = value
                    parent = null
                }
            }
            override fun onParentChange(value: String?) {
                parent = value
            }
            override fun onTitleChange(value: String) {
                title = value
                if (value.isNotBlank()) titleError = null
            }
            override fun onSubmit() {
                if (title.isBlank() || title.trim() == chosen?.title?.trim()) {
                    titleError = Words.New.TITLE_MISSING
                    return
                }
                val text = chosen?.let { Markup.text(it.body, emptyList()) } ?: ""
                app.wiki.saveDraft(NEW_DRAFT, Draft(title = title.trim(), text = text, sources = emptyList(), savedAt = app.now, spaceId = space, parentId = parent))
                app.router.replace(Destination.Edit(null))
            }
        },
    )
}
