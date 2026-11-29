// Explore, written by hand: the search over the stays. A screen spec has no
// repetition, so it cannot write one Card for each stay a search keeps.

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonCount
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCarousel
import dev.polymorph.ui.PMCarouselSlide
import dev.polymorph.ui.PMDateRange
import dev.polymorph.ui.PMDateRangePicker
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFilterBar
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMFormField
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
import dev.polymorph.ui.PMSlider
import dev.polymorph.ui.PMSliderValue
import dev.polymorph.ui.PMSome
import dev.polymorph.ui.PMSkeleton
import dev.polymorph.ui.PMSkeletonShape
import dev.polymorph.ui.PMSkeletonTextStep
import dev.polymorph.ui.PMSkeletonWidth
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTextTone
import kotlin.math.ceil
import kotlin.math.floor

/** The window width, in dp, from which a picture is drawn wide. */
const val MEDIUM_WIDTH = 600

/** A picture's width over its height: on a phone, and in a wide window. */
const val PICTURE = 1.5
const val WIDE_PICTURE = 2.4

private val ratingFloors = listOf(4.5, 4.8)

/** How many results stand in while Explore loads. */
private const val PLACEHOLDERS = 3

/** A result's place while Explore loads: a picture's block and two lines. */
@Composable
private fun ResultPlaceholder() {
    PMCard {
        PMStack(gap = PMSpaceStep.S3) {
            PMSkeleton(shape = PMSkeletonShape.Rect, size = PMSpaceStep.S10, width = PMSkeletonWidth.Full)
            PMSkeleton(shape = PMSkeletonShape.Text, textStep = PMSkeletonTextStep.Lg, width = PMSkeletonWidth.Full)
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
    var filtersOpen by rememberSaveable { mutableStateOf(false) }
    val filterCount = listOfNotNull(state.maxPriceGBP, state.minRating, state.amenities.takeIf { it.isNotEmpty() }).size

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
        filters = {
            PMFilterBar(
                isFiltered = state.isFiltered,
                onClear = app.explore::clearFilters,
                resultCount = if (status == PMLoadStatus.Loading) null else PMFilterResultCount(shown = results.size.toDouble(), total = app.data.stays.size.toDouble()),
            ) {
                PMFormField(label = words.datesLabel) {
                    PMDateRangePicker(
                        clearable = true,
                        minValue = app.data.today.calendar(),
                        value = PMSome(
                            if (state.checkIn != null && state.checkOut != null) {
                                PMDateRange(state.checkIn!!.calendar(), state.checkOut!!.calendar())
                            } else {
                                null
                            },
                        ),
                        onChange = { range -> app.explore.setDates(range?.start?.local(), range?.end?.local()) },
                    )
                }
                PMFormField(label = words.guestsLabel) {
                    PMNumberInput(
                        min = 1.0,
                        max = ExploreStore.MAX_GUESTS.toDouble(),
                        step = 1.0,
                        value = PMSome(state.guests.toDouble()),
                        onChange = { guests -> app.explore.setGuests((guests ?: 1.0).toInt()) },
                    )
                }
                PMButton(
                    label = AppWords.FILTERS,
                    icon = PMIconRole.Filter,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    count = filterCount.takeIf { it > 0 }?.let { PMButtonCount(value = it.toDouble(), label = "$it ${AppWords.FILTERS}") },
                    onClick = { filtersOpen = true },
                )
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
        // One column at every width. A Grid asks each cell for its intrinsic height, and a
        // Carousel cannot answer, so the cards cannot share a row. A wide window gets a wider
        // picture, so a card does not fill the screen.
        val wide = LocalConfiguration.current.screenWidthDp >= MEDIUM_WIDTH
        PMStack(gap = PMSpaceStep.S5) {
            // SearchPage draws its children while it loads, so the placeholders are the screen's.
            if (status == PMLoadStatus.Loading) {
                repeat(PLACEHOLDERS) { ResultPlaceholder() }
                return@PMStack
            }
            results.forEach { stay ->
                StayCard(
                    stay = stay,
                    aspectRatio = if (wide) WIDE_PICTURE else PICTURE,
                    price = "${Money.format(stay.pricePerNightGBP, currency)} ${words.perNight}",
                    onOpen = { app.router.open(Destination.StayDetail(stay.id)) },
                )
            }
        }
    }

    // The three filters a search can do without open from the Filters button, so a phone's
    // first screen keeps room for results.
    PMDrawer(
        open = filtersOpen,
        onOpenChange = { filtersOpen = it },
        title = AppWords.FILTERS,
        closeLabel = AppWords.CLOSE,
        footer = {
            PMButton(
                label = words.clearFilters,
                appearance = PMButtonAppearance.OutlineNeutral,
                disabled = !state.isFiltered,
                onClick = app.explore::clearFilters,
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMFormField(label = words.filterPrice) {
                PMSlider(
                    min = cheapest,
                    max = dearest,
                    step = 10.0,
                    showValue = true,
                    formatValue = { Money.format(it, currency) },
                    value = PMSliderValue.Single(state.maxPriceGBP ?: dearest),
                    // The top of the range is any price.
                    onChange = { value ->
                        val most = (value as? PMSliderValue.Single)?.value
                        app.explore.setMaxPrice(most?.takeIf { it < dearest })
                    },
                )
            }
            PMFormField(label = words.filterRating) {
                PMSelect(
                    emptyOption = AppWords.ANY_RATING,
                    options = ratingFloors.map {
                        PMSelectOptionEntry.Option(PMSelectOption(value = it.toString(), label = "$it ${AppWords.OR_MORE}"))
                    },
                    value = PMSome(state.minRating?.toString()),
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
    }
}

/** A stay's rating as the row every screen draws: the marks, then the number and the count. */
@Composable
fun StayRating(stay: Stay) {
    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
        PMRating(
            label = AppWords.RATING,
            readOnly = true,
            value = PMSome(stay.rating),
        )
        Paragraph("${stay.rating} (${stay.reviewCount} ${AppWords.REVIEWS})", tone = PMTextTone.Secondary)
    }
}

/** The stay's pictures as a carousel's slides. */
fun sceneSlides(stay: Stay, aspectRatio: Double = PICTURE): List<PMCarouselSlide> = stay.scenes.mapIndexed { index, scene ->
    PMCarouselSlide(
        id = "${stay.id}-$index",
        label = scene.subject,
        content = { PMImage(alt = Scenes.alt(stay, scene), src = Scenes.url(stay, index), aspectRatio = aspectRatio, fit = PMImageFit.Cover) },
    )
}

/**
 * One result. The card is not the link: a Card with an `href` lays its link over everything it
 * holds, which would take the carousel's swipes and buttons, so the stay opens from a Button.
 */
@Composable
private fun StayCard(stay: Stay, aspectRatio: Double, price: String, onOpen: () -> Unit) {
    PMCard {
        PMStack(gap = PMSpaceStep.S3) {
            PMCarousel(
                label = "${stay.name}: ${AppWords.PHOTOS}",
                previousLabel = AppWords.PREVIOUS_PHOTO,
                nextLabel = AppWords.NEXT_PHOTO,
                slides = sceneSlides(stay, aspectRatio),
            )
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Start, gap = PMSpaceStep.S3) {
                PMStack(gap = PMSpaceStep.S1) {
                    PMHeading(children = stay.name, level = PMHeadingLevel.Level3)
                    Paragraph("${stay.kind} in ${stay.city}, ${stay.country}", tone = PMTextTone.Secondary)
                }
                Paragraph(price)
            }
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center, gap = PMSpaceStep.S3, wrap = true) {
                StayRating(stay)
                PMButton(
                    label = AppWords.VIEW_STAY,
                    ariaLabel = "${stay.name}, ${stay.city}",
                    appearance = PMButtonAppearance.OutlineNeutral,
                    trailingIcon = PMIconRole.Forward,
                    onClick = onOpen,
                )
            }
        }
    }
}
