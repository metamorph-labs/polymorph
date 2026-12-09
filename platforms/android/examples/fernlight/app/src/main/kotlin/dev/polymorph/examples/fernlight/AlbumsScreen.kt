// Emitted from a screen spec (`polymorph-screen/1`): `AlbumsScreen`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus

/** What `AlbumsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class AlbumsModel(
    val loadStatus: PMLoadStatus,
    val words: AlbumsWords,
    val refreshing: Boolean,
    val emptyState: PMEmptyStateProps,
    val albums: List<AlbumRow>,
) {
    /**
     * The app extends it with values of its own: `AlbumsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `AlbumsScreen`, one function per action. */
interface AlbumsActions {
    fun onRetry()
    fun onRefresh()
    /** Opens the dialog that makes an album. */
    fun onNew()
    fun onOpen(albumId: String)
}

/**
 * The studio's albums, each with its cover, its accent and how many pictures it holds, each opening
 * the album; and the way to make one.
 */
@Composable
fun AlbumsScreen(model: AlbumsModel, actions: AlbumsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.title,
        emptyState = model.emptyState,
        description = model.words.description,
        actions = {
            PMButton(
                label = model.words.new,
                appearance = PMButtonAppearance.SolidAccent,
                icon = PMIconRole.Add,
                onClick = actions::onNew,
            )
        },
        onRefresh = actions::onRefresh,
        refreshing = model.refreshing,
    ) {
        PMList(label = model.words.list) {
            model.albums.forEach { album ->
                key(album.id) {
                    PMListItem(
                        title = album.name,
                        description = album.description,
                        meta = album.count,
                        onSelect = { actions.onOpen(album.id) },
                        leading = {
                            PMImage(
                                src = album.cover,
                                alt = album.coverAlt,
                                width = 56.0,
                                height = 56.0,
                                aspectRatio = 1.0,
                                fit = PMImageFit.Cover,
                            )
                        },
                    )
                }
            }
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object AlbumsInert : AlbumsActions {
    override fun onRetry() {}
    override fun onRefresh() {}
    override fun onNew() {}
    override fun onOpen(albumId: String) {}
}
