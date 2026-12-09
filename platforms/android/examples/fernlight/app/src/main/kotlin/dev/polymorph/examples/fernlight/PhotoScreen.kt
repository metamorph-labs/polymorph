// One picture: the picture itself, renamed in its title, starred, edited and
// stepped through beside its neighbours in the library; its description, tags
// and technical details; its versions with the one before beside it; and what
// it is, where it lives and its palette. A picture in Recently deleted or whose
// file is missing says so above it. Written by hand: a detail page of a record
// with two tabs and a side panel.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCode
import dev.polymorph.ui.PMCollapsible
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDescriptionListOrientation
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMInlineEditMessages
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSplitButton
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import java.util.Locale

/** The least wide a picture's frame is drawn, so a tall picture does not fill the page's height. */
private const val NARROWEST = 4.0 / 3.0

private fun frameOf(version: Version): Double =
    if (version.width > 0 && version.height > 0) maxOf(NARROWEST, version.width.toDouble() / version.height) else NARROWEST

@Composable
fun PhotoRoute(app: Fernlight, pictureId: String) {
    val state by app.studio.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val picture = state.picture(pictureId)
    if (picture == null) {
        Missing(Words.Photo.MISSING_TITLE, Words.Photo.MISSING_BODY, Words.Photo.BACK) { app.router.back() }
        return
    }
    val acts = rememberActs()
    var tab by rememberSaveable { mutableStateOf("details") }
    val version = picture.current
    val live = !picture.deleted
    val lost = version.source == Source.Missing
    val album = state.album(picture.albumId)
    val library = Library.find(state.pictures, Query(view = if (picture.deleted) View.Deleted else View.All))
    val at = library.indexOfFirst { it.id == picture.id }
    val (previous, next) = Library.neighbours(library, at)
    val shown = library.filter { it.current.source != Source.Missing }
    val openLarge = {
        acts.large = shown.map { it.id }
        acts.largeAt = shown.indexOfFirst { it.id == picture.id }.coerceAtLeast(0)
    }
    val covers = state.episodes.filter { it.coverId == picture.id }
    PMDetailPage(
        loadStatus = loadStatus(app, "photo"),
        onRetry = { app.loads.retry("photo") },
        title = picture.name,
        backLabel = Words.Photo.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        titleEdit = {
            PMInlineEdit(
                value = picture.name,
                label = Words.Photo.NAME,
                required = true,
                maxLength = 80.0,
                disabled = !live,
                messages = PMInlineEditMessages(edit = Words.Photo::rename, save = Words.Photo.SAVE, cancel = Words.Photo.CANCEL),
                onCommit = { name ->
                    app.studio.rename(picture.id, name)
                    app.notify(Words.Photo.RENAMED)
                },
            )
        },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                if (picture.starred) PMBadge(Words.Photo.STARRED, tone = PMBadgeTone.Accent, icon = PMIconRole.Favorite)
                if (picture.deleted) PMBadge(Words.Photo.DELETED_BADGE, tone = PMBadgeTone.Warning)
                if (lost) PMBadge(Words.Photo.MISSING_BADGE, tone = PMBadgeTone.Danger)
                if (album == null) {
                    PMBadge(Words.Photo.NO_ALBUM, tone = PMBadgeTone.Neutral)
                } else {
                    PMLink(album.name, href = Href.album(album.id), onNavigate = { app.router.open(Destination.AlbumView(album.id)) })
                }
                PMText(
                    "${state.nameOf(picture.addedBy)} · ${Words.Photo.added(Dates.ago(picture.addedAt, app.now))}",
                    size = PMTextSize.Sm,
                    tone = PMTextTone.Secondary,
                )
            }
        },
        actions = {
            PMButton(
                label = if (picture.starred) Words.Photo.UNSTAR else Words.Photo.STAR,
                icon = PMIconRole.Favorite,
                appearance = PMButtonAppearance.OutlineNeutral,
                pressed = picture.starred,
                disabled = !live,
                onClick = { PictureDo.star(app, listOf(picture.id), !picture.starred) },
            )
            PMSplitButton(
                label = Words.Photo.EDIT,
                icon = PMIconRole.Edit,
                menuLabel = Words.Photo.EDIT_MENU,
                disabled = !live || lost,
                onClick = { app.router.open(Destination.Edit(picture.id)) },
                entries = listOf(
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Photo.SQUARE, onSelect = { app.router.open(Destination.Edit(picture.id, ratio = Ratio.Square.id)) })),
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Photo.WIDE, onSelect = { app.router.open(Destination.Edit(picture.id, ratio = Ratio.Wide.id)) })),
                    PMMenuEntry.Separator,
                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Photo.EDIT_COPY, icon = PMIconRole.Duplicate, onSelect = { app.router.open(Destination.Edit(picture.id, asCopy = true)) })),
                ),
            )
            PMMenu(
                trigger = { PMButton(label = Words.Photo.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral) },
                items = PictureDo.entries(app, acts, picture, open = null, large = if (lost) null else openLarge)
                    .filterNot { it is PMMenuEntry.Item && it.value.label == Words.Library.EDIT },
            )
        },
        aside = {
            PMStack(gap = PMSpaceStep.S4) {
                PMCard(title = Words.Photo.ASIDE) {
                    PMDescriptionList(
                        items = listOf(
                            PMDescriptionListItem(Words.Photo.SIZE) { PMText(Words.size(version.bytes)) },
                            PMDescriptionListItem(Words.Photo.DIMENSIONS) { PMText(Words.Photo.dimensions(version.width, version.height)) },
                            PMDescriptionListItem(Words.Photo.SHAPE) { PMText(Words.Photo.shape(version.width, version.height)) },
                            PMDescriptionListItem(Words.Photo.TYPE) { PMCode(version.type) },
                            PMDescriptionListItem(Words.Photo.TAKEN) { PMText(Dates.day(picture.takenAt)) },
                            PMDescriptionListItem(Words.Photo.ADDED) { PMText(Dates.day(picture.addedAt)) },
                            PMDescriptionListItem(Words.Photo.BY) { PMText(state.nameOf(picture.addedBy)) },
                            PMDescriptionListItem(Words.Photo.ALBUM) {
                                if (album == null) {
                                    PMText(Words.Photo.NO_ALBUM)
                                } else {
                                    PMLink(album.name, href = Href.album(album.id), onNavigate = { app.router.open(Destination.AlbumView(album.id)) })
                                }
                            },
                        ),
                    )
                }
                PMCard(title = Words.Photo.PALETTE) {
                    if (version.palette.isEmpty()) {
                        PMText(Words.Photo.NO_PALETTE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    } else {
                        PMStack(gap = PMSpaceStep.S3) {
                            PMText(Words.Photo.PALETTE_ABOUT, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                            version.palette.forEach { colour -> Swatch(colour) }
                        }
                    }
                }
                if (covers.isNotEmpty()) {
                    PMCard(title = Words.Photo.USED_BY) {
                        PMStack(gap = PMSpaceStep.S2) {
                            covers.forEach { episode ->
                                PMLink(
                                    Words.Photo.episode(episode.number, episode.title),
                                    href = Href.episode(episode.id),
                                    onNavigate = { app.router.show(Tab.Episodes, Destination.EpisodeView(episode.id)) },
                                )
                            }
                        }
                    }
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (!live) {
                PMAlert(
                    Words.Photo.DELETED_BODY,
                    tone = PMAlertTone.Warning,
                    title = Words.Photo.DELETED_TITLE,
                    action = { PMButton(label = Words.Photo.RESTORE_PICTURE, size = PMControlSize.Sm, appearance = PMButtonAppearance.SoftAccent, onClick = { PictureDo.restore(app, listOf(picture.id)) }) },
                    secondaryAction = { PMButton(label = Words.Photo.PURGE, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostDanger, onClick = { acts.purging = listOf(picture.id) }) },
                )
            }
            if (lost) {
                PMAlert(
                    Words.Photo.LOST_BODY,
                    tone = PMAlertTone.Danger,
                    title = Words.Photo.LOST_TITLE,
                    action = { PMButton(label = Words.Photo.LOST_ADD, size = PMControlSize.Sm, appearance = PMButtonAppearance.SoftAccent, onClick = { app.router.open(Destination.Add(picture.albumId)) }) },
                    secondaryAction = if (live) {
                        { PMButton(label = Words.Photo.LOST_DELETE, size = PMControlSize.Sm, appearance = PMButtonAppearance.GhostDanger, onClick = { PictureDo.trash(app, acts, listOf(picture.id)) }) }
                    } else {
                        null
                    },
                )
            }
            PMImage(
                src = Pictures.src(picture, full = true),
                alt = picture.alt,
                aspectRatio = frameOf(version),
                fit = PMImageFit.Contain,
                onClick = if (lost) null else openLarge,
            )
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.Between, wrap = true) {
                PMButton(
                    label = Words.Photo.PREVIOUS,
                    icon = PMIconRole.Previous,
                    appearance = PMButtonAppearance.GhostNeutral,
                    disabled = previous == null,
                    onClick = { previous?.let { app.router.replace(Destination.Photo(it.id)) } },
                )
                PMButton(
                    label = Words.Photo.NEXT,
                    trailingIcon = PMIconRole.Next,
                    appearance = PMButtonAppearance.GhostNeutral,
                    disabled = next == null,
                    onClick = { next?.let { app.router.replace(Destination.Photo(it.id)) } },
                )
            }
            PMTabs(
                tabs = listOf(
                    PMTabDescriptor("details", Words.Photo.DETAILS),
                    PMTabDescriptor("versions", Words.Photo.VERSIONS, count = picture.versions.size.toDouble()),
                ),
                value = tab,
                onChange = { tab = it },
            ) {
                PMTabsContent("details") { Details(app, picture, live) }
                PMTabsContent("versions") { Versions(app, picture, live && !lost) }
            }
        }
    }
    LargePictures(app, acts)
    ActsDialogs(app, acts)
}

/**
 * One colour of a palette: its hex and a control that copies it. No square of the colour is
 * drawn: no member draws a colour the data names, and the red rules refuse one the app makes.
 */
@Composable
fun Swatch(colour: String) {
    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
        PMCode(colour)
        PMCopyButton(value = colour, label = Words.Photo.copyColour(colour), copiedLabel = Words.Photo.COPIED, size = PMCopyButtonSize.Sm)
    }
}

