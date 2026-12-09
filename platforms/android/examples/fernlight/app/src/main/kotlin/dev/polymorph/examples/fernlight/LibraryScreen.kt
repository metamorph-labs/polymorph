// The library: every picture as a grid of cards, found by words, a view, an
// album and tags, sorted and paged. A card opens its picture; a long press opens
// its menu; Select ticks pictures for the acts on many at once. Written by hand,
// because a spec's list draws rows, not a grid of pictures with a menu each.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMultiSelect
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMPagination
import dev.polymorph.ui.PMPaginationMessages
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

@Composable
fun LibraryRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    val view by app.library.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val acts = rememberActs()
    val query = view.query
    val found = Library.find(state.pictures, query)
    val page = Library.pageOf(found, view.page, state.prefs.pageSize)
    val live = state.pictures.count { !it.deleted }
    val status = loadStatus(app, "library", empty = found.isEmpty())
    val clearFilters = { app.setQuery { Query(view = it.view, sort = it.sort) } }
    val showAll = { app.setQuery { Query(sort = it.sort) } }
    val setView = { next: Set<String> -> app.library.value = app.library.value.copy(selected = next) }
    val emptyState = when {
        query.narrowed -> PMEmptyStateProps(
            title = Words.Library.NONE_TITLE,
            description = Words.Library.NONE_BODY,
            icon = PMIconRole.Search,
            action = { PMButton(label = Words.Library.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, onClick = clearFilters) },
        )
        query.view == View.Starred -> PMEmptyStateProps(
            title = Words.Library.STARRED_TITLE,
            description = Words.Library.STARRED_BODY,
            icon = PMIconRole.Favorite,
            action = { PMButton(label = Words.Library.SHOW_ALL, appearance = PMButtonAppearance.OutlineNeutral, onClick = showAll) },
        )
        query.view == View.Deleted -> PMEmptyStateProps(
            title = Words.Library.DELETED_TITLE,
            description = Words.Library.DELETED_BODY,
            icon = PMIconRole.Delete,
            action = { PMButton(label = Words.Library.SHOW_ALL, appearance = PMButtonAppearance.OutlineNeutral, onClick = showAll) },
        )
        else -> PMEmptyStateProps(
            title = Words.Library.EMPTY_TITLE,
            description = Words.Library.EMPTY_BODY,
            icon = PMIconRole.Upload,
            action = { PMButton(label = Words.Library.ADD, icon = PMIconRole.Upload, appearance = PMButtonAppearance.SolidAccent, onClick = { app.router.open(Destination.Add()) }) },
        )
    }
    PMListPage(
        loadStatus = status,
        onRetry = { app.loads.retry("library") },
        title = Words.Library.TITLE,
        description = Words.Library.description(live, state.albums.size),
        emptyState = emptyState,
        onRefresh = app::refresh,
        refreshing = refreshing,
        body = PMListPageBody.Bare,
        actions = {
            PMButton(label = Words.Library.ADD, icon = PMIconRole.Upload, appearance = PMButtonAppearance.SolidAccent, onClick = { app.router.open(Destination.Add()) })
            if (status == PMLoadStatus.Ready) {
                PMButton(
                    label = if (view.selecting) Words.Library.SELECT_DONE else Words.Library.SELECT,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    pressed = view.selecting,
                    onClick = { app.library.value = view.copy(selecting = !view.selecting, selected = emptySet()) },
                )
            }
        },
        filters = { LibraryFilters(app, state, query, found.size) },
        summary = if (view.selecting && status == PMLoadStatus.Ready) {
            { SelectionBar(app, acts, query, view.selected.toList(), page.items.map { it.id }, setView) }
        } else {
            null
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PictureGrid {
                page.items.forEach { picture ->
                    PictureCard(
                        app = app,
                        acts = acts,
                        picture = picture,
                        selecting = view.selecting,
                        selected = picture.id in view.selected,
                        onToggle = {
                            val now = app.library.value.selected
                            setView(if (picture.id in now) now - picture.id else now + picture.id)
                        },
                        onLarge = {
                            val shown = found.filter { it.current.source != Source.Missing }
                            acts.large = shown.map { it.id }
                            acts.largeAt = shown.indexOfFirst { it.id == picture.id }.coerceAtLeast(0)
                        },
                    )
                }
            }
            if (page.pageCount > 1) {
                PMPagination(
                    page = page.page.toDouble(),
                    pageCount = page.pageCount.toDouble(),
                    onPageChange = { app.library.value = app.library.value.copy(page = it.toInt()) },
                    label = Words.Library.PAGES,
                    messages = PMPaginationMessages(
                        previous = Words.Library.PREVIOUS_PAGE,
                        next = Words.Library.NEXT_PAGE,
                        page = { Words.Library.page(it.toInt()) },
                    ),
                )
            }
        }
    }
    LargePictures(app, acts)
    ActsDialogs(app, acts) { setView(emptySet()) }
}

