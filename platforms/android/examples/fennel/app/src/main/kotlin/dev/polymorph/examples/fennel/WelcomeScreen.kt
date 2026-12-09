// The welcome: what a person sees when the app opens signed out. It is the web
// site's home and pricing pages said once on a phone: what Fennel does, the
// product's picture (it opens large), the five features, the numbers, the quotes,
// the prices with the monthly and yearly switch, the questions, and the statement
// that Fennel is made up. Choosing a plan carries it into sign-up.

package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAccordion
import dev.polymorph.ui.PMAccordionItem
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCarousel
import dev.polymorph.ui.PMCarouselSlide
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIcon
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMLightbox
import dev.polymorph.ui.PMLightboxImage
import dev.polymorph.ui.PMLightboxMessages
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMPricingAction
import dev.polymorph.ui.PMPricingFeature
import dev.polymorph.ui.PMPricingPlan
import dev.polymorph.ui.PMPricingTable
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStat
import dev.polymorph.ui.PMTestimonial
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

/** The pictures the welcome can open large: the product first, then each feature's. */
private fun lightboxImages(content: Content): List<PMLightboxImage> =
    (listOf("dashboard") + content.features.map { it.picture }).map { PMLightboxImage(Pictures.art(it), Pictures.ALT[it].orEmpty()) }

@Composable
fun WelcomeRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val content = app.store.content
    var picture by rememberSaveable { mutableDoubleStateOf(0.0) }
    var lightbox by rememberSaveable { mutableStateOf(false) }
    var feature by rememberSaveable { mutableDoubleStateOf(0.0) }
    var quote by rememberSaveable { mutableDoubleStateOf(0.0) }
    val period = state.period
    val images = lightboxImages(content)
    val start = { plan: PlanId? ->
        app.wanted.value = plan
        app.router.enter(Entry.SignUp)
    }
    PMDetailPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Welcome.TITLE,
        meta = { PMText(Words.Welcome.LEDE, tone = PMTextTone.Secondary) },
        media = {
            PMImage(
                src = Pictures.art("dashboard"),
                alt = Words.Welcome.PICTURE_ALT,
                aspectRatio = Pictures.RATIO,
                fit = PMImageFit.Cover,
                onClick = {
                    picture = 0.0
                    lightbox = true
                },
            )
        },
        actions = {
            PMButton(label = Words.Welcome.START, appearance = PMButtonAppearance.SolidAccent, onClick = { start(null) })
            PMButton(label = Words.Welcome.SIGN_IN, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Signin, onClick = { app.router.enter(Entry.SignIn) })
        },
    ) {
        PMStack(gap = PMSpaceStep.S8) {
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(Words.Welcome.FEATURES, level = PMHeadingLevel.Level2)
                PMCarousel(
                    label = Words.Welcome.FEATURES_LABEL,
                    previousLabel = Words.Welcome.PREVIOUS,
                    nextLabel = Words.Welcome.NEXT,
                    index = feature,
                    onIndexChange = { feature = it },
                    slides = content.features.mapIndexed { index, item ->
                        PMCarouselSlide(id = item.id, label = item.name) {
                            FeatureCard(item) {
                                picture = index + 1.0
                                lightbox = true
                            }
                        }
                    },
                )
            }
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(Words.Welcome.NUMBERS, level = PMHeadingLevel.Level2)
                PMStack(gap = PMSpaceStep.S3) {
                    content.figures.forEach { PMStat(label = it.label, value = it.value, description = it.description) }
                }
            }
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(Words.Welcome.QUOTES, level = PMHeadingLevel.Level2)
                PMCarousel(
                    label = Words.Welcome.QUOTES,
                    index = quote,
                    onIndexChange = { quote = it },
                    slides = content.quotes.map { item ->
                        PMCarouselSlide(id = item.id, label = item.person) {
                            PMTestimonial(quote = item.text, name = item.person, role = item.role)
                        }
                    },
                )
            }
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(Words.Welcome.PRICES, level = PMHeadingLevel.Level2)
                PMText(Words.Welcome.PRICES_LEDE, tone = PMTextTone.Secondary)
                PMInline {
                    PMSegmentedControl(
                        label = Words.Welcome.PERIOD,
                        value = period.id,
                        onChange = { value -> Period.of(value)?.let(app.store::setPeriod) },
                        options = listOf(
                            PMSegmentedControlOption(Period.Monthly.id, Words.Welcome.MONTHLY),
                            PMSegmentedControlOption(Period.Yearly.id, Words.Welcome.YEARLY),
                        ),
                    )
                }
                PMPricingTable(
                    label = Words.Welcome.PLANS_LABEL,
                    excludedLabel = Words.Welcome.EXCLUDED,
                    headingLevel = dev.polymorph.ui.PMPricingTableHeadingLevel.HeadingLevel3,
                    plans = pricingPlans(content, period) { start(it) },
                )
            }
            PMStack(gap = PMSpaceStep.S4) {
                PMHeading(Words.Welcome.QUESTIONS, level = PMHeadingLevel.Level2)
                PMAccordion(
                    collapsible = true,
                    items = content.faqs.map { faq ->
                        PMAccordionItem(value = faq.id, label = faq.question, content = { PMText(faq.answer) })
                    },
                )
            }
            PMText(Words.Welcome.MADE_UP, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
        }
    }
    PMLightbox(
        images = images,
        label = Words.Welcome.FEATURES_LABEL,
        index = picture,
        onIndexChange = { picture = it },
        open = lightbox,
        onOpenChange = { lightbox = it },
        messages = PMLightboxMessages(
            close = Words.Lightbox.CLOSE,
            previous = Words.Lightbox.PREVIOUS,
            next = Words.Lightbox.NEXT,
            position = { position, count -> Words.Lightbox.position(position.toInt(), count.toInt()) },
        ),
    )
}

