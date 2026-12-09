// A page, read. It is written by hand: its body is drawn part by part (prose,
// tables, callouts, headings that a contents list can bring into view), and it
// carries the page's comments in a drawer, its share sheet, its menu and the
// dialogs that menu opens.

package dev.polymorph.examples.brindle

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.relocation.BringIntoViewRequester
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.platform.UriHandler
import kotlinx.coroutines.launch
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMBreadcrumbItem
import dev.polymorph.ui.PMBreadcrumbs
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonCount
import dev.polymorph.ui.PMCitation
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMEmptyStateHeadingLevel
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMPopover
import dev.polymorph.ui.PMRichTextContent
import dev.polymorph.ui.PMRichTextContentHeadingLevel
import dev.polymorph.ui.PMRichTextContentSize
import dev.polymorph.ui.PMRichTextEntity
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSourceList
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTable
import dev.polymorph.ui.PMTableBody
import dev.polymorph.ui.PMTableCell
import dev.polymorph.ui.PMTableHead
import dev.polymorph.ui.PMTableHeader
import dev.polymorph.ui.PMTableOfContents
import dev.polymorph.ui.PMTableOfContentsItem
import dev.polymorph.ui.PMTableOfContentsItemLevel
import dev.polymorph.ui.PMTableRow
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTreeSelect

/* The page ------------------------------------------------------------------ */

