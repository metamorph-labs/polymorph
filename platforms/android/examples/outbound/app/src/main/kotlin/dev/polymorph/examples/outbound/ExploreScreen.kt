// Explore, written by hand: the search over the stays, each result a Card
// whose media is the stay's pictures.

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCarousel
import dev.polymorph.ui.PMCarouselSlide
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDateRangePicker
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterBarFold
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMGrid
import dev.polymorph.ui.PMGridColumns
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMultiSelect
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRating
import dev.polymorph.ui.PMSearchInput
import dev.polymorph.ui.PMSearchPage
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSelectOption
import dev.polymorph.ui.PMSelectOptionEntry
import dev.polymorph.ui.PMSkeleton
import dev.polymorph.ui.PMSkeletonShape
import dev.polymorph.ui.PMSkeletonTextStep
import dev.polymorph.ui.PMSkeletonWidth
import dev.polymorph.ui.PMSlider
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
import kotlin.math.ceil
import kotlin.math.floor

/** A picture's width over its height. */
const val PICTURE = 1.5

private val ratingFloors = listOf(4.5, 4.8)

/** How many results stand in while Explore loads. */
private const val PLACEHOLDERS = 3

/** A result's place while Explore loads: the picture's box, the name's line and a shorter one. */
@Composable
private fun ResultPlaceholder() {
    PMCard(media = { PMSkeleton(shape = PMSkeletonShape.Rect, aspectRatio = PICTURE) }) {
        PMStack(gap = PMSpaceStep.S3) {
            PMSkeleton(shape = PMSkeletonShape.Text, textStep = PMSkeletonTextStep.Lg, width = PMSkeletonWidth.TwoThirds)
            PMSkeleton(shape = PMSkeletonShape.Text, width = PMSkeletonWidth.Full)
        }
    }
}

@Composable
fun ExploreRoute(app: Outbound) {
    val state by app.explore.state.collectAsState()
    val session by app.session.state.collectAsState()
    val words = app.data.words.explore
    val currency = app.data.currency(session.currencyCode)
    val results = app.explore.results(state)
    // The price filter's ends, on whole tens of pounds around the stays' prices.
    val cheapest = floor(app.explore.priceRangeGBP.start / 10) * 10
    val dearest = ceil(app.explore.priceRangeGBP.endInclusive / 10) * 10

    val status = loadStatus(app, "explore", empty = results.isEmpty())

    PMSearchPage(
        loadStatus = status,
        onRetry = { app.loads.retry("explore") },
        title = app.data.words.tabs[Tab.Explore.ordinal],
        description = app.data.product.tagline,
        searchLabel = words.searchLabel,
        search = {
            PMSearchInput(
                ariaLabel = words.searchLabel,
                placeholder = words.searchPlaceholder,
                value = state.query,
                onChange = app.explore::setQuery,
            )
        },
        // On a phone the filters fold behind one Filters button, so the first screen holds the
        // search field and the first result's picture.
        filters = {
            PMFilterBar(
                isFiltered = state.isFiltered,
                onClear = app.explore::clearFilters,
                resultCount = if (status == PMLoadStatus.Loading) null else PMFilterResultCount(shown = results.size.toDouble(), total = app.data.stays.size.toDouble()),
                fold = PMFilterBarFold.Narrow,
            ) {
                PMFormField(label = words.datesLabel) {
                    PMDateRangePicker(
                        clearable = true,
                        minValue = app.data.today.calendar(),
                        value = if (state.checkIn != null && state.checkOut != null) {
                            PMDateRange(state.checkIn!!.calendar(), state.checkOut!!.calendar())
                        } else {
                            null
                        },
                        onChange = { range -> app.explore.setDates(range?.start?.local(), range?.end?.local()) },
                    )
                }
                PMFormField(label = words.guestsLabel) {
                    PMNumberInput(
                        min = 1.0,
                        max = ExploreStore.MAX_GUESTS.toDouble(),
                        step = 1.0,
                        value = state.guests.toDouble(),
                        onChange = { guests -> app.explore.setGuests((guests ?: 1.0).toInt()) },
                    )
                }
                PMFormField(label = words.filterPrice) {
                    PMSlider(
                        min = cheapest,
                        max = dearest,
                        step = 10.0,
                        showValue = true,
                        formatValue = { Money.format(it, currency) },
                        value = state.maxPriceGBP ?: dearest,
                        // The top of the range is any price.
                        onChange = { most -> app.explore.setMaxPrice(most.takeIf { it < dearest }) },
                    )
                }
                PMFormField(label = words.filterRating) {
                    PMSelect(
                        emptyOption = AppWords.ANY_RATING,
                        options = ratingFloors.map {
                            PMSelectOptionEntry.Option(PMSelectOption(value = it.toString(), label = "$it ${AppWords.OR_MORE}"))
                        },
                        value = state.minRating?.toString(),
                        onChange = { value -> app.explore.setMinRating(value?.toDouble()) },
                    )
                }
                PMFormField(label = words.filterAmenities) {
                    PMMultiSelect(
                        options = app.data.amenities.map { PMMultiSelectOption(value = it, label = it) },
                        value = state.amenities.toList(),
                        onChange = { chosen -> app.explore.setAmenities(chosen.toSet()) },
                    )
                }
            }
        },
        emptyState = PMEmptyStateProps(
            title = words.emptyTitle,
            description = words.emptyBody,
            icon = PMIconRole.Search,
            action = {
                PMButton(
                    label = words.clearFilters,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    onClick = {
                        app.explore.clearFilters()
                        app.explore.setQuery("")
                        app.explore.setGuests(1)
                    },
                )
            },
        ),
    ) {
        PMGrid(columns = PMGridColumns.Columns2, gap = PMSpaceStep.S7) {
            if (status == PMLoadStatus.Loading) {
                repeat(PLACEHOLDERS) { ResultPlaceholder() }
            } else {
                results.forEach { stay ->
                    StayCard(
                        stay = stay,
                        price = "${Money.format(stay.pricePerNightGBP, currency)} ${words.perNight}",
                        onOpen = { app.router.open(Destination.StayDetail(stay.id)) },
                    )
                }
            }
        }
    }
}

