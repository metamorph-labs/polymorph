// A trip's itinerary, written by hand: its days beside the day picked. A
// screen spec cannot write a list item for each day or a card for each
// booking, and the detail pane is there only once a day is picked.

package dev.polymorph.examples.outbound

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCountdown
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMasterDetailPage
import dev.polymorph.ui.PMQRCode
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStackAlign
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import java.time.Duration
import java.time.Instant
import java.time.LocalTime
import kotlinx.coroutines.delay
import java.time.ZoneId

private fun kindIcon(kind: String): PMIconRole = when (kind) {
    "flight" -> PMIconRole.Egress
    "train" -> PMIconRole.Delivery
    "stay" -> PMIconRole.Home
    "food" -> PMIconRole.Favorite
    else -> PMIconRole.Calendar
}

@Composable
fun ItineraryRoute(app: Outbound, tripId: String) {
    val state by app.trips.state.collectAsState()
    val trip = state.trips.firstOrNull { it.id == tripId } ?: return
    val words = app.data.words.itinerary
    val days = TripsStore.days(trip)
    var picked by rememberSaveable(tripId) { mutableStateOf<Int?>(null) }
    var ticket by rememberSaveable(tripId) { mutableStateOf<String?>(null) }
    var cancelling by rememberSaveable(tripId) { mutableStateOf<String?>(null) }
    val day = days.firstOrNull { it.first == picked }
    val delayed = trip.items.firstOrNull { it.delay != null }
    val first = trip.items.minWithOrNull(compareBy({ it.day }, { it.time }))
    // The departure: the first booking's time on its day, in the device's zone.
    val departure = first?.let {
        trip.dateOf(it.day).atTime(LocalTime.parse(it.time)).atZone(ZoneId.systemDefault()).toOffsetDateTime()
    }

    // The time left is written to the minute's hour, so a look once a minute is enough.
    val now by produceState(Instant.now()) {
        while (true) {
            delay(60_000)
            value = Instant.now()
        }
    }

    PMMasterDetailPage(
        loadStatus = loadStatus(app, "trip:$tripId"),
        onRetry = { app.loads.retry("trip:$tripId") },
        title = trip.title,
        description = "${trip.start.long()}, ${AppWords.nights(trip.nights)}, ${AppWords.guests(trip.guests)}",
        actions = {
            PMButton(
                label = app.data.words.book.back,
                icon = PMIconRole.Back,
                appearance = PMButtonAppearance.GhostNeutral,
                onClick = { app.router.back() },
            )
            PMButton(
                label = words.budget,
                icon = PMIconRole.Ledger,
                appearance = PMButtonAppearance.OutlineNeutral,
                onClick = { app.router.open(Destination.TripBudget(trip.id)) },
            )
        },
        listLabel = AppWords.DAYS,
        backLabel = AppWords.DAYS,
        onBack = { picked = null },
        emptyState = PMEmptyStateProps(
            title = AppWords.CHOOSE_DAY,
            description = AppWords.CHOOSE_DAY_BODY,
            icon = PMIconRole.Calendar,
        ),
        list = {
            PMStack(gap = PMSpaceStep.S4) {
                PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, wrap = true) {
                    PMBadge(children = app.data.words.trips.status(trip.status), tone = statusTone(trip.status))
                    val left = departure?.let { Duration.between(now, it.toInstant()).seconds } ?: 0
                    if (departure != null && left > 0) {
                        PMText(words.countdownLabel, tone = PMTextTone.Secondary)
                        // Countdown reads in hours at any length, so the app writes the days
                        // and hours itself until the last day.
                        val words = AppWords.daysAndHours(left)
                        if (words != null) {
                            PMText(words)
                        } else {
                            PMCountdown(label = app.data.words.itinerary.countdownLabel, until = departure.toInstant().toString())
                        }
                    }
                }
                delayed?.delay?.let { delay ->
                    PMBanner(tone = PMBannerTone.Warning) { Text(delay.message) }
                }
                if (days.isEmpty()) {
                    PMText(AppWords.NOTHING_BOOKED, tone = PMTextTone.Secondary)
                } else {
                    PMList(label = AppWords.DAYS) {
                        days.forEach { (number, items) ->
                            PMListItem(
                                title = trip.dateOf(number).short(),
                                description = items.joinToString(", ") { it.title },
                                meta = AppWords.dayNumber(number),
                                current = number == picked,
                                onSelect = { picked = number },
                            )
                        }
                    }
                }
            }
        },
        detail = day?.let { (number, items) ->
            {
                PMStack(gap = PMSpaceStep.S5) {
                    PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Baseline, wrap = true) {
                        PMHeading(children = trip.dateOf(number).short(), level = PMHeadingLevel.Level2)
                        PMText(AppWords.dayNumber(number), tone = PMTextTone.Secondary)
                    }
                    PMTimeline(
                        label = trip.dateOf(number).short(),
                        events = items.map {
                            PMTimelineEvent(
                                title = it.title,
                                time = it.time,
                                detail = it.detail,
                                icon = kindIcon(it.kind),
                                tone = if (it.delay != null) PMTimelineTone.Warning else PMTimelineTone.Neutral,
                            )
                        },
                    )
                    items.forEach { item ->
                        PMCard(title = "${item.time} ${item.title}") {
                            PMStack(gap = PMSpaceStep.S3) {
                                PMText(item.detail)
                                item.delay?.let { PMText(it.message, tone = PMTextTone.Secondary) }
                                PMInline(gap = PMSpaceStep.S3, wrap = true) {
                                    if (item.ticket != null) {
                                        PMButton(
                                            label = words.showTicket,
                                            ariaLabel = "${words.showTicket}: ${item.title}",
                                            size = PMControlSize.Sm,
                                            appearance = PMButtonAppearance.OutlineNeutral,
                                            onClick = { ticket = item.id },
                                        )
                                        PMButton(
                                            label = words.cancelBooking,
                                            ariaLabel = "${words.cancelBooking}: ${item.title}",
                                            size = PMControlSize.Sm,
                                            appearance = PMButtonAppearance.GhostDanger,
                                            onClick = { cancelling = item.id },
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        },
    )

    val shown = trip.items.firstOrNull { it.id == ticket }
    PMDialog(
        open = shown != null,
        onOpenChange = { open -> if (!open) ticket = null },
        title = words.ticket,
        description = shown?.title,
        closeLabel = AppWords.CLOSE,
    ) {
        shown?.ticket?.let { code ->
            PMStack(gap = PMSpaceStep.S4, align = PMStackAlign.Center) {
                PMQRCode(label = "${words.ticket}: ${shown.title}", value = code, size = PMControlSize.Lg)
                PMText(code)
            }
        }
    }

    PMConfirmDialog(
        open = cancelling != null,
        onOpenChange = { open -> if (!open) cancelling = null },
        title = words.cancelTitle,
        description = words.cancelBody,
        confirmLabel = words.cancelAction,
        cancelLabel = words.keepAction,
        tone = PMConfirmDialogTone.Danger,
        onConfirm = {
            cancelling?.let { app.trips.cancelItem(trip.id, it) }
            cancelling = null
            // A day with nothing left on it is no longer in the list.
            if (TripsStore.days(app.trips.trip(trip.id) ?: trip).none { it.first == picked }) picked = null
            app.notify(words.cancelled)
        },
    )
}
