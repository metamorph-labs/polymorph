// The screens under More written by hand: the archive, whose rows each carry a
// menu and a confirmation; a person's profile, with its tabs; and help, with its
// questions, its table of what to type and an example to copy.

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAccordion
import dev.polymorph.ui.PMAccordionItem
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStat
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTable
import dev.polymorph.ui.PMTableBody
import dev.polymorph.ui.PMTableCell
import dev.polymorph.ui.PMTableHead
import dev.polymorph.ui.PMTableHeader
import dev.polymorph.ui.PMTableRow
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

/* Archive ------------------------------------------------------------------ */

@Composable
fun ArchiveRoute(app: Brindle) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var deleting by remember { mutableStateOf<String?>(null) }
    val archived = state.pages.filter { !it.live }.sortedByDescending { it.archivedAt }
    PMListPage(
        loadStatus = loadStatus(app, "archive", empty = archived.isEmpty()),
        onRetry = { app.loads.retry("archive") },
        title = Words.Archive.TITLE,
        description = Words.Archive.DESCRIPTION,
        backLabel = Words.Page.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        emptyState = PMEmptyStateProps(title = Words.Archive.EMPTY_TITLE, description = Words.Archive.EMPTY_BODY, icon = PMIconRole.Archive),
    ) {
        PMList(label = Words.Archive.LIST) {
            archived.forEach { page ->
                val space = state.space(page.spaceId)?.name ?: ""
                PMListItem(
                    title = page.title,
                    description = Words.Archive.line(space, page.archivedAt?.let { Words.ago(it, app.now) } ?: "", state.nameOf(page.updatedBy)),
                    onSelect = { app.openPage(page.id) },
                    trailing = {
                        PMMenu(
                            trigger = { PMButton(label = Words.Archive.actions(page.title), icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral) },
                            items = listOf(
                                PMMenuEntry.Item(
                                    PMMenuItemEntry(label = Words.Archive.RESTORE, icon = PMIconRole.Undo, onSelect = {
                                        app.wiki.unarchive(page.id, Words.Page.restored(page.title))
                                        app.changed(Words.Page.restored(page.title))
                                    }),
                                ),
                                PMMenuEntry.Item(PMMenuItemEntry(label = Words.Archive.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleting = page.id })),
                            ),
                        )
                    },
                )
            }
        }
    }
    DeletePage(app, deleting, onDone = { deleting = null })
}

/** Asks before a page is deleted for good, and offers an undo after. */
@Composable
fun DeletePage(app: Brindle, pageId: String?, onDone: () -> Unit, onDeleted: () -> Unit = {}) {
    val state by app.wiki.state.collectAsState()
    val page = state.page(pageId)
    PMConfirmDialog(
        title = Words.Page.deleteTitle(page?.title ?: ""),
        description = Words.Page.DELETE_BODY,
        confirmLabel = Words.Page.DELETE_CONFIRM,
        cancelLabel = Words.Page.DELETE_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = page != null,
        onOpenChange = { if (!it) onDone() },
        onConfirm = {
            if (page != null) {
                app.wiki.delete(page.id, Words.Page.deleted(page.title))
                onDone()
                onDeleted()
                app.forgetGone()
                app.changed(Words.Page.deleted(page.title))
            }
        },
    )
}

/* A person ----------------------------------------------------------------- */

private enum class PersonTab { Pages, Activity }