@Composable
fun PageRoute(app: Brindle, pageId: String, version: Int?) {
    val state by app.wiki.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val page = state.page(pageId)
    if (page == null) {
        Missing(Words.Page.MISSING_TITLE, Words.Page.MISSING_BODY, Words.Page.MISSING_ACTION) {
            app.router.back()
            app.router.select(Tab.Home)
        }
        return
    }
    val prefs = state.prefs
    val account = state.account
    val shown = version?.let { number -> page.versions.firstOrNull { it.number == number } }?.takeIf { it.number != page.latest }
    val title = shown?.title ?: page.title
    val body = shown?.body ?: page.body
    val threads = state.threadsOf(pageId)
    val open = threads.filter { it.open }
    val anchors = Doc.annotations(page.body)
    val starred = pageId in account.starred
    val following = pageId in account.following
    val draft = account.drafts[pageId]
    val space = state.space(page.spaceId)
    val ancestors = Logic.ancestors(state.pages, pageId)
    val children = Logic.childrenOf(state.pages, page.spaceId, pageId).filter { it.live }

    var commentsOpen by rememberSaveable(pageId) { mutableStateOf(false) }
    var activeThread by rememberSaveable(pageId) { mutableStateOf<String?>(null) }
    var moving by rememberSaveable(pageId) { mutableStateOf(false) }
    var deleting by rememberSaveable(pageId) { mutableStateOf(false) }
    var staleHidden by rememberSaveable(pageId) { mutableStateOf(false) }
    val stale = page.live && shown == null && !staleHidden && Logic.isStale(page, app.now, prefs.reviewMonths)

    fun openThread(id: String) {
        activeThread = id
        commentsOpen = true
    }

    PMDetailPage(
        loadStatus = loadStatus(app, "page:$pageId", fails = page.flaky, failed = Words.Page.FAILED_BODY),
        onRetry = { app.loads.retry("page:$pageId") },
        title = title,
        backLabel = Words.Page.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        meta = {
            PMStack(gap = PMSpaceStep.S2) {
                PMBreadcrumbs(
                    label = Words.Page.BREADCRUMBS,
                    items = listOfNotNull(space?.let { PMBreadcrumbItem(label = it.name, onSelect = { app.router.open(Destination.SpaceDetail(it.id)) }) }) +
                        ancestors.map { PMBreadcrumbItem(label = it.title, onSelect = { app.openPage(it.id) }) },
                )
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                    if (!page.live) PMBadge(children = Words.Page.ARCHIVED, tone = PMBadgeTone.Warning)
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) {
                        val at = shown?.at ?: page.updatedAt
                        val by = shown?.by ?: page.updatedBy
                        Text(Words.Page.updated(state.nameOf(by), Words.ago(at, app.now)) + " · " + Words.Page.readingTime(Doc.readingMinutes(body)))
                    }
                }
            }
        },
        actions = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                if (page.live) {
                    PMButton(
                        label = if (draft != null) Words.Page.CONTINUE_DRAFT else Words.Page.EDIT,
                        icon = PMIconRole.Edit,
                        appearance = PMButtonAppearance.SolidAccent,
                        onClick = { app.router.open(Destination.Edit(pageId)) },
                    )
                }
                PMButton(
                    label = Words.Page.comments(open.size),
                    icon = PMIconRole.Comment,
                    iconOnly = true,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    count = if (open.isEmpty()) null else PMButtonCount(value = open.size.toDouble(), label = Words.Page.comments(open.size)),
                    onClick = {
                        activeThread = null
                        commentsOpen = true
                    },
                )
                PMButton(
                    label = Words.Page.STAR,
                    icon = PMIconRole.Favorite,
                    iconOnly = true,
                    pressed = starred,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    onClick = {
                        app.wiki.star(pageId)
                        app.notify(if (starred) Words.Page.TOAST_UNSTARRED else Words.Page.TOAST_STARRED)
                    },
                )
                PMButton(
                    label = Words.Page.FOLLOW,
                    icon = PMIconRole.Notification,
                    iconOnly = true,
                    pressed = following,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    onClick = {
                        app.wiki.follow(pageId)
                        app.notify(if (following) Words.Page.TOAST_UNFOLLOWED else Words.Page.TOAST_FOLLOWED)
                    },
                )
                Share(pageId)
                PMMenu(
                    trigger = { PMButton(label = Words.Page.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral) },
                    items = pageMenu(
                        app,
                        page,
                        onMove = { moving = true },
                        onDelete = { deleting = true },
                    ),
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            if (!page.live) {
                PMBanner(
                    text = Words.Page.bannerArchived(Words.day(page.archivedAt ?: app.now)),
                    tone = PMBannerTone.Warning,
                    action = {
                        PMButton(label = Words.Page.BANNER_RESTORE, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = {
                            app.wiki.unarchive(pageId, Words.Page.restored(page.title))
                            app.changed(Words.Page.restored(page.title))
                        })
                    },
                )
            }
            if (shown != null) {
                PMBanner(
                    text = Words.Page.bannerOld(shown.number, page.latest, Words.day(shown.at)),
                    tone = PMBannerTone.Info,
                    action = {
                        PMButton(label = Words.Page.BANNER_CURRENT, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = {
                            app.router.replace(Destination.PageView(pageId))
                        })
                    },
                )
            }
            if (stale) {
                PMBanner(
                    text = Words.Page.bannerStale(Words.day(page.reviewedAt)),
                    tone = PMBannerTone.Warning,
                    onDismiss = { staleHidden = true },
                    dismissLabel = Words.Page.BANNER_DISMISS,
                    action = {
                        PMButton(label = Words.Page.BANNER_CONFIRM, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = {
                            app.wiki.reviewed(pageId)
                            app.notify(Words.Page.BANNER_CONFIRMED)
                        })
                    },
                )
            }
            if (Doc.isEmpty(body)) {
                PMEmptyState(
                    title = Words.Page.EMPTY_TITLE,
                    description = Words.Page.EMPTY_BODY,
                    icon = PMIconRole.Document,
                    headingLevel = PMEmptyStateHeadingLevel.HeadingLevel2,
                    action = if (page.live) {
                        { PMButton(label = Words.Page.EMPTY_ACTION, icon = PMIconRole.Edit, appearance = PMButtonAppearance.SoftAccent, onClick = { app.router.open(Destination.Edit(pageId)) }) }
                    } else {
                        null
                    },
                )
            } else {
                PageBody(
                    app = app,
                    state = state,
                    pageId = pageId,
                    body = body,
                    sources = page.sources,
                    contents = prefs.showContents,
                    size = if (prefs.textSize == TextSize.Smaller) PMRichTextContentSize.Sm else null,
                    annotations = if (shown == null) open.map { it.id }.filter { it in anchors } else emptyList(),
                    activeAnnotation = activeThread.takeIf { commentsOpen },
                    onAnnotationSelect = ::openThread,
                )
            }
            if (children.isNotEmpty()) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMHeading(children = Words.Page.CHILDREN, level = PMHeadingLevel.Level2)
                    PMList(label = Words.Page.CHILDREN) {
                        children.forEach { child ->
                            PMListItem(title = child.title, description = Doc.opening(child.body).ifEmpty { null }, onSelect = { app.openPage(child.id) })
                        }
                    }
                }
            }
            if (page.sources.isNotEmpty() && shown == null) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMHeading(children = Words.Page.SOURCES, level = PMHeadingLevel.Level2)
                    PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(Words.Page.SOURCES_NOTE) }
                    PMSourceList(sources = page.sources.map { it.citation() }, label = Words.Page.SOURCES)
                }
            }
        }
    }

    CommentsDrawer(
        app = app,
        page = page,
        open = commentsOpen,
        onOpenChange = { commentsOpen = it },
        active = activeThread,
        onActive = { activeThread = it },
    )
    MovePage(app, pageId.takeIf { moving }, onDone = { moving = false })
    DeletePage(app, pageId.takeIf { deleting }, onDone = { deleting = false })
}

