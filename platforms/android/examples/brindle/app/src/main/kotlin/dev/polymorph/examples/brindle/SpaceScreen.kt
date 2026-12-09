// A space: its pages as a tree beside a summary of the picked page. The summary
// opens the page, moves it among its siblings or to another place, and carries
// the page's menu. It is written by hand because a tree and a summary are not a
// list a spec describes.

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTree

@Composable
fun SpaceRoute(app: Brindle, spaceId: String) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val shownId by app.pageShown.collectAsState()
    val space = state.space(spaceId)
    if (space == null) {
        Missing(Words.Space.MISSING_TITLE, Words.Space.MISSING_BODY, Words.Page.BACK) { app.router.back() }
        return
    }
    val pages = if (heldEmpty(app)) emptyList() else state.livePages.filter { it.spaceId == spaceId }
    val shown = state.page(shownId)?.takeIf { it.live && it.spaceId == spaceId }
    val branches = Logic.branches(state.pages, spaceId)
    // The tree opens its top level, and the way down to the page picked.
    var expanded by rememberSaveable(spaceId, saver = setSaver) {
        mutableStateOf(Logic.childrenOf(state.pages, spaceId, null).map { it.id }.filter { it in branches }.toSet())
    }
    val path = shown?.let { Logic.ancestors(state.pages, it.id).map { page -> page.id } } ?: emptyList()
    var moving by rememberSaveable(spaceId) { mutableStateOf<String?>(null) }
    var deleting by rememberSaveable(spaceId) { mutableStateOf<String?>(null) }

    PMMasterDetailPage(
        loadStatus = loadStatus(app, "space:$spaceId"),
        onRetry = { app.loads.retry("space:$spaceId") },
        title = space.name,
        description = space.summary,
        listLabel = Words.Space.treeLabel(space.name),
        backLabel = Words.Space.BACK,
        onBack = { app.pageShown.value = null },
        pageBackLabel = Words.Page.BACK,
        onPageBack = {
            app.pageShown.value = null
            app.router.back()
        },
        onRefresh = app::refresh,
        refreshing = refreshing,
        actions = {
            PMButton(label = Words.Space.NEW_PAGE, icon = PMIconRole.Add, appearance = PMButtonAppearance.SolidAccent, onClick = {
                app.router.open(Destination.NewPage(spaceId = spaceId, parentId = shown?.id))
            })
        },
        emptyState = PMEmptyStateProps(title = Words.Space.NONE_TITLE, description = Words.Space.NONE_BODY, icon = PMIconRole.Document),
        list = {
            if (pages.isEmpty()) {
                val empty = spaceEmpty(app, spaceId)
                PMEmptyState(title = empty.title, description = empty.description, icon = empty.icon, action = empty.action, secondaryAction = empty.secondaryAction)
                return@PMMasterDetailPage
            }
            PMTree(
                label = Words.Space.treeLabel(space.name),
                items = Options.tree(state, spaceId),
                expanded = expanded + path,
                onExpandedChange = { expanded = it },
                value = shown?.id,
                onChange = { app.pageShown.value = it },
            )
        },
        detail = if (shown == null) {
            null
        } else {
            { Summary(app, state, shown, onMove = { moving = shown.id }, onDelete = { deleting = shown.id }) }
        },
    )
    MovePage(app, moving, onDone = { moving = null })
    DeletePage(app, deleting, onDone = { deleting = null }, onDeleted = { app.pageShown.value = null })
}

private fun spaceEmpty(app: Brindle, spaceId: String) = PMEmptyStateProps(
    title = Words.Space.EMPTY_TITLE,
    description = Words.Space.EMPTY_BODY,
    icon = PMIconRole.Folder,
    action = { PMButton(label = Words.Space.EMPTY_ACTION, icon = PMIconRole.Edit, appearance = PMButtonAppearance.SoftAccent, onClick = { app.router.open(Destination.NewPage(spaceId = spaceId)) }) },
    secondaryAction = { PMButton(label = Words.Space.EMPTY_TEMPLATES, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.open(Destination.Templates) }) },
)

private val setSaver = androidx.compose.runtime.saveable.Saver<androidx.compose.runtime.MutableState<Set<String>>, List<String>>(
    save = { it.value.toList() },
    restore = { mutableStateOf(it.toSet()) },
)

@Composable
private fun Summary(app: Brindle, state: WikiState, page: Page, onMove: () -> Unit, onDelete: () -> Unit) {
    val outline = Doc.outline(page.body)
    val under = Logic.descendants(state.pages, page.id).count { id -> state.page(id)?.live == true }
    val open = state.threadsOf(page.id).count { it.open }
    PMStack(gap = PMSpaceStep.S5) {
        PMStack(gap = PMSpaceStep.S2) {
            PMHeading(children = page.title, level = PMHeadingLevel.Level2)
            Doc.opening(page.body).takeIf { it.isNotEmpty() }?.let { PMText(tone = PMTextTone.Secondary, lines = 4.0) { Text(it) } }
        }
        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
            PMButton(label = Words.Space.OPEN, icon = PMIconRole.Document, appearance = PMButtonAppearance.SolidAccent, onClick = { app.openPage(page.id) })
            PMButton(label = Words.Space.EDIT, icon = PMIconRole.Edit, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.open(Destination.Edit(page.id)) })
            PMButton(
                label = Words.Space.UP,
                icon = PMIconRole.Up,
                iconOnly = true,
                appearance = PMButtonAppearance.OutlineNeutral,
                disabled = !Logic.canShift(state.pages, page.id, -1),
                onClick = {
                    app.wiki.shift(page.id, -1, Words.Space.movedUp(page.title))
                    app.changed(Words.Space.movedUp(page.title))
                },
            )
            PMButton(
                label = Words.Space.DOWN,
                icon = PMIconRole.Down,
                iconOnly = true,
                appearance = PMButtonAppearance.OutlineNeutral,
                disabled = !Logic.canShift(state.pages, page.id, 1),
                onClick = {
                    app.wiki.shift(page.id, 1, Words.Space.movedDown(page.title))
                    app.changed(Words.Space.movedDown(page.title))
                },
            )
            PMMenu(
                trigger = { PMButton(label = Words.Space.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral) },
                items = pageMenu(app, page, onMove = onMove, onDelete = onDelete, inTree = true),
            )
        }
        PMDescriptionList(
            items = listOf(
                PMDescriptionListItem(Words.Space.UPDATED) { Text(Words.ago(page.updatedAt, app.now)) },
                PMDescriptionListItem(Words.Space.BY) { Text(state.nameOf(page.updatedBy)) },
                PMDescriptionListItem(Words.Space.WORDS) { Text(Words.Space.wordCount(Doc.wordCount(page.body), Doc.readingMinutes(page.body))) },
                PMDescriptionListItem(Words.Space.VERSIONS) { Text(Words.count(page.versions.size)) },
                PMDescriptionListItem(Words.Space.COMMENTS) { Text(Words.count(open)) },
                PMDescriptionListItem(Words.Space.UNDER) { Text(Words.count(under)) },
            ),
        )
        PMStack(gap = PMSpaceStep.S2) {
            PMHeading(children = Words.Space.OUTLINE, level = PMHeadingLevel.Level3)
            if (outline.isEmpty()) {
                PMText(tone = PMTextTone.Secondary) { Text(Words.Space.NO_OUTLINE) }
            } else {
                PMList(label = Words.Space.OUTLINE) {
                    outline.forEach { item -> PMListItem(title = item.label) }
                }
            }
        }
    }
}