@Composable
fun PersonRoute(app: Brindle, personId: String) {
    val state by app.wiki.state.collectAsState()
    val person = state.person(personId)
    if (person == null) {
        Missing(Words.People.MISSING_TITLE, Words.People.MISSING_BODY, Words.People.MISSING_ACTION) { app.router.back() }
        return
    }
    var tab by rememberSaveable(personId) { mutableStateOf(PersonTab.Pages.name) }
    val live = state.livePages
    val wrote = live.filter { page -> page.versions.any { it.by == person.id } }.sortedByDescending { it.updatedAt }
    val events = Logic.events(live, state.threads).filter { it.by == person.id }
    val versions = live.sumOf { page -> page.versions.count { it.by == person.id } }
    val comments = state.threads.sumOf { thread -> thread.comments.count { it.by == person.id } }
    PMDetailPage(
        loadStatus = loadStatus(app, "person:$personId"),
        onRetry = { app.loads.retry("person:$personId") },
        title = person.name,
        backLabel = Words.People.BACK,
        onBack = { app.router.back() },
        media = { PMAvatar(name = person.name, size = PMControlSize.Lg) },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMText(tone = PMTextTone.Secondary) { Text("${person.role} · ${person.team}") }
                if (person.id == state.me) PMBadge(children = Words.People.YOU, tone = PMBadgeTone.Accent)
            }
        },
        actions = {
            PMInline(gap = PMSpaceStep.S2, wrap = true) {
                if (person.id == state.me) {
                    PMButton(label = Words.People.SETTINGS, icon = PMIconRole.Settings, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.open(Destination.Settings) })
                } else {
                    PMButton(
                        label = Words.People.SEARCH_THEIRS,
                        icon = PMIconRole.Search,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = {
                            app.search.value = Query(authorId = person.id)
                            app.searchPage.value = 1
                            app.router.show(Tab.Search)
                        },
                    )
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            PMText { Text(person.bio) }
            PMDescriptionList(
                items = listOf(
                    PMDescriptionListItem(Words.People.ROLE) { Text(person.role) },
                    PMDescriptionListItem(Words.People.TEAM_FACT) { Text(person.team) },
                    PMDescriptionListItem(Words.People.PLACE) { Text(person.place) },
                    PMDescriptionListItem(Words.People.JOINED) { Text(Words.day(person.joined)) },
                ),
            )
            PMGrid(columns = PMGridColumns.Columns3, gap = PMSpaceStep.S4) {
                PMStat(label = Words.People.STAT_PAGES, value = Words.count(wrote.size), numeric = true)
                PMStat(label = Words.People.STAT_EDITS, value = Words.count(versions), numeric = true)
                PMStat(label = Words.People.STAT_COMMENTS, value = Words.count(comments), numeric = true)
            }
            PMTabs(
                tabs = listOf(
                    PMTabDescriptor(value = PersonTab.Pages.name, label = Words.People.PAGES_TAB, count = wrote.size.toDouble()),
                    PMTabDescriptor(value = PersonTab.Activity.name, label = Words.People.ACTIVITY_TAB),
                ),
                value = tab,
                onChange = { tab = it },
            ) {
                PMTabsContent(value = PersonTab.Pages.name) {
                    if (wrote.isEmpty()) {
                        PMEmptyState(title = Words.People.NO_PAGES_TITLE, description = Words.People.noPages(person.firstName), icon = PMIconRole.Document, headingLevel = PMEmptyStateHeadingLevel.HeadingLevel3)
                    } else {
                        PMList(label = Words.People.pagesLabel(person.firstName)) {
                            wrote.forEach { page ->
                                val row = pageRow(app, state, page)
                                PMListItem(title = row.title, description = row.detail, onSelect = { app.openPage(page.id) })
                            }
                        }
                    }
                }
                PMTabsContent(value = PersonTab.Activity.name) {
                    if (events.isEmpty()) {
                        PMText(tone = PMTextTone.Secondary) { Text(Words.People.NO_ACTIVITY) }
                    } else {
                        PMList(label = Words.People.activityLabel(person.firstName)) {
                            events.take(20).forEach { event ->
                                val page = state.page(event.pageId) ?: return@forEach
                                PMListItem(
                                    title = page.title,
                                    description = eventLine(state, event),
                                    meta = Words.ago(event.at, app.now),
                                    onSelect = { app.openPage(page.id) },
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

/* Help --------------------------------------------------------------------- */

@Composable
fun HelpRoute(app: Brindle) {
    PMDetailPage(
        loadStatus = dev.polymorph.ui.PMLoadStatus.Ready,
        title = Words.Help.TITLE,
        backLabel = Words.Page.BACK,
        onBack = { app.router.back() },
        meta = { PMText(tone = PMTextTone.Secondary) { Text(Words.Help.DESCRIPTION) } },
    ) {
        PMStack(gap = PMSpaceStep.S8) {
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(children = Words.Help.QUESTIONS, level = PMHeadingLevel.Level2)
                PMAccordion(
                    items = Words.Help.ITEMS.map { (id, question, answer) ->
                        PMAccordionItem(value = id, label = question, content = { PMText { Text(answer) } })
                    },
                    collapsible = true,
                )
            }
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(children = Words.Help.WRITING, level = PMHeadingLevel.Level2)
                PMText { Text(Words.Help.WRITING_INTRO) }
                FormatTable()
                PMHeading(children = Words.Help.TABLE_TITLE, level = PMHeadingLevel.Level3)
                PMText { Text(Words.Help.TABLE_BODY) }
                PMCodeBlock(children = Words.Help.TABLE_EXAMPLE, label = Words.Help.TABLE_LABEL, copyable = true, copyLabel = Words.Help.COPY, copiedLabel = Words.Help.COPIED)
                PMHeading(children = Words.Help.CALLOUT_TITLE, level = PMHeadingLevel.Level3)
                PMText { Text(Words.Help.CALLOUT_BODY) }
                PMHeading(children = Words.Help.CITE_TITLE, level = PMHeadingLevel.Level3)
                PMText { Text(Words.Help.CITE_BODY) }
            }
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(children = Words.Help.DEMO, level = PMHeadingLevel.Level2)
                PMText { Text(Words.Help.DEMO_BODY) }
                PMInline {
                    PMButton(label = Words.Help.DEMO_ACTION, icon = PMIconRole.Settings, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.open(Destination.Settings) })
                }
            }
        }
    }
}
