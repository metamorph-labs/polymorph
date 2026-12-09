// Search every page. It is written by hand because each result marks the words
// it found in its excerpt, and an empty query shows the person's recent searches
// and what people look for, which a spec's list does not describe.

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChoiceValue
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHighlight
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSearchPage
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

private const val RESULTS_PER_PAGE = 10
private const val ANY_FILTER = ""

@Composable
fun SearchRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    val query by app.search.collectAsState()
    val pageAt by app.searchPage.collectAsState()
    val account = state.account
    val typed = query.text.isNotBlank()
    val searching = typed || query.filtered
    val hits = if (searching) Logic.search(state.pages, query, app.now) else emptyList()
    val paged = Logic.paged(hits, pageAt, RESULTS_PER_PAGE)
    val load = loadStatus(app, "search")
    val status = if (load == PMLoadStatus.Ready && searching && hits.isEmpty()) PMLoadStatus.Empty else load
    val writers = state.pages.flatMap { page -> page.versions.map { it.by } }.distinct().mapNotNull { state.person(it) }.sortedBy { it.name }

    fun set(next: Query) {
        app.search.value = next
        app.searchPage.value = 1
    }
    fun open(page: Page) {
        app.wiki.searched(query.text)
        app.openPage(page.id)
    }

    PMSearchPage(
        loadStatus = status,
        onRetry = { app.loads.retry("search") },
        title = Words.Search.TITLE,
        description = Words.Search.DESCRIPTION,
        searchLabel = Words.Search.LABEL,
        onSubmit = { app.wiki.searched(query.text) },
        search = {
            PMSearchInput(
                value = query.text,
                onChange = { set(query.copy(text = it)) },
                placeholder = Words.Search.PLACEHOLDER,
                clearLabel = Words.Search.CLEAR,
                ariaLabel = Words.Search.LABEL,
            )
        },
        filters = {
            PMFilterBar(
                isFiltered = query.filtered || query.sort != SortBy.Relevance,
                onClear = { set(Query(text = query.text)) },
                resultCount = if (searching) PMFilterResultCount(shown = hits.size.toDouble()) else null,
                fold = PMFilterBarFold.Narrow,
                messages = filterWords { shown, _ -> Words.Search.found(shown, query.text.trim()) },
            ) {
                PMSelect(
                    options = listOf(option(ANY_FILTER, Words.Search.ANY_SPACE)) + state.spaces.map { option(it.id, it.name) },
                    value = query.spaceId ?: ANY_FILTER,
                    onChange = { set(query.copy(spaceId = it?.takeIf { id -> id.isNotEmpty() })) },
                    ariaLabel = Words.Search.SPACE,
                )
                PMSelect(
                    options = listOf(option(ANY_FILTER, Words.Search.ANYONE)) + writers.map { option(it.id, it.name) },
                    value = query.authorId ?: ANY_FILTER,
                    onChange = { set(query.copy(authorId = it?.takeIf { id -> id.isNotEmpty() })) },
                    ariaLabel = Words.Search.AUTHOR,
                )
                PMSelect(
                    options = Within.entries.map { option(it.name, Words.Search.within(it)) },
                    value = query.within.name,
                    onChange = { name -> set(query.copy(within = Within.entries.firstOrNull { it.name == name } ?: Within.Any)) },
                    ariaLabel = Words.Search.WITHIN,
                )
                PMSelect(
                    options = SortBy.entries.map { option(it.name, Words.Search.sort(it)) },
                    value = query.sort.name,
                    onChange = { name -> set(query.copy(sort = SortBy.entries.firstOrNull { it.name == name } ?: SortBy.Relevance)) },
                    ariaLabel = Words.Search.SORT,
                )
            }
        },
        emptyState = PMEmptyStateProps(
            title = Words.Search.NONE_TITLE,
            description = Words.Search.NONE_BODY,
            icon = PMIconRole.Search,
            action = if (query.filtered) {
                { PMButton(label = Words.Search.RESET, appearance = PMButtonAppearance.SoftAccent, onClick = { set(Query(text = query.text)) }) }
            } else {
                null
            },
        ),
    ) {
        if (!searching) {
            Start(account.recentSearches) { set(Query(text = it)) }
        } else {
            PMStack(gap = PMSpaceStep.S4) {
                val terms = Logic.terms(query.text)
                paged.items.forEach { hit ->
                    val page = hit.page
                    PMCard(href = "/pages/${page.id}", label = page.title, onNavigate = { open(page) }) {
                        PMStack(gap = PMSpaceStep.S2) {
                            PMHeading(children = page.title, level = PMHeadingLevel.Level3)
                            PMText(size = PMTextSize.Sm) { PMHighlight(text = hit.excerpt, query = PMChoiceValue.Multiple(terms)) }
                            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                                Text(Words.Search.line(state.nameOf(page.updatedBy), Words.ago(page.updatedAt, app.now), state.space(page.spaceId)?.name ?: ""))
                            }
                        }
                    }
                }
                if (paged.pageCount > 1) {
                    PMPagination(
                        page = paged.page.toDouble(),
                        pageCount = paged.pageCount.toDouble(),
                        onPageChange = { app.searchPage.value = it.toInt() },
                        label = Words.Search.PAGES,
                    )
                }
            }
        }
    }
}

/** What an empty search shows: the person's recent searches, then what people look for. */
@Composable
private fun Start(recent: List<String>, onPick: (String) -> Unit) {
    PMStack(gap = PMSpaceStep.S6) {
        PMStack(gap = PMSpaceStep.S2) {
            PMHeading(children = Words.Search.START_TITLE, level = PMHeadingLevel.Level2)
            PMText(tone = PMTextTone.Secondary) { Text(Words.Search.START_BODY) }
        }
        if (recent.isNotEmpty()) {
            PMList(label = Words.Search.RECENT) {
                recent.forEach { words -> PMListItem(title = words, onSelect = { onPick(words) }, leading = { dev.polymorph.ui.PMIcon(name = PMIconRole.Time) }) }
            }
        }
        PMStack(gap = PMSpaceStep.S3) {
            PMHeading(children = Words.Search.TRY, level = PMHeadingLevel.Level3)
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                Words.Search.TRIES.forEach { words ->
                    PMButton(label = words, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = { onPick(words) })
                }
            }
        }
    }
}
