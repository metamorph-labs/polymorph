// One stay: its pictures first, which open in a Lightbox, then its name, its
// rating and place, what a night costs and the way to book, then its three
// tabs, its facts and where it is. Written by hand, because its amenities and
// its reviews are lists. It is composed from the layout members and not from
// DetailPage. Under the system's bar, which gives the way back and the edge
// swipe, a DetailPage would take no `backLabel` and draw no way back.

import PolymorphTokens
import PolymorphUI
import SwiftUI

struct StayScreen: View {
  @Environment(AppModel.self) private var app
  let stay: Stay
  let scenes: SceneLibrary
  @State private var viewing = false
  @State private var picture = 0

  private var words: Words.StayWords { app.words.stay }

  var body: some View {
    ScrollView {
      // The page's insets: the screen is composed from the layout members, not a page archetype.
      PMStack(px: .s6, py: .s5) {
        PMStack(gap: .s6) {
          switch app.shown(.ready) {
          case .loading:
            PMSkeleton(shape: .rect, aspectRatio: StayPhotos.ratio, label: stay.name)
            PMSkeleton(shape: .text, textStep: .textStep2xl, width: .twoThirds)
            PMSkeleton(shape: .text, width: .full)
            PMSkeleton(shape: .text, width: .threeQuarters)
          case .failed(let message):
            // As a page archetype draws its failed state.
            PMAlert(
              message, tone: .danger,
              action: {
                PMButton(
                  label: "Try again", appearance: .softDanger, size: .sm, onClick: { app.retry() })
              })
          case .ready, .empty:
            PMGrid(
              props: .init(
                columns: .columns2,
                gap: .s6,
                children: AnyView(
                  Group {
                    PMStack(gap: .s6) {
                      lead
                      PMTabs(
                        props: .init(
                          tabs: zip(["about", "amenities", "reviews"], words.tabs).map {
                            PMTabDescriptor(value: $0, label: $1)
                          },
                          children: AnyView(panels)))
                    }
                    PMStack(gap: .s5) {
                      PMCard {
                        PMDescriptionList(props: .init(items: facts, orientation: .vertical))
                      }
                      PMCard(title: words.mapLabel) { StayMap(stay: stay) }
                    }
                  })))
          }
        }
      }
    }
  }

  /// The pictures, the name and what leads to a booking.
  @ViewBuilder
  private var lead: some View {
    let pictures = scenes.pictures(of: stay)
    PMStack(gap: .s4) {
      // A press on a picture opens it in the Lightbox.
      StayPhotos(
        stay: stay, scenes: scenes,
        onPress: { index in
          picture = index
          viewing = true
        })
      PMLightbox(
        images: pictures.map { PMLightboxImage(src: $0.src, alt: $0.alt) },
        label: "\(stay.name) photos", index: Double(picture),
        onIndexChange: { picture = Int($0) }, open: viewing, onOpenChange: { viewing = $0 })
      PMPageHeader(title: stay.name, description: stay.where)
      StayRating(stay: stay)
      PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
        PMStat(
          label: app.words.explore.perNight, value: app.money.text(stay.pricePerNightGBP),
          numeric: true)
        PMButton(
          label: words.book, size: .lg, icon: .calendar,
          onClick: { app.router.open(.book(stay.id)) })
      }
    }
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
    PMTabs.Content(props: .init(value: "about", children: AnyView(PMText(stay.about))))
    PMTabs.Content(
      props: .init(
        value: "amenities",
        children: AnyView(
          PMInline(gap: .s2, align: .center, wrap: true) {
            ForEach(stay.amenities, id: \.self) { amenity in
              PMBadge(props: .init(tone: .neutral, children: amenity))
            }
          })))
    PMTabs.Content(
      props: .init(
        value: "reviews",
        children: AnyView(
          PMCommentThread(
            props: .init(
              label: words.tabs[2],
              children: AnyView(
                ForEach(stay.reviews, id: \.author) { review in
                  PMCommentThread.Comment(
                    props: .init(
                      author: review.author,
                      time: AnyView(
                        PMRelativeTime(
                          props: .init(
                            value: app.clock.isoDay(app.clock.day(-review.daysAgo)), format: .long,
                            mode: .relative))),
                      children: AnyView(
                        PMStack(gap: .s2, align: .start) {
                          PMRating(
                            props: .init(
                              label: "Rating", value: review.rating, readOnly: true,
                              size: .sm))
                          PMText(review.text)
                        })))
                }))))))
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
        reason:
          "The vocabulary has no map. MapKit's map fetches its tiles, and this app uses no network, so the zone draws a place mark from the theme.",
        children: AnyView(
          PMStack(gap: .s3) {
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
            PMText(
              "\(stay.city), \(stay.country) · \(Self.coordinates(stay.location))", size: .sm,
              tone: .secondary)
          })
      ))
  }

  /// "38.7118° N, 9.1305° W".
  static func coordinates(_ location: Stay.Location) -> String {
    let latitude = "\(abs(location.latitude).formatted())° \(location.latitude >= 0 ? "N" : "S")"
    let longitude = "\(abs(location.longitude).formatted())° \(location.longitude >= 0 ? "E" : "W")"
    return "\(latitude), \(longitude)"
  }
}