/** What the page's menu holds, for the page itself and for a page picked in its space's tree. */
fun pageMenu(app: Brindle, page: Page, onMove: () -> Unit, onDelete: () -> Unit, inTree: Boolean = false): List<PMMenuEntry> = buildList {
    val wiki = app.wiki
    add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Page.HISTORY, icon = PMIconRole.Time, onSelect = { app.router.open(Destination.History(page.id)) })))
    if (page.live) {
        add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Page.MOVE, icon = PMIconRole.Forward, onSelect = onMove)))
        add(
            PMMenuEntry.Item(
                PMMenuItemEntry(label = Words.Page.ADD_CHILD, icon = PMIconRole.Add, onSelect = {
                    app.router.open(Destination.NewPage(spaceId = page.spaceId, parentId = page.id))
                }),
            ),
        )
        if (!inTree) {
            add(
                PMMenuEntry.Item(
                    PMMenuItemEntry(label = Words.Page.SHOW_IN_TREE, icon = PMIconRole.Folder, onSelect = {
                        app.pageShown.value = page.id
                        app.router.open(Destination.SpaceDetail(page.spaceId))
                    }),
                ),
            )
        }
        add(
            PMMenuEntry.Item(
                PMMenuItemEntry(label = Words.Page.ARCHIVE, icon = PMIconRole.Archive, onSelect = {
                    val under = Logic.descendants(wiki.state.value.pages, page.id).size
                    val label = if (under == 0) Words.Page.archived(page.title) else Words.Page.archivedWith(page.title, under)
                    wiki.archive(page.id, label)
                    app.changed(label)
                }),
            ),
        )
    } else {
        add(
            PMMenuEntry.Item(
                PMMenuItemEntry(label = Words.Page.RESTORE, icon = PMIconRole.Undo, onSelect = {
                    wiki.unarchive(page.id, Words.Page.restored(page.title))
                    app.changed(Words.Page.restored(page.title))
                }),
            ),
        )
    }
    add(PMMenuEntry.Separator)
    add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Page.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = onDelete)))
}

