// The welcome: what a person sees when they open Fennel before having an
// account. A phone app has no public site, so the site's home, features,
// pricing and questions are cut to one screen in the site's own words: the
// dashboard picture (it opens large), the five things Fennel does with their
// pictures, the four numbers, the quotes, the prices with the monthly and yearly
// switch, the questions, and the statement that Fennel is made up. Written by
// hand: a carousel of composed slides and a pricing table built from the
// catalogue's plans are more than a spec's bindings hold.

import PolymorphUI
import SwiftUI

struct WelcomeScreen: View {
  @Environment(AppModel.self) private var app
  @State private var enlarged = false

  var body: some View {
    let words = app.words.welcome
    let catalog = app.store.catalog
    PMDetailPage(
      loadStatus: .ready,
      title: words.title,
      media: {
        PMLightbox(
          images: [PMLightboxImage(src: "dashboard", alt: words.picture)]
            + catalog.features.map { feature in
              PMLightboxImage(src: feature.picture, alt: feature.title)
            },
          label: words.pictures, open: enlarged, onOpenChange: { enlarged = $0 }
        ) {
          PMImage(src: "dashboard", alt: words.picture, aspectRatio: 1.6, fit: .cover)
        }
      },
      meta: { PMText(size: .md, tone: .secondary) { Text(words.lede) } },
      actions: {
        PMButton(
          label: words.start, appearance: .solidAccent,
          onClick: {
            app.wanted = nil
            app.router.entry = [.signUp]
          })
        PMButton(
          label: words.signIn, appearance: .outlineNeutral,
          onClick: { app.router.entry = [.signIn] })
      }
    ) {
      PMStack(gap: .s8) {
        PMText(size: .sm, tone: .secondary) { Text(words.noCard) }
        features
        numbers
        quotes
        pricing
        questions
        closing
      }
    }
  }

  private var features: some View {
    let words = app.words.welcome
    return PMStack(gap: .s4) {
      PMHeading(words.how, level: .level2, size: .lg)
      PMText(tone: .secondary) { Text(words.howLede) }
      PMCarousel(
        slides: app.store.catalog.features.map { feature in
          PMCarouselSlide(
            id: feature.id, label: feature.name,
            content: AnyView(
              PMCard(title: feature.title, headingLevel: .headingLevel3) {
                PMStack(gap: .s3) {
                  PMImage(src: feature.picture, alt: feature.title, aspectRatio: 1.6, fit: .cover)
                  PMText(tone: .secondary) { Text(feature.body) }
                  PMList(label: feature.name) {
                    ForEach(feature.points, id: \.self) { point in
                      PMList.Item(title: point, leading: { PMIcon(name: .confirm) })
                    }
                  }
                }
              }))
        },
        label: words.features, previousLabel: words.previous, nextLabel: words.next)
    }
  }

  private var numbers: some View {
    let words = app.words.welcome
    return PMStack(gap: .s4) {
      PMHeading(words.numbers, level: .level2, size: .lg)
      PMGrid(columns: .columns2, gap: .s4) {
        ForEach(app.store.catalog.numbers, id: \.label) { number in
          PMStat(label: number.label, value: number.value, description: number.description)
        }
      }
      PMText(size: .sm, tone: .secondary) { Text(words.numbersNote) }
    }
  }

  private var quotes: some View {
    let words = app.words.welcome
    return PMStack(gap: .s4) {
      PMHeading(words.quotes, level: .level2, size: .lg)
      PMCarousel(
        slides: app.store.catalog.quotes.map { quote in
          PMCarouselSlide(
            id: quote.id, label: quote.person,
            content: AnyView(PMTestimonial(quote: quote.text, name: quote.person, role: quote.role)))
        },
        label: words.quotes, previousLabel: words.previous, nextLabel: words.next)
    }
  }

  private var pricing: some View {
    let words = app.words.welcome
    let store = app.store
    let period = store.state.period
    return PMStack(gap: .s4) {
      PMHeading(words.pricing, level: .level2, size: .lg)
      PMText(tone: .secondary) { Text(words.pricingLede) }
      PMSegmentedControl(
        options: [
          PMSegmentedControlOption(value: Period.monthly.rawValue, label: words.monthly),
          PMSegmentedControlOption(value: Period.yearly.rawValue, label: words.yearly),
        ],
        label: words.periodLabel, value: period.rawValue,
        onChange: { value in
          if let period = Period(rawValue: value) { store.state.period = period }
        })
      PMPricingTable(
        plans: store.catalog.plans.map { plan in
          let price = Billing.monthlyPrice(plan, period)
          return PMPricingPlan(
            id: plan.id.rawValue, name: plan.name,
            price: price == 0 ? words.free : Format.money(price, .EUR, whole: true),
            period: price == 0 ? words.forever : words.perMonth,
            description: plan.id == .free
              ? words.planFor[plan.id]
              : "\(words.planFor[plan.id] ?? "") \(period == .yearly ? words.billedYearly(Format.money(Billing.charge(plan, .yearly), .EUR, whole: true)) : words.billedMonthly).",
            features: (words.planPoints[plan.id] ?? []).map { PMPricingFeature(label: $0) },
            action: PMPricingAction(
              label: words.planAction[plan.id] ?? words.start,
              onSelect: {
                app.wanted = plan.id
                app.router.entry = [.signUp]
              }),
            featured: plan.id == .solo, badge: plan.id == .solo ? words.popular : nil)
        },
        label: words.plans, headingLevel: .headingLevel3, excludedLabel: words.notIncluded)
    }
  }

  private var questions: some View {
    let words = app.words.welcome
    return PMStack(gap: .s4) {
      PMHeading(words.faq, level: .level2, size: .lg)
      PMAccordion(
        items: app.store.catalog.faqs.map { faq in
          PMAccordionItem(
            value: faq.id, label: faq.question,
            content: AnyView(PMText(tone: .secondary) { Text(faq.answer) }))
        }, collapsible: true, headingLevel: .headingLevel3)
    }
  }

  private var closing: some View {
    let words = app.words.welcome
    return PMStack(gap: .s4) {
      PMCard(title: words.close, headingLevel: .headingLevel2, description: words.closeBody) {
        PMButton(
          label: words.makeAccount, appearance: .solidAccent,
          onClick: {
            app.wanted = nil
            app.router.entry = [.signUp]
          })
      }
      PMText(size: .sm, tone: .secondary) { Text(words.madeUp) }
      PMText(size: .sm, tone: .secondary) { Text(words.rights) }
    }
  }
}
