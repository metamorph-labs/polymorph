// One album: its cover, description, accent and pictures, with its menu (edit,
// add pictures, open in the library, delete), and the dialog that makes or
// changes an album. Written by hand: the page is a grid of pictures under the
// album's own header.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalConfiguration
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
import dev.polymorph.ui.PMColorInput
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea

@Composable
fun AlbumRoute(app: Fernlight, albumId: String) {
    val state by app.studio.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val album = state.album(albumId)
    if (album == null) {
        Missing(Words.Albums.MISSING_TITLE, Words.Albums.MISSING_BODY, Words.Albums.BACK) { app.router.back() }
        return
    }
    val acts = rememberActs()
    var editing by rememberSaveable { mutableStateOf(false) }
    var removing by rememberSaveable { mutableStateOf(false) }
    val pictures = if (heldEmpty(app)) emptyList() else state.picturesIn(album.id)
    val cover = state.coverOf(album)
    val wide = LocalConfiguration.current.let { it.screenWidthDp > it.screenHeightDp }
    PMDetailPage(
        loadStatus = loadStatus(app, "albums"),
        onRetry = { app.loads.retry("albums") },
        title = album.name,
        backLabel = Words.Albums.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        // A window wider than it is tall gets a banner, so the cover leaves the album's name above the fold.
        media = cover?.let { { PMImage(src = Pictures.src(it, full = true), alt = it.alt, aspectRatio = if (wide) 3.0 else 16.0 / 9.0, fit = PMImageFit.Cover) } },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(Words.Albums.count(pictures.size), tone = PMBadgeTone.Neutral)
                PMText(
                    "${Words.Albums.made(state.nameOf(album.createdBy))} · ${Words.Albums.ACCENT} ${album.accent}",
                    size = PMTextSize.Sm,
                    tone = PMTextTone.Secondary,
                )
            }
        },
        actions = {
            PMButton(label = Words.Albums.ADD, icon = PMIconRole.Upload, appearance = PMButtonAppearance.SolidAccent, onClick = { app.router.open(Destination.Add(album.id)) })
            PMMenu(
                trigger = { PMButton(label = Words.Albums.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral) },
                items = listOf(
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Albums.EDIT, icon = PMIconRole.Edit, onSelect = { editing = true })),
                    PMMenuEntry.Item(
                        PMMenuItemEntry(label = Words.Albums.IN_LIBRARY, icon = PMIconRole.Folder, onSelect = {
                            app.setQuery { Query(album = album.id) }
                            app.router.select(Tab.Library)
                        }),
                    ),
                    PMMenuEntry.Separator,
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Albums.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { removing = true })),
                ),
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            if (album.description.isNotBlank()) PMText(album.description, tone = PMTextTone.Secondary)
            if (pictures.isEmpty()) {
                PMEmptyState(
                    title = Words.Albums.NO_PICTURES_TITLE,
                    description = Words.Albums.NO_PICTURES_BODY,
                    icon = PMIconRole.Folder,
                    action = { PMButton(label = Words.Albums.OPEN_LIBRARY, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.select(Tab.Library) }) },
                )
            } else {
                PictureGrid {
                    pictures.forEach { picture ->
                        PictureCard(app, acts, picture, selecting = false, selected = false, onToggle = {}, onLarge = {
                            val shown = pictures.filter { it.current.source != Source.Missing }
                            acts.large = shown.map { it.id }
                            acts.largeAt = shown.indexOfFirst { it.id == picture.id }.coerceAtLeast(0)
                        })
                    }
                }
            }
        }
    }
    LargePictures(app, acts)
    ActsDialogs(app, acts)
    AlbumForm(app, album = album, open = editing, onOpenChange = { editing = it }) {}
    PMConfirmDialog(
        title = Words.Albums.removeTitle(album.name),
        description = Words.Albums.removeAbout(pictures.size),
        confirmLabel = Words.Albums.REMOVE_CONFIRM,
        cancelLabel = Words.Albums.REMOVE_CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = removing,
        onOpenChange = { removing = it },
        onConfirm = {
            removing = false
            app.router.back()
            app.studio.deleteAlbum(album.id)
            app.changed(Words.Albums.deleted(album.name), Words.Albums.UNDONE)
        },
    )
}

