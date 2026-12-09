// What a person does to pictures, shared by the library, an album and a
// picture's page: a card in the grid with its long-press menu, the same acts in
// a menu, and the dialogs they open (move to an album, tags, delete, delete for
// good). Every act says what it did in the notice, with Undo where it can be
// put back.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMContextMenu
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLightbox
import dev.polymorph.ui.PMLightboxImage
import dev.polymorph.ui.PMLightboxMessages
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTagInput

/** Which dialog is open, and for which pictures. */
@Stable
class Acts {
    var moving by mutableStateOf<List<String>?>(null)
    var tagging by mutableStateOf<List<String>?>(null)
    var trashing by mutableStateOf<List<String>?>(null)
    var purging by mutableStateOf<List<String>?>(null)

    /** The pictures the Lightbox steps through, and which one it shows, while it is open. */
    var large by mutableStateOf<List<String>?>(null)
    var largeAt by mutableStateOf(0)
}

@Composable
fun rememberActs(): Acts = remember { Acts() }

object PictureDo {
    fun star(app: Fernlight, ids: List<String>, starred: Boolean) {
        app.studio.star(ids, starred)
        app.changed(if (starred) Words.Library.starred(ids.size) else Words.Library.unstarred(ids.size))
    }

    /** Moves pictures to Recently deleted, asking first when Settings says to. */
    fun trash(app: Fernlight, acts: Acts, ids: List<String>, after: () -> Unit = {}) {
        if (app.studio.state.value.prefs.confirmDelete) {
            acts.trashing = ids
            return
        }
        trashNow(app, ids)
        after()
    }

    fun trashNow(app: Fernlight, ids: List<String>) {
        app.studio.trash(ids)
        app.changed(Words.Library.trashed(ids.size))
    }

    fun restore(app: Fernlight, ids: List<String>) {
        app.studio.restore(ids)
        app.changed(Words.Library.restored(ids.size))
    }

    fun cover(app: Fernlight, picture: Picture) {
        val album = app.studio.state.value.album(picture.albumId) ?: return
        app.studio.patchAlbum(album.id) { it.copy(coverId = picture.id) }
        app.notify(Words.Library.coverSet(album.name))
    }

    /** The acts on one picture, as its long-press menu and its page's menu list them. */
    fun entries(app: Fernlight, acts: Acts, picture: Picture, open: (() -> Unit)?, large: (() -> Unit)?): List<PMMenuEntry> {
        fun item(label: String, icon: PMIconRole, danger: Boolean = false, act: () -> Unit) =
            PMMenuEntry.Item(PMMenuItemEntry(label = label, icon = icon, tone = if (danger) PMMenuItemEntryTone.Danger else null, onSelect = act))
        val ids = listOf(picture.id)
        if (picture.deleted) {
            return listOf(
                item(Words.Library.RESTORE, PMIconRole.Undo) { restore(app, ids) },
                PMMenuEntry.Separator,
                item(Words.Library.PURGE, PMIconRole.Delete, danger = true) { acts.purging = ids },
            )
        }
        val state = app.studio.state.value
        val album = state.album(picture.albumId)
        return listOfNotNull(
            open?.let { item(Words.Library.OPEN, PMIconRole.Forward, act = it) },
            large?.takeIf { picture.current.source != Source.Missing }?.let { item(Words.Library.LARGE, PMIconRole.Fullscreen, act = it) },
            item(Words.Library.EDIT, PMIconRole.Edit) { app.router.open(Destination.Edit(picture.id)) }.takeIf { picture.current.source != Source.Missing },
            if (picture.starred) {
                item(Words.Library.UNSTAR, PMIconRole.Favorite) { star(app, ids, false) }
            } else {
                item(Words.Library.STAR, PMIconRole.Favorite) { star(app, ids, true) }
            },
            item(Words.Library.MOVE_TO, PMIconRole.Folder) { acts.moving = ids },
            item(Words.Library.EDIT_TAGS, PMIconRole.Tag) { acts.tagging = ids },
            album?.takeIf { it.coverId != picture.id }?.let { item(Words.Library.COVER, PMIconRole.Pinned) { cover(app, picture) } },
            PMMenuEntry.Separator,
            item(Words.Library.DELETE, PMIconRole.Delete, danger = true) { trash(app, acts, ids) },
        )
    }
}

/** A picture as a card in a grid: its picture, its name and a line about it. A long press opens its menu. */
@Composable
fun PictureCard(
    app: Fernlight,
    acts: Acts,
    picture: Picture,
    selecting: Boolean,
    selected: Boolean,
    onToggle: () -> Unit,
    onLarge: () -> Unit,
) {
    val state by app.studio.state.collectAsState()
    val line = listOfNotNull(
        Words.Library.CARD_STARRED.takeIf { picture.starred },
        Words.Library.MISSING.takeIf { picture.current.source == Source.Missing },
        state.album(picture.albumId)?.name ?: Words.Library.NO_ALBUM,
    ).joinToString(" · ")
    val media: @Composable () -> Unit = {
        PMImage(src = Pictures.src(picture), alt = picture.alt, aspectRatio = 1.0, fit = PMImageFit.Cover)
    }
    if (selecting) {
        PMCard(
            title = picture.name,
            description = line,
            media = media,
            leading = {
                PMCheckbox(
                    label = Words.Library.selectOne(picture.name),
                    checked = if (selected) PMCheckedState.Checked else PMCheckedState.Unchecked,
                    onCheckedChange = { onToggle() },
                )
            },
        )
    } else {
        PMContextMenu(entries = PictureDo.entries(app, acts, picture, open = { app.router.open(Destination.Photo(picture.id)) }, large = onLarge)) {
            PMCard(
                title = picture.name,
                description = line,
                href = Href.photo(picture.id),
                label = Words.Library.open(picture.name),
                onNavigate = { app.router.open(Destination.Photo(picture.id)) },
                media = media,
            )
        }
    }
}

