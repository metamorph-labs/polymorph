// Emitted from a screen spec (`polymorph-screen/1`): `TicketView`, for Android. The screen is the
// spec's tree and nothing more: it holds no state, launches nothing and navigates nowhere. The app
// renders it from a store that owns the model, its coroutines and its router, and implements the
// actions (`design/native/screen-contract.md`).

package dev.polymorph.examples.relay

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.key
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMContent
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent

/** What `TicketScreen` shows. `loadStatus` says which of the four load states it is in. */
data class TicketModel(
    val loadStatus: PMLoadStatus,
    val subject: String,
    /** Where the ticket stands; each status draws its own Badge. */
    val status: Status,
    val isAssigned: Boolean,
    /** Who handles it; empty while nobody does. */
    val assignee: String,
    /** Every reply, oldest first, each with an id the list keys it by. */
    val replies: List<Reply>,
    val history: List<PMTimelineEvent>,
) {
    enum class Status(val value: String) {
        Open("open"),
        Waiting("waiting"),
        Solved("solved"),
    }

    /**
     * The app extends it with values of its own: `TicketModel.placeholder`, the model before
     * anything loads.
     */
    companion object
}

/** The code the app supplies to `TicketScreen`, one function per action. */
interface TicketActions {
    fun onBack()
    fun onReply()
    /** Starts a reply that quotes the one with this id. */
    fun onQuote(replyId: String)
}

/**
 * One Relay ticket: its status and assignee, its replies in order, the reply form the app draws
 * under them, and its history beside them.
 *
 * @param composer The reply form under the thread, which the app draws: it holds the draft and its
 * attachments.
 */
@Composable
fun TicketScreen(model: TicketModel, actions: TicketActions, composer: PMContent) {
    PMDetailPage(
        loadStatus = model.loadStatus,
        backLabel = "Back to inbox",
        onBack = actions::onBack,
        title = model.subject,
        meta = {
            when (model.status) {
                TicketModel.Status.Open -> {
                    PMBadge(
                        variant = PMBadgeVariant.Soft,
                        tone = PMBadgeTone.Info,
                        children = "Open",
                    )
                }
                TicketModel.Status.Waiting -> {
                    PMBadge(
                        variant = PMBadgeVariant.Soft,
                        tone = PMBadgeTone.Warning,
                        children = "Waiting on the customer",
                    )
                }
                TicketModel.Status.Solved -> {
                    PMBadge(
                        variant = PMBadgeVariant.Soft,
                        tone = PMBadgeTone.Success,
                        children = "Solved",
                    )
                }
            }
            if (model.isAssigned) {
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                    PMAvatar(name = model.assignee, size = PMControlSize.Sm)
                    PMText { Text(model.assignee) }
                }
            } else {
                PMText(tone = PMTextTone.Secondary) { Text("Unassigned") }
            }
        },
        actions = {
            PMButton(label = "Reply", icon = PMIconRole.Comment, onClick = actions::onReply)
        },
        aside = { PMCard { PMTimeline(events = model.history, label = "Ticket history") } },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            model.replies.forEach { reply ->
                key(reply.id) {
                    PMCard {
                        PMStack(gap = PMSpaceStep.S3) {
                            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                                PMAvatar(name = reply.author, size = PMControlSize.Sm)
                                PMText { Text(reply.author) }
                                if (reply.isInternal) {
                                    PMBadge(
                                        variant = PMBadgeVariant.Outline,
                                        tone = PMBadgeTone.Neutral,
                                        children = "Internal note",
                                    )
                                }
                            }
                            PMText { Text(reply.body) }
                            PMInline {
                                PMButton(
                                    label = "Quote",
                                    appearance = PMButtonAppearance.GhostNeutral,
                                    size = PMControlSize.Sm,
                                    icon = PMIconRole.Quote,
                                    onClick = { actions.onQuote(reply.id) },
                                )
                            }
                        }
                    }
                }
            }
            composer()
        }
    }
}

/**
 * Every action doing nothing, so an app compiles against the screen before it wires its store. An
 * action that answers returns the empty value of its result.
 */
object TicketInert : TicketActions {
    override fun onBack() {}
    override fun onReply() {}
    override fun onQuote(replyId: String) {}
}