/**
 * The dialog that makes an album (`album` null) or changes one: its name, description, accent
 * colour and, for an album with pictures, its cover. `onSaved` gets the album's id.
 */
@Composable
fun AlbumForm(app: Fernlight, album: Album?, open: Boolean, onOpenChange: (Boolean) -> Unit, onSaved: (String) -> Unit) {
    if (!open) return
    val state by app.studio.state.collectAsState()
    var name by remember(album?.id) { mutableStateOf(album?.name ?: "") }
    var about by remember(album?.id) { mutableStateOf(album?.description ?: "") }
    var accent by remember(album?.id) { mutableStateOf(album?.accent ?: app.seed.defaultAccent) }
    var cover by remember(album?.id) { mutableStateOf(album?.coverId ?: NO_ALBUM) }
    var tried by remember(album?.id) { mutableStateOf(false) }
    val nameError = when {
        name.isBlank() -> Words.Albums.NAME_REQUIRED
        state.albums.any { it.id != album?.id && it.name.equals(name.trim(), ignoreCase = true) } -> Words.Albums.NAME_TAKEN
        else -> null
    }
    val pictures = album?.let { state.picturesIn(it.id) } ?: emptyList()
    val save = {
        tried = true
        if (nameError == null) {
            val hex = accent.takeIf { Regex("^#[0-9a-fA-F]{6}$").matches(it) } ?: app.seed.defaultAccent
            if (album == null) {
                val id = app.studio.createAlbum(name, about, hex, null)
                app.notify(Words.Albums.created(name.trim()))
                onOpenChange(false)
                onSaved(id)
            } else {
                app.studio.patchAlbum(album.id) {
                    it.copy(name = name.trim(), description = about.trim(), accent = hex, coverId = cover.takeIf { c -> c != NO_ALBUM })
                }
                app.notify(Words.Albums.SAVED)
                onOpenChange(false)
                onSaved(album.id)
            }
        }
    }
    PMDialog(
        title = if (album == null) Words.Albums.CREATE_TITLE else Words.Albums.EDIT_TITLE,
        description = if (album == null) Words.Albums.CREATE_ABOUT else Words.Albums.EDIT_ABOUT,
        open = true,
        onOpenChange = onOpenChange,
        closeLabel = Words.Albums.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Albums.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = { onOpenChange(false) })
                PMButton(label = if (album == null) Words.Albums.CREATE else Words.Albums.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = save)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = Words.Albums.NAME, error = nameError.takeIf { tried }, required = true) {
                PMInput(value = name, onChange = { name = it }, placeholder = Words.Albums.NAME_PLACEHOLDER)
            }
            PMFormField(label = Words.Albums.ABOUT, description = Words.Albums.ABOUT_HELP) {
                PMTextarea(value = about, onChange = { about = it }, rows = 2.0)
            }
            PMFormField(label = Words.Albums.ACCENT_FIELD, description = Words.Albums.ACCENT_HELP) {
                PMColorInput(pickerLabel = Words.Albums.PICKER, value = accent, onChange = { accent = it })
            }
            if (album != null && pictures.isNotEmpty()) {
                PMFormField(label = Words.Albums.COVER_FIELD, description = Words.Albums.COVER_HELP) {
                    PMSelect(
                        options = listOf(option(NO_ALBUM, Words.Albums.COVER_NONE)) + pictures.map { option(it.id, it.name) },
                        value = cover,
                        onChange = { cover = it ?: NO_ALBUM },
                    )
                }
            }
        }
    }
}
