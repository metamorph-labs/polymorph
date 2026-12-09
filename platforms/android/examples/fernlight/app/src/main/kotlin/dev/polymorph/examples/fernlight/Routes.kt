// The app code of each emitted screen: it builds the screen's model from the
// studio and hands the studio's functions to its actions. The screens themselves
// (`SignInScreen.kt`, `EpisodesScreen.kt`, `NewEpisodeScreen.kt`,
// `AlbumsScreen.kt`, `SettingsScreen.kt`) are written by `pnpm emit:examples`.

package dev.polymorph.examples.fernlight

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMDataTableColumn
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelectOptionEntry

/* Sign in ------------------------------------------------------------------- */

@Composable
fun SignInRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    var account by rememberSaveable { mutableStateOf("mara") }
    val chosen = state.person(account) ?: state.people.first()
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.SignIn.TITLE,
            description = Words.SignIn.DESCRIPTION,
            accountsLabel = Words.SignIn.CHOOSE,
            accounts = state.people.map { PMChoiceCardOption(value = it.id, label = it.name, description = Words.SignIn.ABOUT[it.id] ?: it.role) },
            account = chosen.id,
            continueLabel = Words.SignIn.CONTINUE,
            footer = Words.SignIn.FOOTER,
            art = Pictures.SIGN_IN,
            artAlt = Words.SignIn.ART_ALT,
        ),
        actions = object : SignInActions {
            override fun onAccountChange(value: String) {
                account = value
            }
            override fun onContinue() = app.signIn(chosen.id)
        },
    )
}

/* Episodes ------------------------------------------------------------------ */

private fun matches(episode: Episode, words: String): Boolean {
    val wanted = words.trim().lowercase().split(Regex("\\s+")).filter { it.isNotEmpty() }
    val hay = (listOf(episode.title, episode.summary) + episode.guests).joinToString(" ").lowercase()
    return wanted.all { it in hay }
}

fun episodeRow(episode: Episode): EpisodeRow {
    val seconds = Episodes.secondsOf(episode)
    val release = when (episode.state) {
        EpisodeState.Published -> episode.publishedAt?.let(Dates::day)
        EpisodeState.Scheduled -> episode.publishAt?.let(Dates::moment)
        EpisodeState.Draft -> null
    } ?: Words.Episodes.NO_DATE
    return EpisodeRow(
        id = episode.id,
        number = episode.number.toString(),
        title = episode.title.ifBlank { Words.Episode.number(episode.number) },
        state = Words.Episodes.STATE.getValue(episode.state),
        length = if (seconds > 0) Words.clock(seconds) else Words.Episodes.NO_AUDIO,
        release = release,
        plays = if (episode.state == EpisodeState.Published) Words.number(episode.plays) else Words.Episodes.NOT_OUT,
        ready = "${Episodes.progressOf(episode)}%",
    )
}

fun stateTone(state: EpisodeState): PMBadgeTone = when (state) {
    EpisodeState.Draft -> PMBadgeTone.Neutral
    EpisodeState.Scheduled -> PMBadgeTone.Info
    EpisodeState.Published -> PMBadgeTone.Success
}