/** One feature: its picture, which opens large, its title and words, and what it includes. */
@Composable
private fun FeatureCard(feature: Feature, onPicture: () -> Unit) {
    PMCard(
        title = feature.title,
        headingLevel = dev.polymorph.ui.PMCardHeadingLevel.HeadingLevel3,
        media = {
            PMImage(
                src = Pictures.art(feature.picture),
                alt = Pictures.ALT[feature.picture].orEmpty(),
                aspectRatio = Pictures.RATIO,
                fit = PMImageFit.Cover,
                onClick = onPicture,
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            PMText(feature.body, tone = PMTextTone.Secondary)
            PMStack(gap = PMSpaceStep.S2) {
                feature.points.forEach { point ->
                    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Start) {
                        PMIcon(name = PMIconRole.Confirm, size = PMControlSize.Sm)
                        PMText(point, size = PMTextSize.Sm)
                    }
                }
            }
        }
    }
}

/** The three plans as the pricing table draws them, priced for the period, each starting sign-up or a change. */
fun pricingPlans(content: Content, period: Period, current: PlanId? = null, action: ((PlanId) -> String?)? = null, onChoose: (PlanId) -> Unit): List<PMPricingPlan> =
    content.plans.map { plan ->
        val free = plan.monthly == 0.0
        PMPricingPlan(
            id = plan.id.id,
            name = plan.name,
            price = Money.price(Billing.monthlyPrice(plan, period)),
            period = if (free) Words.Welcome.FREE_PERIOD else Words.Welcome.perMonth(period == Period.Yearly),
            description = Words.Setup.DESCRIBE[plan.id],
            features = listOf(
                PMPricingFeature(plan.invoiceLimit?.let(Words.Welcome::limit) ?: Words.Welcome.NO_LIMIT, included = true),
                PMPricingFeature(if (plan.seats == 1) Words.Welcome.SEATS_ONE else Words.Welcome.seats(plan.seats), included = true),
            ) + featureRows(content, plan.id),
            featured = plan.id == PlanId.Solo,
            badge = when {
                current == plan.id -> Words.Plans.YOURS
                current == null && plan.id == PlanId.Solo -> Words.Welcome.POPULAR
                else -> null
            },
            action = (if (action == null) Words.Welcome.choose(plan.name) else action(plan.id))?.let { label -> PMPricingAction(label = label, onSelect = { onChoose(plan.id) }) },
        )
    }

/** The comparison's yes-or-no rows a plan card lists: what Solo adds over Starter, and Studio over Solo. */
private fun featureRows(content: Content, plan: PlanId): List<PMPricingFeature> {
    val rows = content.comparison.flatMap { it.rows }.filter { row -> row.cells.values.all { it.text == null } }
    val telling = rows.filter { row -> row.cells.getValue(PlanId.Free).included != row.cells.getValue(PlanId.Studio).included }.take(5)
    return telling.map { row -> PMPricingFeature(row.feature, included = row.cells.getValue(plan).included) }
}
