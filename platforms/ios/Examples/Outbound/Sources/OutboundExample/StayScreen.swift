// One stay, as a DetailPage: its pictures, which open in a Lightbox, its three
// tabs, and beside them its facts and where it is. Written by hand, because
// its amenities and its reviews are lists.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct StayScreen: View {
  @Environment(AppModel.self) private var app
  let stay: Stay
  let scenes: SceneLibrary

  private var words: Words.StayWords { app.words.stay }

  var body: some View {
    PMDetailPage(
      props: .init(
        loadStatus: app.shown(.ready), onRetry: { app.retry() },
        actions: AnyView(
          PMButton(
            props: .init(
              icon: .calendar, label: words.book,
              onClick: { app.router.open(.book(stay.id)) }))),
        aside: AnyView(
          UI.stack(gap: .s5) {
            UI.card { PMDescriptionList(props: .init(items: facts, orientation: .vertical)) }
            UI.card(title: words.mapLabel) { StayMap(stay: stay) }
          }),
        backLabel: app.words.tabs[0],
        children: AnyView(
          UI.stack(gap: .s5) {
            UI.stack(gap: .s3, align: .start) {
              StayPhotos(stay: stay, scenes: scenes)
              PMLightbox(
                props: .init(
                  images: zip(stay.scenes, scenes.pictures(of: stay)).map {
                    PMLightboxImage(src: $1, alt: SceneLibrary.alt($0, of: stay))
                  },
                  label: "\(stay.name) photos",
                  trigger: AnyView(
                    PMButton(
                      props: .init(
                        icon: .expand, label: "View photos", size: .sm,
                        appearance: .outlineNeutral)))))
            }
            PMTabs(
              props: .init(
                children: AnyView(panels),
                tabs: zip(["about", "amenities", "reviews"], words.tabs).map {
                  PMTabDescriptor(value: $0, label: $1)
                }))
          }),
        meta: AnyView(
          Group {
            StayRating(stay: stay)
            UI.text("\(stay.city), \(stay.country) · \(stay.kind)", tone: .secondary, size: .sm)
            UI.text(
              "\(app.money.text(stay.pricePerNightGBP)) \(app.words.explore.perNight)", size: .sm)
          }),
        onBack: { app.router.back() },
        title: stay.name))
  }

  private var facts: [PMDescriptionListItem] {
    let facts = words.facts
    return [
      (facts.checkIn, stay.checkIn), (facts.checkOut, stay.checkOut),
      (facts.sleeps, String(stay.sleeps)), (facts.host, stay.host),
      (facts.cancellation, stay.cancellation),
    ].map { PMDescriptionListItem(term: $0, detail: AnyView(Text(verbatim: $1))) }
  }

  @ViewBuilder
  private var panels: some View {
    PMTabs.Content(props: .init(children: AnyView(UI.text(stay.about)), value: "about"))
    PMTabs.Content(
      props: .init(
        children: AnyView(
          UI.inline(gap: .s2) {
            ForEach(stay.amenities, id: \.self) { amenity in
              PMBadge(props: .init(children: amenity, tone: .neutral))
            }
          }),
        value: "amenities"))
    PMTabs.Content(
      props: .init(
        children: AnyView(
          PMCommentThread(
            props: .init(
              children: AnyView(
                ForEach(stay.reviews, id: \.author) { review in
                  PMCommentThread.Comment(
                    props: .init(
                      author: review.author,
                      children: AnyView(
                        UI.stack(gap: .s2, align: .start) {
                          PMRating(
                            props: .init(
                              label: "Rating", readOnly: true, size: .sm,
                              value: .some(review.rating)))
                          UI.text(review.text)
                        }),
                      time: AnyView(
                        PMRelativeTime(
                          props: .init(
                            mode: .relative, value: Clock.iso(app.clock.day(-review.daysAgo)))))))
                }),
              label: words.tabs[2]))),
        value: "reviews"))
  }
}

/// Where a stay is. The platform's map draws tiles it fetches, and the app
/// uses no network, so the zone holds a drawn place mark and the coordinates
/// in the theme's colours.
struct StayMap: View {
  @Environment(\.pmTheme) private var theme
  let stay: Stay

  var body: some View {
    PMBespoke(
      props: .init(
        children: AnyView(
          UI.stack(gap: .s3) {
            ZStack {
              theme.colors.bgSubtle.color
              Canvas { context, size in
                // A street grid, drawn from the stay's coordinates so each place differs.
                let step = size.height / 4
                let shift = CGFloat(abs(stay.location.longitude).truncatingRemainder(dividingBy: 1))
                var lines = Path()
                var x = step * shift
                while x < size.width {
                  lines.move(to: CGPoint(x: x, y: 0))
                  lines.addLine(to: CGPoint(x: x, y: size.height))
                  x += step
                }
                var y = step / 2
                while y < size.height {
                  lines.move(to: CGPoint(x: 0, y: y))
                  lines.addLine(to: CGPoint(x: size.width, y: y))
                  y += step
                }
                context.stroke(lines, with: .color(theme.colors.borderDefault.color))
              }
              PMIcon(props: .init(name: .pinned, size: .lg))
                .foregroundStyle(theme.colors.accentText.color)
            }
            .aspectRatio(2, contentMode: .fit)
            .clipShape(.rect(cornerRadius: theme.radius.md))
            .accessibilityHidden(true)
            UI.text(
              "\(stay.city), \(stay.country) · \(Self.coordinates(stay.location))",
              tone: .secondary, size: .sm)
          }),
        reason:
          "The vocabulary has no map. MapKit's map fetches its tiles, and this app uses no network, so the zone draws a place mark from the theme."
      ))
  }

  /// "38.7118° N, 9.1305° W".
  static func coordinates(_ location: Stay.Location) -> String {
    let latitude = "\(abs(location.latitude).formatted())° \(location.latitude >= 0 ? "N" : "S")"
    let longitude = "\(abs(location.longitude).formatted())° \(location.longitude >= 0 ? "E" : "W")"
    return "\(latitude), \(longitude)"
  }
}