/** Pictures two to a row. */
@Composable
fun PictureGrid(content: @Composable () -> Unit) {
    PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S3) { content() }
}

/** The Lightbox over a list of pictures, open while `acts.large` holds them. */
@Composable
fun LargePictures(app: Fernlight, acts: Acts) {
    val ids = acts.large ?: return
    val state by app.studio.state.collectAsState()
    val pictures = ids.mapNotNull { state.picture(it) }
    if (pictures.isEmpty()) return
    PMLightbox(
        images = pictures.map { PMLightboxImage(src = Pictures.src(it, full = true), alt = it.alt) },
        label = Words.Library.LIGHTBOX,
        index = acts.largeAt.coerceIn(0, pictures.size - 1).toDouble(),
        onIndexChange = { acts.largeAt = it.toInt() },
        open = true,
        onOpenChange = { if (!it) acts.large = null },
        messages = PMLightboxMessages(
            close = Words.Library.CLOSE,
            previous = Words.Library.PREVIOUS,
            next = Words.Library.NEXT,
            position = { at, count -> Words.Library.position(at.toInt(), count.toInt()) },
        ),
    )
}

/** The dialogs the acts open: move, tags, delete and delete for good. */
@Composable
fun ActsDialogs(app: Fernlight, acts: Acts, onDone: () -> Unit = {}) {
    acts.moving?.let { ids -> MoveDialog(app, ids, onClose = { acts.moving = null }, onDone = onDone) }
    acts.tagging?.let { ids -> TagDialog(app, ids, onClose = { acts.tagging = null }, onDone = onDone) }
    acts.trashing?.let { ids ->
        PMConfirmDialog(
            title = Words.Library.trashTitle(ids.size),
            description = Words.Library.TRASH_ABOUT,
            confirmLabel = Words.Library.DELETE,
            cancelLabel = Words.Library.KEEP,
            tone = PMConfirmDialogTone.Danger,
            open = true,
            onOpenChange = { if (!it) acts.trashing = null },
            onConfirm = {
                acts.trashing = null
                PictureDo.trashNow(app, ids)
                onDone()
            },
        )
    }
    acts.purging?.let { ids ->
        PMConfirmDialog(
            title = Words.Library.purgeTitle(ids.size),
            description = Words.Library.PURGE_ABOUT,
            confirmLabel = Words.Library.PURGE,
            cancelLabel = Words.Library.KEEP,
            tone = PMConfirmDialogTone.Danger,
            open = true,
            onOpenChange = { if (!it) acts.purging = null },
            onConfirm = {
                acts.purging = null
                app.studio.purge(ids)
                app.forgetGone()
                app.notify(Words.Library.purged(ids.size))
                onDone()
            },
        )
    }
}

@Composable
private fun MoveDialog(app: Fernlight, ids: List<String>, onClose: () -> Unit, onDone: () -> Unit) {
    val state by app.studio.state.collectAsState()
    val first = state.picture(ids.first())
    var album by remember(ids) { mutableStateOf(if (ids.size == 1) first?.albumId ?: NO_ALBUM else NO_ALBUM) }
    PMDialog(
        title = Words.Library.moveTitle(ids.size),
        description = Words.Library.MOVE_ABOUT,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Albums.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Library.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(
                    label = Words.Library.MOVE_CONFIRM,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        val target = album.takeIf { it != NO_ALBUM }
                        app.studio.move(ids, target)
                        val name = state.album(target)?.name
                        app.changed(if (name == null) Words.Library.unsorted(ids.size) else Words.Library.moved(ids.size, name))
                        onClose()
                        onDone()
                    },
                )
            }
        },
    ) {
        PMFormField(label = Words.Library.MOVE_FIELD) {
            PMSelect(options = albumOptions(state, none = Words.Library.NO_ALBUM), value = album, onChange = { album = it ?: NO_ALBUM })
        }
    }
}

@Composable
private fun TagDialog(app: Fernlight, ids: List<String>, onClose: () -> Unit, onDone: () -> Unit) {
    val state by app.studio.state.collectAsState()
    val one = ids.singleOrNull()?.let { state.picture(it) }
    var tags by remember(ids) { mutableStateOf(one?.tags ?: emptyList()) }
    PMDialog(
        title = one?.let { Words.Library.tagTitleOne(it.name) } ?: Words.Library.tagTitleMany(ids.size),
        description = if (one != null) Words.Library.TAG_ABOUT_ONE else Words.Library.TAG_ABOUT_MANY,
        open = true,
        onOpenChange = { if (!it) onClose() },
        closeLabel = Words.Albums.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Library.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(
                    label = if (one != null) Words.Library.TAG_CONFIRM else Words.Library.TAG_ADD,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        if (one != null) app.studio.setTags(one.id, tags) else app.studio.tag(ids, tags)
                        app.notify(Words.Library.tagged(ids.size))
                        onClose()
                        onDone()
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            PMFormField(label = Words.Library.TAG_FIELD) {
                PMTagInput(
                    value = tags,
                    onChange = { next -> tags = next.map(Library::cleanTag).filter { it.isNotEmpty() }.distinct() },
                    placeholder = Words.Library.TAG_PLACEHOLDER,
                    removeLabel = Words.Library::removeTag,
                )
            }
        }
    }
}