@Composable
fun EpisodesRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val filter by app.episodesFilter.collectAsState()
    val sort by app.episodesSort.collectAsState()
    var query by rememberSaveable { mutableStateOf("") }
    val all = state.episodes
    val shown = all
        .filter { filter == "all" || it.state.id == filter }
        .filter { matches(it, query) }
        .let { list ->
            when (sort) {
                "oldest" -> list.sortedBy { it.number }
                "plays" -> list.sortedByDescending { it.plays }
                "title" -> list.sortedBy { it.title.lowercase() }
                else -> list.sortedByDescending { it.number }
            }
        }
    val isFiltered = filter != "all" || query.isNotBlank()
    val rows = shown.map(::episodeRow)
    val byId = shown.associateBy { it.id }
    val clear = {
        query = ""
        app.episodesFilter.value = "all"
    }
    val status = loadStatus(app, "episodes", empty = rows.isEmpty())
    EpisodesScreen(
        model = EpisodesModel(
            loadStatus = status,
            words = EpisodesWords(),
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(
                title = if (isFiltered) Words.Episodes.EMPTY_TITLE else Words.Episodes.NONE_TITLE,
                description = if (isFiltered) Words.Episodes.EMPTY_BODY else Words.Episodes.NONE_BODY,
                icon = if (isFiltered) PMIconRole.Search else PMIconRole.Volume,
                action = if (isFiltered) {
                    { PMButton(label = Words.Episodes.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = clear) }
                } else {
                    null
                },
            ),
            isFiltered = isFiltered,
            resultCount = PMFilterResultCount(shown = rows.size.toDouble(), total = all.size.toDouble()),
            filterMessages = filterWords(Words.Episodes.CLEAR, Words.Episodes.FILTERS) { shownCount, _ -> Words.Episodes.results(shownCount) },
            query = query,
            state = filter,
            stateOptions = listOf(PMSegmentedControlOption("all", Words.Episodes.ALL)) +
                EpisodeState.entries.map { PMSegmentedControlOption(it.id, Words.Episodes.STATE.getValue(it)) },
            sort = sort,
            sortOptions = listOf(
                option("newest", Words.Episodes.SORT_NUMBER),
                option("oldest", Words.Episodes.SORT_OLDEST),
                option("plays", Words.Episodes.SORT_PLAYS),
                option("title", Words.Episodes.SORT_TITLE),
            ),
            columns = listOf(
                PMDataTableColumn(key = "title", header = Words.Episodes.COL_TITLE, value = { "${it.number}. ${it.title}" }, width = dev.polymorph.ui.PMDataTableColumnWidth.Fill),
                PMDataTableColumn(
                    key = "state",
                    header = Words.Episodes.COL_STATE,
                    value = { it.state },
                    cell = { row -> byId[row.id]?.let { PMBadge(row.state, tone = stateTone(it.state)) } ?: Text(row.state) },
                ),
                PMDataTableColumn(key = "when", header = Words.Episodes.COL_WHEN, value = { it.release }),
                PMDataTableColumn(key = "length", header = Words.Episodes.COL_LENGTH, value = { it.length }, numeric = true),
                PMDataTableColumn(key = "ready", header = Words.Episodes.COL_READY, value = { it.ready }, numeric = true, hideOrder = 2.0),
                PMDataTableColumn(key = "plays", header = Words.Episodes.COL_PLAYS, value = { it.plays }, numeric = true, hideOrder = 1.0),
            ),
            rows = rows,
        ),
        actions = object : EpisodesActions {
            override fun onRetry() = app.loads.retry("episodes")
            override fun onRefresh() = app.refresh()
            override fun onNew() = app.router.open(Destination.NewEpisode)
            override fun onClearFilters() = clear()
            override fun onQueryChange(value: String) {
                query = value
            }
            override fun onStateChange(value: String) {
                app.episodesFilter.value = value
            }
            override fun onSortChange(value: String?) {
                app.episodesSort.value = value ?: "newest"
            }
            override fun getRowId(row: EpisodeRow): String = row.id
            override fun getRowLabel(row: EpisodeRow): String = "${Words.Episode.number(row.number.toIntOrNull() ?: 0)}, ${row.title}"
            override fun onRowClick(row: EpisodeRow) = app.router.open(Destination.EpisodeView(row.id))
        },
    )
}

/* New episode ---------------------------------------------------------------- */