/** The share sheet: the page's address and the way to copy it. */
@Composable
private fun Share(pageId: String) {
    PMPopover(
        trigger = { PMButton(label = Words.Page.SHARE, icon = PMIconRole.Share, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral) },
        label = Words.Page.SHARE_LABEL,
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            PMText(size = PMTextSize.Sm) { Text(Words.Page.SHARE_TITLE) }
            PMFormField(label = Words.Page.SHARE_FIELD) { PMInput(value = Words.Page.link(pageId), readOnly = true) }
            PMInline { PMCopyButton(value = Words.Page.link(pageId), label = Words.Page.SHARE_COPY, copiedLabel = Words.Page.COPIED) }
        }
    }
}

/* The body ------------------------------------------------------------------ */

/**
 * A page's body, part by part. A heading carries the way to copy its address and sits in a box
 * the contents list brings into view: the list opens `#id`, which the handler here takes.
 */
@Composable
fun PageBody(
    app: Brindle,
    state: WikiState,
    pageId: String,
    body: kotlinx.serialization.json.JsonObject,
    sources: List<Source>,
    contents: Boolean,
    size: PMRichTextContentSize? = null,
    annotations: List<String> = emptyList(),
    activeAnnotation: String? = null,
    onAnnotationSelect: ((String) -> Unit)? = null,
) {
    val parts = remember(body) { Doc.parts(body) }
    val outline = remember(body) { Doc.outline(body) }
    val requesters = remember(body) { parts.filterIsInstance<Part.Heading>().associate { it.id to BringIntoViewRequester() } }
    val scope = rememberCoroutineScope()
    val outer = LocalUriHandler.current
    val handler = remember(requesters, outer) {
        object : UriHandler {
            override fun openUri(uri: String) {
                when {
                    uri.startsWith("#") -> {
                        val requester = requesters[uri.removePrefix("#")] ?: throw IllegalArgumentException(uri)
                        scope.launch { requester.bringIntoView() }
                    }
                    uri.startsWith("/") -> app.follow(uri)
                    else -> outer.openUri(uri)
                }
            }
        }
    }
    val entity: @Composable (PMRichTextEntity) -> Unit = { found -> Entity(app, state, sources, found) }
    CompositionLocalProvider(LocalUriHandler provides handler) {
        PMStack(gap = PMSpaceStep.S5) {
            if (contents && outline.size >= 3) {
                PMCollapsible(label = Words.Page.CONTENTS) {
                    PMTableOfContents(
                        label = Words.Page.CONTENTS,
                        items = outline.map {
                            PMTableOfContentsItem(id = it.id, label = it.label, level = if (it.level >= 2) PMTableOfContentsItemLevel.Level2 else PMTableOfContentsItemLevel.Level1)
                        },
                    )
                }
            }
            parts.forEach { part ->
                when (part) {
                    is Part.Heading -> Box(Modifier.bringIntoViewRequester(requesters.getValue(part.id))) {
                        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, justify = PMInlineJustify.Between) {
                            PMHeading(
                                children = part.text,
                                id = part.id,
                                level = when (part.level) {
                                    1 -> PMHeadingLevel.Level2
                                    2 -> PMHeadingLevel.Level3
                                    else -> PMHeadingLevel.Level4
                                },
                            )
                            PMCopyButton(value = Words.Page.headingLink(pageId, part.id), label = Words.Page.copyLink(part.text), copiedLabel = Words.Page.COPIED, size = PMCopyButtonSize.Sm)
                        }
                    }
                    is Part.Prose -> PMRichTextContent(
                        value = part.doc.member(),
                        size = size,
                        headingLevel = PMRichTextContentHeadingLevel.HeadingLevel2,
                        entity = entity,
                        onNavigate = app::follow,
                        annotations = annotations,
                        activeAnnotation = activeAnnotation,
                        onAnnotationSelect = onAnnotationSelect,
                    )
                    is Part.Table -> PMTable(caption = Words.Page.tableCaption(part.head.joinToString(", ")), label = Words.Page.tableCaption(part.head.joinToString(", "))) {
                        PMTableHead {
                            PMTableRow { part.head.forEachIndexed { index, cell -> PMTableHeader(numeric = part.numeric.getOrNull(index)) { Text(cell) } } }
                        }
                        PMTableBody {
                            part.rows.forEach { row ->
                                PMTableRow { row.forEachIndexed { index, cell -> PMTableCell(numeric = part.numeric.getOrNull(index)) { Text(cell) } } }
                            }
                        }
                    }
                    is Part.Callout -> PMAlert(
                        tone = when (part.tone) {
                            CalloutTone.Info -> PMAlertTone.Info
                            CalloutTone.Success -> PMAlertTone.Success
                            CalloutTone.Warning -> PMAlertTone.Warning
                            CalloutTone.Danger -> PMAlertTone.Danger
                        },
                        title = part.title,
                    ) {
                        PMRichTextContent(value = part.doc.member(), size = PMRichTextContentSize.Sm, entity = entity, onNavigate = app::follow)
                    }
                }
            }
        }
    }
}

