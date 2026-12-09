// A page's history: its versions beside what the picked one changed. Any
// version can be compared with any earlier one, read whole, or published again.

package dev.polymorph.examples.brindle

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDiff
import dev.polymorph.ui.PMDiffDisplay
import dev.polymorph.ui.PMDiffMessages
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

private const val NOTHING = "none"

@Composable
fun HistoryRoute(app: Brindle, pageId: String) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val picked by app.versionShown.collectAsState()
    val page = state.page(pageId)
    if (page == null) {
        Missing(Words.Page.MISSING_TITLE, Words.Page.MISSING_BODY, Words.Page.BACK) { app.router.back() }
        return
    }
    val version = page.versions.firstOrNull { it.number == picked }
    var compare by rememberSaveable(pageId, picked) { mutableStateOf<String?>(null) }
    var restoring by rememberSaveable(pageId) { mutableStateOf(false) }

    PMMasterDetailPage(
        loadStatus = loadStatus(app, "history:$pageId"),
        onRetry = { app.loads.retry("history:$pageId") },
        title = Words.History.title(page.title),
        description = Words.History.description(page.versions.size),
        listLabel = Words.History.LIST,
        backLabel = Words.History.BACK,
        onBack = { app.versionShown.value = null },
        pageBackLabel = Words.History.PAGE_BACK,
        onPageBack = {
            app.versionShown.value = null
            app.router.back()
        },
        onRefresh = app::refresh,
        refreshing = refreshing,
        emptyState = PMEmptyStateProps(title = Words.History.NONE_TITLE, description = Words.History.NONE_BODY, icon = PMIconRole.Time),
        list = {
            PMList(label = Words.History.LIST) {
                page.versions.reversed().forEach { item ->
                    val (added, removed) = Logic.changesOf(page, item.number)
                    PMListItem(
                        title = Words.History.version(item.number) + if (item.number == page.latest) " · " + Words.History.CURRENT else "",
                        description = item.note,
                        meta = Words.History.by(state.nameOf(item.by), Words.ago(item.at, app.now)) +
                            if (item.number == 1) "" else " · +$added −$removed",
                        current = item.number == picked,
                        onSelect = { app.versionShown.value = item.number },
                    )
                }
            }
        },
        detail = if (version == null) {
            null
        } else {
            {
                val earlier = page.versions.filter { it.number < version.number }.reversed()
                val against = when (compare) {
                    null -> Logic.previous(page, version.number)
                    NOTHING -> null
                    else -> page.versions.firstOrNull { it.number.toString() == compare }
                }
                val before = against?.let { Logic.versionLines(it) } ?: ""
                val after = Logic.versionLines(version)
                val (added, removed) = Doc.lineChanges(before, after)
                val from = against?.let { Words.History.version(it.number) } ?: Words.History.NOTHING_BEFORE
                val to = Words.History.version(version.number)
                PMStack(gap = PMSpaceStep.S5) {
                    PMStack(gap = PMSpaceStep.S1) {
                        PMHeading(children = to, level = PMHeadingLevel.Level2)
                        PMText(tone = PMTextTone.Secondary) { Text(Words.History.by(state.nameOf(version.by), Words.full(version.at))) }
                        PMText { Text(version.note) }
                    }
                    PMInline(gap = PMSpaceStep.S2, wrap = true) {
                        PMButton(label = Words.History.READ, icon = PMIconRole.Document, appearance = PMButtonAppearance.OutlineNeutral, onClick = {
                            app.router.open(Destination.PageView(pageId, version.number))
                        })
                        if (version.number != page.latest && page.live) {
                            PMButton(label = Words.History.RESTORE, icon = PMIconRole.Undo, appearance = PMButtonAppearance.OutlineNeutral, onClick = { restoring = true })
                        }
                    }
                    if (version.number == page.latest) PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.History.IS_CURRENT) }
                    if (version.number > 1) {
                        PMFormField(label = Words.History.COMPARE) {
                            PMSelect(
                                options = earlier.map { option(it.number.toString(), Words.History.compareOption(it.number, it.note)) } + option(NOTHING, Words.History.NOTHING_BEFORE),
                                value = compare ?: against?.number?.toString() ?: NOTHING,
                                onChange = { compare = it },
                            )
                        }
                    }
                    PMInline(gap = PMSpaceStep.S2, wrap = true) {
                        PMBadge(children = Words.History.added(added), tone = PMBadgeTone.Success)
                        PMBadge(children = Words.History.removed(removed), tone = PMBadgeTone.Danger)
                    }
                    if (before == after) {
                        PMText(tone = PMTextTone.Secondary) { Text(Words.History.SAME) }
                    } else {
                        PMDiff(
                            before = before,
                            after = after,
                            display = PMDiffDisplay.Lines,
                            label = Words.History.diffLabel(from, to),
                            context = 2.0,
                            messages = PMDiffMessages(
                                from = Words.History.DIFF_FROM,
                                to = Words.History.DIFF_TO,
                                added = Words.History.DIFF_ADDED,
                                removed = Words.History.DIFF_REMOVED,
                                unchanged = { Words.History.unchanged(it.toInt()) },
                            ),
                        )
                    }
                }
            }
        },
    )

    PMConfirmDialog(
        title = Words.History.confirmTitle(version?.number ?: 0),
        description = Words.History.CONFIRM_BODY,
        confirmLabel = Words.History.CONFIRM,
        cancelLabel = Words.History.CANCEL,
        tone = PMConfirmDialogTone.Accent,
        open = restoring && version != null,
        onOpenChange = { restoring = it },
        onConfirm = {
            restoring = false
            val number = version?.number ?: return@PMConfirmDialog
            app.wiki.restoreVersion(pageId, number, Words.History.restoredNote(number))
            app.versionShown.value = app.wiki.state.value.page(pageId)?.latest
            app.changed(Words.History.restored(number))
        },
    )
}