@Composable
fun NewEpisodeRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    var title by rememberSaveable { mutableStateOf("") }
    var number by rememberSaveable { mutableStateOf<Double?>(Episodes.nextNumber(state.episodes).toDouble()) }
    var summary by rememberSaveable { mutableStateOf("") }
    var host by rememberSaveable { mutableStateOf<String?>("jun") }
    var guests by remember { mutableStateOf(listOf<String>()) }
    var tried by rememberSaveable { mutableStateOf(false) }
    val titleError = when {
        title.isBlank() -> Words.NewEpisode.NAME_REQUIRED
        state.episodes.any { it.title.equals(title.trim(), ignoreCase = true) } -> Words.NewEpisode.NAME_TAKEN
        else -> null
    }
    val numberError = when {
        number == null || number!! < 1 -> Words.NewEpisode.NUMBER_REQUIRED
        state.episodes.any { it.number == number!!.toInt() } -> Words.NewEpisode.NUMBER_TAKEN
        else -> null
    }
    val hostError = if (host == null) Words.NewEpisode.HOST_REQUIRED else null
    NewEpisodeScreen(
        model = NewEpisodeModel(
            loadStatus = PMLoadStatus.Ready,
            words = NewEpisodeWords(),
            backLabel = Words.NewEpisode.BACK,
            title = title,
            titleError = titleError.takeIf { tried },
            number = number,
            numberError = numberError.takeIf { tried },
            summary = summary,
            hostOptions = state.people.map { PMComboboxOption(value = it.id, label = it.name, description = it.role) },
            host = host,
            hostError = hostError.takeIf { tried },
            guests = guests,
        ),
        actions = object : NewEpisodeActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onTitleChange(value: String) {
                title = value
            }
            override fun onNumberChange(value: Double?) {
                number = value
            }
            override fun onSummaryChange(value: String) {
                summary = value
            }
            override fun onHostChange(value: String?) {
                host = value
            }
            override fun onGuestsChange(value: List<String>) {
                guests = value
            }
            override fun removeGuestLabel(guest: String): String = "Remove $guest"
            override fun onSubmit() {
                tried = true
                if (titleError != null || numberError != null || hostError != null) return
                val id = app.studio.createEpisode(title, number!!.toInt(), summary, host!!, guests)
                app.router.replace(Destination.EpisodeView(id))
                app.notify(Words.NewEpisode.created(title.trim()))
            }
        },
    )
}

/* Albums -------------------------------------------------------------------- */

@Composable
fun AlbumsRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var creating by rememberSaveable { mutableStateOf(false) }
    val rows = state.albums.sortedBy { it.name.lowercase() }.map { album ->
        val cover = state.coverOf(album)
        AlbumRow(
            id = album.id,
            name = album.name,
            description = album.description,
            count = Words.Albums.count(state.picturesIn(album.id).size),
            cover = Pictures.src(cover),
            coverAlt = cover?.alt ?: "",
        )
    }
    AlbumsScreen(
        model = AlbumsModel(
            loadStatus = loadStatus(app, "albums", empty = rows.isEmpty()),
            words = AlbumsWords(),
            refreshing = refreshing,
            emptyState = PMEmptyStateProps(
                title = Words.Albums.EMPTY_TITLE,
                description = Words.Albums.EMPTY_BODY,
                icon = PMIconRole.Folder,
                action = { PMButton(label = Words.Albums.NEW, icon = PMIconRole.Add, appearance = PMButtonAppearance.OutlineNeutral, onClick = { creating = true }) },
            ),
            albums = rows,
        ),
        actions = object : AlbumsActions {
            override fun onRetry() = app.loads.retry("albums")
            override fun onRefresh() = app.refresh()
            override fun onNew() {
                creating = true
            }
            override fun onOpen(albumId: String) = app.router.open(Destination.AlbumView(albumId))
        },
    )
    AlbumForm(app, album = null, open = creating, onOpenChange = { creating = it }) { id -> app.router.open(Destination.AlbumView(id)) }
}

/* Settings ------------------------------------------------------------------ */

private val PAGE_SIZES = listOf(12, 24, 48)
private val MAX_SIZES = listOf(2, 8, 20)
private val EXPORT_SIZES = listOf(1080, 1600, 2400)

/** The demo's allowance for files added on the phone, in megabytes. */
const val STORAGE_ROOM_MB = 50.0