@Composable
private fun Details(app: Fernlight, picture: Picture, live: Boolean) {
    val version = picture.current
    PMStack(gap = PMSpaceStep.S5) {
        PMFormField(label = Words.Photo.DESCRIPTION, description = Words.Photo.DESCRIPTION_HELP) {
            PMInlineEdit(
                value = picture.alt,
                label = Words.Photo.DESCRIPTION,
                maxLength = 200.0,
                disabled = !live,
                messages = PMInlineEditMessages(edit = Words.Photo::descriptionEdit, save = Words.Photo.SAVE, cancel = Words.Photo.CANCEL),
                onCommit = { alt -> app.studio.describe(picture.id, alt) },
            )
        }
        PMFormField(label = Words.Photo.TAGS) {
            PMTagInput(
                value = picture.tags,
                disabled = !live,
                placeholder = Words.Photo.TAG_PLACEHOLDER,
                max = 12.0,
                removeLabel = Words.Library::removeTag,
                onChange = { next -> app.studio.setTags(picture.id, next.map(Library::cleanTag).filter { it.isNotEmpty() }.distinct()) },
            )
        }
        PMCollapsible(label = Words.Photo.TECHNICAL) {
            PMDescriptionList(
                orientation = PMDescriptionListOrientation.Horizontal,
                items = listOf(
                    PMDescriptionListItem(Words.Photo.FILE) {
                        PMText(
                            when (version.source) {
                                is Source.Art -> Words.Photo.FILE_ART
                                is Source.Stored -> Words.Photo.FILE_STORED
                                Source.Missing -> Words.Photo.FILE_MISSING
                            },
                        )
                    },
                    PMDescriptionListItem(Words.Photo.PIXELS) {
                        PMText(Words.Photo.megapixels(String.format(Locale.ENGLISH, "%.1f", version.width * version.height / 1_000_000.0)))
                    },
                    PMDescriptionListItem(Words.Photo.ID) {
                        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                            PMCode(picture.id)
                            PMCopyButton(value = picture.id, label = Words.Photo.COPY_ID, copiedLabel = Words.Photo.COPIED, size = PMCopyButtonSize.Sm)
                        }
                    },
                ),
            )
        }
    }
}