/** A stay's rating as the row every screen draws: the marks, then the number and the count. */
@Composable
fun StayRating(stay: Stay, count: String = "(${stay.reviewCount} ${AppWords.REVIEWS})") {
    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
        PMRating(
            label = AppWords.RATING,
            readOnly = true,
            value = stay.rating,
        )
        PMText("${stay.rating} $count", tone = PMTextTone.Secondary)
    }
}

/**
 * The stay's pictures as a carousel's slides. With `onOpen`, a press on a picture calls it with
 * the picture's index.
 */
fun sceneSlides(stay: Stay, aspectRatio: Double = PICTURE, onOpen: ((Int) -> Unit)? = null): List<PMCarouselSlide> =
    stay.scenes.mapIndexed { index, scene ->
        PMCarouselSlide(
            id = "${stay.id}-$index",
            label = scene.subject,
            content = {
                PMImage(
                    src = Scenes.url(stay, index),
                    alt = scene.alt,
                    aspectRatio = aspectRatio,
                    fit = PMImageFit.Cover,
                    onClick = onOpen?.let { open -> { open(index) } },
                )
            },
        )
    }

/** One result: the stay's pictures as the card's media, then its name, place, rating and price. */
@Composable
private fun StayCard(stay: Stay, price: String, onOpen: () -> Unit) {
    PMCard(
        href = "stay:${stay.id}",
        label = stay.name,
        onNavigate = { onOpen() },
        media = {
            PMCarousel(
                label = "${stay.name}: ${AppWords.PHOTOS}",
                previousLabel = AppWords.PREVIOUS_PHOTO,
                nextLabel = AppWords.NEXT_PHOTO,
                slides = sceneSlides(stay),
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S2) {
            PMHeading(stay.name, level = PMHeadingLevel.Level3)
            PMText("${stay.kind} in ${stay.city}, ${stay.country}", tone = PMTextTone.Secondary)
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center, gap = PMSpaceStep.S3, wrap = true) {
                StayRating(stay, count = "(${stay.reviewCount})")
                PMText(price)
            }
        }
    }
}