@Composable
private fun LibraryFilters(app: Fernlight, state: StudioState, query: Query, shown: Int) {
    val tags = Library.tagsOf(state.pictures)
    PMFilterBar(
        isFiltered = query.narrowed,
        onClear = { app.setQuery { Query(view = it.view, sort = it.sort) } },
        resultCount = PMFilterResultCount(shown = shown.toDouble()),
        fold = PMFilterBarFold.Narrow,
        messages = filterWords(Words.Library.CLEAR, Words.Library.FILTERS) { count, _ -> Words.Library.count(count) },
        search = {
            PMSearchInput(
                value = query.text,
                onChange = { text -> app.setQuery { it.copy(text = text) } },
                placeholder = Words.Library.SEARCH,
                ariaLabel = Words.Library.SEARCH_LABEL,
            )
        },
    ) {
        PMSegmentedControl(
            label = Words.Library.VIEW,
            options = listOf(
                PMSegmentedControlOption(View.All.id, Words.Library.ALL),
                PMSegmentedControlOption(View.Starred.id, Words.Library.STARRED),
                PMSegmentedControlOption(View.Deleted.id, Words.Library.DELETED),
            ),
            value = query.view.id,
            onChange = { id -> app.setQuery { it.copy(view = View.entries.first { v -> v.id == id }) } },
        )
        PMSelect(
            options = listOf(option(ANY_ALBUM, Words.Library.ANY_ALBUM), option(Library.UNSORTED, Words.Library.NO_ALBUM)) + albumOptions(state),
            value = query.album ?: ANY_ALBUM,
            onChange = { id -> app.setQuery { it.copy(album = id?.takeIf { value -> value != ANY_ALBUM }) } },
            ariaLabel = Words.Library.ALBUM,
        )
        PMMultiSelect(
            options = tags.map { (tag, count) -> PMMultiSelectOption(value = tag, label = tag, description = Words.Library.count(count)) },
            value = query.tags,
            onChange = { next -> app.setQuery { it.copy(tags = next) } },
            placeholder = Words.Library.TAGS_PLACEHOLDER,
            emptyMessage = Words.Library.TAGS_EMPTY,
            ariaLabel = Words.Library.TAGS,
        )
        PMSelect(
            options = Sort.entries.map { option(it.id, Words.Library.SORTS.getValue(it)) },
            value = query.sort.id,
            onChange = { id -> app.setQuery { it.copy(sort = Sort.entries.firstOrNull { s -> s.id == id } ?: Sort.Newest) } },
            ariaLabel = Words.Library.SORT,
        )
    }
}

/** The count of pictures ticked and the acts on them all. */
@Composable
private fun SelectionBar(app: Fernlight, acts: Acts, query: Query, selected: List<String>, onPage: List<String>, setSelected: (Set<String>) -> Unit) {
    val state by app.studio.state.collectAsState()
    PMStack(gap = PMSpaceStep.S2) {
        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
            PMText(Words.Library.selected(selected.size), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            PMButton(label = Words.Library.SELECT_PAGE, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostAccent, onClick = { setSelected(onPage.toSet()) })
            if (selected.isNotEmpty()) {
                PMButton(label = Words.Library.CLEAR_SELECTION, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostNeutral, onClick = { setSelected(emptySet()) })
            }
        }
        val none = selected.isEmpty()
        PMInline(gap = PMSpaceStep.S2, wrap = true) {
            if (query.view == View.Deleted) {
                PMButton(label = Words.Library.RESTORE, icon = PMIconRole.Undo, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, disabled = none, onClick = {
                    PictureDo.restore(app, selected)
                    setSelected(emptySet())
                })
                PMButton(label = Words.Library.PURGE, icon = PMIconRole.Delete, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineDanger, disabled = none, onClick = { acts.purging = selected })
            } else {
                val allStarred = !none && selected.all { state.picture(it)?.starred == true }
                PMButton(label = if (allStarred) Words.Library.UNSTAR else Words.Library.STAR, icon = PMIconRole.Favorite, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, disabled = none, onClick = {
                    PictureDo.star(app, selected, !allStarred)
                })
                PMButton(label = Words.Library.TAG, icon = PMIconRole.Tag, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, disabled = none, onClick = { acts.tagging = selected })
                PMButton(label = Words.Library.MOVE, icon = PMIconRole.Folder, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineNeutral, disabled = none, onClick = { acts.moving = selected })
                PMButton(label = Words.Library.DELETE, icon = PMIconRole.Delete, size = PMControlSize.Sm, appearance = PMButtonAppearance.OutlineDanger, disabled = none, onClick = {
                    PictureDo.trash(app, acts, selected) { setSelected(emptySet()) }
                })
            }
        }
    }
}

/** The album filter's value for every album. */
private const val ANY_ALBUM = "any"
