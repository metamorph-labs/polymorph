// A stay, written by hand. A screen spec cannot write the amenities and the
// reviews, which repeat over data, or hold the map, which is the app's own
// drawing inside a Bespoke zone.

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCarousel
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMLightbox
import dev.polymorph.ui.PMLightboxImage
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMRating
import dev.polymorph.ui.PMRelativeTime
import dev.polymorph.ui.PMRelativeTimeFormat
import dev.polymorph.ui.PMSome
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTabDescriptor
import dev.polymorph.ui.PMTabs
import dev.polymorph.ui.PMTabsContent
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

private val tabValues = listOf("about", "amenities", "reviews")

@Composable
fun StayRoute(app: Outbound, stayId: String) {
    val session by app.session.state.collectAsState()
    val explore by app.explore.state.collectAsState()
    val stay = app.data.stay(stayId)
    val words = app.data.words.stay
    val currency = app.data.currency(session.currencyCode)
    var tab by rememberSaveable(stayId) { mutableStateOf(tabValues.first()) }
    var photo by rememberSaveable(stayId) { mutableStateOf(0.0) }
    var lightbox by rememberSaveable(stayId) { mutableStateOf(false) }

    PMDetailPage(
        loadStatus = loadStatus(app, "stay:$stayId"),
        onRetry = { app.loads.retry("stay:$stayId") },
        title = stay.name,
        backLabel = app.data.words.book.back,
        onBack = { app.router.back() },
        meta = {
            PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, wrap = true) {
                PMBadge(children = stay.kind)
                StayRating(stay)
                Paragraph("${stay.city}, ${stay.country}", tone = PMTextTone.Secondary)
            }
        },
        actions = {
            PMButton(
                label = words.book,
                onClick = {
                    app.booking.start(stay, session, explore.checkIn, explore.checkOut, explore.guests)
                    app.router.open(Destination.Book(stay.id))
                },
            )
        },
        // The pictures and the price come before the tabs. DetailPage has no place above its
        // title, so the pictures are the first thing under the header.
        tabs = {
            PMStack(gap = PMSpaceStep.S5) {
                PMCarousel(
                    label = "${stay.name}: ${AppWords.PHOTOS}",
                    previousLabel = AppWords.PREVIOUS_PHOTO,
                    nextLabel = AppWords.NEXT_PHOTO,
                    // A wide window gets a wide picture, so the words under it stay on the first screen.
                    slides = sceneSlides(stay, if (LocalConfiguration.current.screenWidthDp >= MEDIUM_WIDTH) WIDE_PICTURE else PICTURE),
                    index = photo,
                    onIndexChange = { photo = it },
                )
                // The lightbox opens at the photo the carousel shows.
                PMLightbox(
                    label = "${stay.name}: ${AppWords.PHOTOS}",
                    images = stay.scenes.mapIndexed { index, scene ->
                        PMLightboxImage(src = Scenes.url(stay, index), alt = scene.alt)
                    },
                    index = photo,
                    onIndexChange = { photo = it },
                    open = lightbox,
                    onOpenChange = { lightbox = it },
                    trigger = {
                        PMButton(
                            label = AppWords.VIEW_PHOTOS,
                                appearance = PMButtonAppearance.OutlineNeutral,
                            size = PMControlSize.Sm,
                        )
                    },
                )
                PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Baseline) {
                    PMHeading(children = Money.format(stay.pricePerNightGBP, currency), level = PMHeadingLevel.Level2)
                    Paragraph(app.data.words.explore.perNight, tone = PMTextTone.Secondary)
                }
                StayTabs(stay, words, tab) { tab = it }
            }
        },
        aside = {
            PMStack(gap = PMSpaceStep.S5) {
                PMDescriptionList(
                    items = listOf(
                        words.checkIn to stay.checkIn,
                        words.checkOut to stay.checkOut,
                        words.sleeps to stay.sleeps.toString(),
                        words.host to stay.host,
                        words.cancellation to stay.cancellation,
                    ).map { (term, detail) -> PMDescriptionListItem(term = term, detail = { Paragraph(detail) }) },
                )
                PMHeading(children = words.mapLabel, level = PMHeadingLevel.Level3)
                MapPlaceholder(stay)
            }
        },
    )
}

@Composable
private fun StayTabs(stay: Stay, words: StayWords, tab: String, onTab: (String) -> Unit) {
    PMTabs(
        tabs = tabValues.mapIndexed { index, value -> PMTabDescriptor(value = value, label = words.tabs[index]) },
        value = tab,
        onChange = onTab,
    ) {
        PMTabsContent(value = tabValues[0]) {
            PMStack(gap = PMSpaceStep.S5) {
                Paragraph(stay.about)
            }
        }
        PMTabsContent(value = tabValues[1]) {
            PMList(label = words.tabs[1]) {
                stay.amenities.forEach { amenity ->
                    PMListItem(title = amenity, leading = { PMIcon(name = PMIconRole.Confirm) })
                }
            }
        }
        PMTabsContent(value = tabValues[2]) {
            PMStack(gap = PMSpaceStep.S5) {
                stay.reviews.forEach { review ->
                    PMStack(gap = PMSpaceStep.S2) {
                        PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, wrap = true) {
                            PMHeading(children = review.author, level = PMHeadingLevel.Level4)
                            PMRating(
                                label = AppWords.RATING,
                                readOnly = true,
                                size = PMControlSize.Sm,
                                value = PMSome(review.rating),
                            )
                            PMText(tone = PMTextTone.Secondary, size = PMTextSize.Sm) {
                                PMRelativeTime(value = review.date.toString(), format = PMRelativeTimeFormat.Long)
                            }
                        }
                        Paragraph(review.text)
                    }
                }
            }
        }
    }
}