@Composable
private fun Versions(app: Fernlight, picture: Picture, editable: Boolean) {
    val state by app.studio.state.collectAsState()
    var compare by rememberSaveable(picture.id) { mutableStateOf("both") }
    val count = picture.versions.size
    val current = picture.current
    val before = picture.versions.getOrNull(count - 2)
    if (before == null) {
        PMEmptyState(
            title = Words.Photo.ONLY_TITLE,
            description = Words.Photo.ONLY_BODY,
            icon = PMIconRole.Duplicate,
            action = if (editable) {
                { PMButton(label = Words.Photo.ONLY_ACTION, appearance = PMButtonAppearance.SoftAccent, onClick = { app.router.open(Destination.Edit(picture.id)) }) }
            } else {
                null
            },
        )
        return
    }
    @Composable
    fun frame(version: Version, caption: String) {
        PMStack(gap = PMSpaceStep.S2) {
            PMImage(src = Pictures.src(version, full = true), alt = "$caption. ${picture.alt}", aspectRatio = frameOf(version), fit = PMImageFit.Contain)
            PMText("$caption · ${Words.Photo.dimensions(version.width, version.height)}", size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
    }
    PMStack(gap = PMSpaceStep.S5) {
        PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, justify = PMInlineJustify.Between, wrap = true) {
            PMText(current.note, tone = PMTextTone.Secondary)
            PMSegmentedControl(
                label = Words.Photo.COMPARE,
                value = compare,
                onChange = { compare = it },
                options = listOf(
                    PMSegmentedControlOption("before", Words.Photo.BEFORE),
                    PMSegmentedControlOption("after", Words.Photo.AFTER),
                    PMSegmentedControlOption("both", Words.Photo.BOTH),
                ),
            )
        }
        when (compare) {
            "both" -> PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S3) {
                frame(before, Words.Photo.beforeOf(count - 1))
                frame(current, Words.Photo.afterOf(count))
            }
            "before" -> frame(before, Words.Photo.beforeOf(count - 1))
            else -> frame(current, Words.Photo.afterOf(count))
        }
        PMList(label = Words.Photo.VERSIONS_LABEL) {
            picture.versions.withIndex().reversed().forEach { (index, version) ->
                val number = index + 1
                PMListItem(
                    title = Words.Photo.versionLabel(number),
                    description = Words.Photo.versionDetail(version.note, state.nameOf(version.by), Dates.ago(version.at, app.now), Words.size(version.bytes)),
                    trailing = {
                        if (version.id == current.id) {
                            PMBadge(Words.Photo.CURRENT, tone = PMBadgeTone.Accent)
                        } else {
                            PMButton(
                                label = Words.Photo.restoreOf(number),
                                icon = PMIconRole.Undo,
                                iconOnly = true,
                                size = PMControlSize.Sm,
                                appearance = PMButtonAppearance.GhostNeutral,
                                disabled = picture.deleted,
                                onClick = {
                                    app.studio.restoreVersion(picture.id, version.id)
                                    app.changed(Words.Photo.restored(number))
                                },
                            )
                        }
                    },
                )
            }
        }
    }
}
