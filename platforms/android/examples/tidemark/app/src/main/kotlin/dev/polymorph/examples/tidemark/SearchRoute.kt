// Search: the phone's stand-in for the web's command palette (`parts/CommandPalette.tsx`). Before
// a query it lists the pages and what can be started; with one it lists the reports, segments and
// accounts whose names hold it. Choosing a hit closes the search and goes there.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus

/** A kind of hit and the hits of it. */
data class SearchGroup(val key: String, val title: String, val hits: List<SearchHit>)

/** One place a hit goes, named as `openPlace` reads it: `report:r-funnel`, `new:trend`, `segments`. */
data class SearchHit(val id: String, val title: String, val detail: String?)

private const val REPORTS = 6
private const val SEGMENTS = 4
private const val ACCOUNTS = 6

@Composable
fun SearchRoute(store: TidemarkStore, session: Session) {
    val words = Words.Shell.Command
    val nav = Words.Shell.Nav
    val state = session.state
    val data = session.data
    var query by rememberSaveable { mutableStateOf("") }
    val text = query.trim().lowercase()

    val groups = if (text.isEmpty()) {
        listOf(
            SearchGroup(
                "pages",
                words.PAGES,
                listOf(
                    SearchHit("overview", nav.HOME, null),
                    SearchHit("reports", nav.REPORTS, null),
                    SearchHit("accounts", nav.ACCOUNTS, null),
                    SearchHit("segments", nav.SEGMENTS, null),
                    SearchHit("annotations", nav.ANNOTATIONS, null),
                    SearchHit("settings", nav.SETTINGS, null),
                ),
            ),
            SearchGroup(
                "create",
                words.CREATE,
                ReportKind.entries.map { SearchHit("new:${it.value}", Words.Shell.newReportOf(Words.kindLabel(it)), Words.kindHelp(it)) } +
                    SearchHit("segment:new", words.NEW_SEGMENT, null),
            ),
        )
    } else {
        val matches = { name: String -> name.lowercase().contains(text) }
        listOf(
            SearchGroup(
                "reports",
                words.REPORTS,
                state.reports.filter { matches(it.name) }.take(REPORTS).map { SearchHit("report:${it.id}", it.name, Words.kindLabel(it.def.kind)) },
            ),
            SearchGroup(
                "segments",
                words.SEGMENTS,
                state.segments.filter { matches(it.name) }.take(SEGMENTS).map { SearchHit("segment:${it.id}", it.name, it.description.ifEmpty { null }) },
            ),
            SearchGroup(
                "accounts",
                words.ACCOUNTS,
                data.accounts.filter { matches(it.name) || it.id == text }.take(ACCOUNTS).map {
                    SearchHit("account:${it.id}", it.name, Catalog.PLANS.getOrNull(it.plan)?.label)
                },
            ),
        ).filter { it.hits.isNotEmpty() }
    }

    SearchScreen(
        model = SearchModel(
            loadStatus = if (groups.isEmpty()) PMLoadStatus.Empty else PMLoadStatus.Ready,
            words = words,
            phone = AppWords,
            query = query,
            emptyState = PMEmptyStateProps(icon = PMIconRole.Search, title = AppWords.SEARCH_NONE, description = words.EMPTY),
            groups = groups,
        ),
        actions = object : SearchActions {
            override fun onBack() {
                store.router.back()
            }

            override fun onRetry() = Unit

            override fun onQueryChange(value: String) {
                query = value
            }

            override fun onOpen(hitId: String) {
                store.router.close { it == Destination.Search }
                openPlace(store, hitId)
            }
        },
    )
}