@Composable
fun SettingsRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    var clearOpen by rememberSaveable { mutableStateOf(false) }
    var resetOpen by rememberSaveable { mutableStateOf(false) }
    var signOutOpen by rememberSaveable { mutableStateOf(false) }
    val prefs = state.prefs
    val studio = app.studio
    val stored = Library.storedBytes(state)
    val me = state.person(state.me)
    val team = (listOfNotNull(me) + state.people.filter { it.id != state.me }).map {
        val you = if (it.id == state.me) " · ${Words.Settings.YOU}" else ""
        TeamRow(id = it.id, name = it.name, detail = "${it.role}$you. ${Words.Settings.joined(Dates.day(it.joined))}")
    }
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = SettingsWords(),
            pairing = state.look.pairing,
            pairingOptions = Pairings.options,
            mode = when (state.look.mode) {
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
                ModeChoice.System -> PMModePreference.System
            },
            modeMessages = PMModeSwitchMessages(light = Words.Settings.LIGHT, dark = Words.Settings.DARK, system = Words.Settings.SYSTEM),
            density = prefs.density.id,
            densityOptions = Density.entries.map { option(it.id, Words.Settings.DENSITIES.getValue(it)) },
            pageSize = prefs.pageSize.toString(),
            pageSizeOptions = PAGE_SIZES.map { option(it.toString(), Words.Settings.pageSize(it)) },
            maxSize = prefs.maxMegabytes.toString(),
            maxSizeOptions = MAX_SIZES.map { option(it.toString(), Words.Settings.maxSize(it)) },
            confirmDelete = prefs.confirmDelete,
            ratio = prefs.ratio.id,
            ratioOptions = Ratio.entries.map { option(it.id, Words.Settings.RATIOS.getValue(it)) },
            exportSize = prefs.exportSize.toString(),
            exportSizeOptions = EXPORT_SIZES.map { option(it.toString(), Words.Settings.exportSize(it)) },
            follow = prefs.follow,
            team = team,
            storageUsed = stored / 1_000_000.0,
            storageRoom = STORAGE_ROOM_MB,
            storageText = Words.Settings.storageValue(Words.size(stored), "${STORAGE_ROOM_MB.toInt()} MB"),
            nothingAdded = stored == 0L,
            clearOpen = clearOpen,
            resetOpen = resetOpen,
            signOutHelp = Words.Settings.signOutHelp(me?.name ?: ""),
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onPairingChange(value: String?) {
                value?.let { pairing -> studio.setLook { it.copy(pairing = pairing) } }
            }
            override fun onModeChange(value: PMModePreference) = studio.setLook {
                it.copy(
                    mode = when (value) {
                        PMModePreference.Light -> ModeChoice.Light
                        PMModePreference.Dark -> ModeChoice.Dark
                        PMModePreference.System -> ModeChoice.System
                    },
                )
            }
            override fun onDensityChange(value: String?) = studio.setPrefs { it.copy(density = Density.of(value ?: "system")) }
            override fun onPageSizeChange(value: String?) {
                value?.toIntOrNull()?.let { size -> studio.setPrefs { it.copy(pageSize = size) } }
            }
            override fun onMaxSizeChange(value: String?) {
                value?.toIntOrNull()?.let { size -> studio.setPrefs { it.copy(maxMegabytes = size) } }
            }
            override fun onConfirmDeleteChange(next: Boolean) = studio.setPrefs { it.copy(confirmDelete = next) }
            override fun onRatioChange(value: String?) = studio.setPrefs { it.copy(ratio = Ratio.of(value ?: "free")) }
            override fun onExportSizeChange(value: String?) {
                value?.toIntOrNull()?.let { size -> studio.setPrefs { it.copy(exportSize = size) } }
            }
            override fun onFollowChange(next: Boolean) = studio.setPrefs { it.copy(follow = next) }
            override fun onClearAsk() {
                clearOpen = true
            }
            override fun onClearOpenChange(open: Boolean) {
                clearOpen = open
            }
            override fun onClear() {
                clearOpen = false
                studio.clearAdded()
                app.forgetGone()
                app.notify(Words.Settings.CLEARED)
            }
            override fun onResetAsk() {
                resetOpen = true
            }
            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }
            override fun onReset() {
                resetOpen = false
                app.reset()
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

/** The value a field gives for "in no album". */
const val NO_ALBUM = "none"

/** The options a field offers for the albums: every album by name. */
fun albumOptions(state: StudioState, none: String? = null): List<PMSelectOptionEntry> =
    listOfNotNull(none?.let { option(NO_ALBUM, it) }) + state.albums.sortedBy { it.name.lowercase() }.map { option(it.id, it.name) }
