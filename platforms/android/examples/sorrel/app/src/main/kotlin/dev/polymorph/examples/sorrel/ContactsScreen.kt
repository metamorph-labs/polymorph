// Emitted from a screen spec (`polymorph-screen/1`): `ContactsScreen`, for Android. The screen is
// the spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The
// app renders it from a store that owns the model, its coroutines and its router, and implements
// the actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.sorrel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** What `ContactsScreen` shows. `loadStatus` says which of the four load states it is in. */
data class ContactsModel(
    val loadStatus: PMLoadStatus,
    val words: PeopleWords,
    val description: String,
    val query: String,
    val show: String,
    val showOptions: List<PMSegmentedControlOption>,
    val emptyState: PMEmptyStateProps,
    val count: String,
    val contacts: List<ContactRow>,
) {
    /**
     * The app extends it with values of its own: `ContactsModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `ContactsScreen`, one function per action. */
interface ContactsActions {
    fun onRetry()
    fun onAdd()
    fun onQueryChange(value: String)
    fun onShowChange(value: String)
    fun onOpen(id: String)
}

/**
 * Everyone the person writes to: a search, everyone or the favourites, and a row each that opens
 * the contact.
 */
@Composable
fun ContactsScreen(model: ContactsModel, actions: ContactsActions) {
    PMListPage(
        loadStatus = model.loadStatus,
        onRetry = actions::onRetry,
        title = model.words.TITLE,
        emptyState = model.emptyState,
        description = model.description,
        actions = {
            PMButton(label = model.words.ADD, icon = PMIconRole.Add, onClick = actions::onAdd)
        },
        summary = {
            PMText(size = PMTextSize.Sm, tone = PMTextTone.Secondary) { Text(model.count) }
        },
        filters = {
            PMStack(gap = PMSpaceStep.S3) {
                PMSearchInput(
                    value = model.query,
                    onChange = actions::onQueryChange,
                    placeholder = model.words.SEARCH_PLACEHOLDER,
                    ariaLabel = model.words.SEARCH,
                )
                PMSegmentedControl(
                    options = model.showOptions,
                    label = model.words.SHOW,
                    value = model.show,
                    onChange = actions::onShowChange,
                    size = PMSegmentedControlSize.Sm,
                )
            }
        },
    ) {
        PMList(label = model.words.LIST) {
            model.contacts.forEach { contact ->
                key(contact.id) {
                    PMListItem(
                        title = contact.name,
                        description = contact.description,
                        meta = contact.kind,
                        onSelect = { actions.onOpen(contact.id) },
                        leading = { PMAvatar(name = contact.name) },
                        trailing = if (contact.favourite) {
                            {
                                PMIcon(
                                    name = PMIconRole.Favorite,
                                    size = PMControlSize.Sm,
                                    label = model.words.FAVOURITE,
                                )
                            }
                        } else {
                            null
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
object ContactsInert : ContactsActions {
    override fun onRetry() {}
    override fun onAdd() {}
    override fun onQueryChange(value: String) {}
    override fun onShowChange(value: String) {}
    override fun onOpen(id: String) {}
}
