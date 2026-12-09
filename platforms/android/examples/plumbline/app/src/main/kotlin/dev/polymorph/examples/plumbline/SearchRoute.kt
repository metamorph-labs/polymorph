// Search: the phone's stand-in for the web's command palette (`App.tsx`). Before a query it lists
// the pages and what can be started; with one it lists the open deals and the accounts whose names
// hold it. Choosing a hit closes the search and goes there.

package dev.polymorph.examples.plumbline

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

/** One place a hit goes, named as `openPlace` reads it: `deal:d-1001`, `account:a-01`, `new`. */
data class SearchHit(val id: String, val title: String, val detail: String?)

@Composable
fun SearchRoute(store: PlumblineStore, state: AppState) {
    val words = Words.Command
    val shell = Words.Shell
    var query by rememberSaveable { mutableStateOf("") }

    val groups = if (query.isBlank()) {
        listOf(
            SearchGroup(
                "pages",
                words.PAGES,
                Tab.entries.map { SearchHit(it.name.lowercase(), tabLabel(it), null) } + SearchHit("settings", shell.SETTINGS, null),
            ),
            SearchGroup("actions", words.ACTIONS, listOf(SearchHit("new", shell.NEW_DEAL, null))),
        )
    } else {
        val found = Queries.search(state, query)
        listOf(
            SearchGroup(
                "deals",
                words.DEALS,
                found.deals.map { SearchHit("deal:${it.id}", it.name, "${Words.stage(it.stage)} · ${Format.money(it.value)}") },
            ),
            SearchGroup(
                "accounts",
                words.ACCOUNTS,
                found.accounts.map { SearchHit("account:${it.id}", it.name, Words.Account.meta(it.industry, it.city)) },
            ),
        ).filter { it.hits.isNotEmpty() }
    }

    SearchScreen(
        model = SearchModel(
            loadStatus = if (groups.isEmpty()) PMLoadStatus.Empty else PMLoadStatus.Ready,
            words = words,
            query = query,
            emptyState = PMEmptyStateProps(icon = PMIconRole.Search, title = words.EMPTY, description = words.EMPTY_BODY),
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