/** A mention opens the person; a citation is its numbered mark with its source. */
@Composable
private fun Entity(app: Brindle, state: WikiState, sources: List<Source>, entity: PMRichTextEntity) {
    when (entity.kind) {
        "cite" -> {
            val index = sources.indexOfFirst { it.id == entity.id }
            if (index >= 0) {
                PMCitation(index = (index + 1).toDouble(), source = sources[index].citation(), onNavigate = app::follow)
            } else {
                PMText { Text(entity.label) }
            }
        }
        "person" -> if (state.person(entity.id) != null) {
            PMLink(children = entity.label, href = "/people/${entity.id}", onNavigate = app::follow)
        } else {
            PMText { Text(entity.label) }
        }
        else -> PMText { Text(entity.label) }
    }
}

/* Moving a page --------------------------------------------------------------- */

/** The dialog that moves a page to another place: a space, then the page it sits under. */
@Composable
fun MovePage(app: Brindle, pageId: String?, onDone: () -> Unit) {
    val state by app.wiki.state.collectAsState()
    val page = state.page(pageId)
    var space by rememberSaveable(pageId) { mutableStateOf(page?.spaceId ?: "") }
    var parent by rememberSaveable(pageId) { mutableStateOf(page?.parentId) }
    val same = page != null && space == page.spaceId && parent == page.parentId
    PMDialog(
        title = Words.Move.title(page?.title ?: ""),
        description = Words.Move.DESCRIPTION,
        open = page != null,
        onOpenChange = { if (!it) onDone() },
        closeLabel = Words.Move.CANCEL,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End, wrap = true) {
                PMButton(label = Words.Move.CANCEL, appearance = PMButtonAppearance.OutlineNeutral, onClick = onDone)
                PMButton(label = Words.Move.CONFIRM, appearance = PMButtonAppearance.SolidAccent, disabled = same, onClick = {
                    if (page == null) return@PMButton
                    val where = state.page(parent)?.title?.let { "“$it”" } ?: (state.space(space)?.name ?: "")
                    val label = Words.Move.done(page.title, where)
                    app.wiki.move(page.id, space, parent, label)
                    onDone()
                    app.changed(label)
                })
            }
        },
    ) {
        if (page != null) {
            PMStack(gap = PMSpaceStep.S4) {
                PMFormField(label = Words.Move.SPACE) {
                    PMSelect(options = Options.spaces(state), value = space, onChange = { next ->
                        if (next != null && next != space) {
                            space = next
                            parent = null
                        }
                    })
                }
                PMFormField(label = Words.Move.PARENT, description = if (same) Words.Move.SAME else Words.Move.PARENT_HELP) {
                    PMTreeSelect(
                        label = Words.Move.PARENT,
                        items = Options.tree(state, space, without = page.id),
                        value = parent,
                        valueLabel = state.page(parent)?.title ?: Words.Move.TOP,
                        emptyOption = Words.Move.TOP,
                        onChange = { parent = it },
                    )
                }
            }
        }
    }
}
