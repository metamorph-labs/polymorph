// Home: the studio at a glance, as a Dashboard. Four numbers, the newest
// pictures in a Carousel and what the team did lately in a Timeline that
// pages back, then the next release with its Countdown, the episodes in the
// works with their checklists, and the room the added files take.

import PolymorphUI
import SwiftUI

struct HomeScreen: View {
  @Environment(AppModel.self) private var app
  @State private var refresh = false
  /// How many entries of the activity are shown.
  @State private var shownActs = 8

  var body: some View {
    let words = Words.Home.self
    let empty = app.forced == .empty
    let live = empty ? [] : app.live
    let episodes = empty ? [] : app.episodes
    let published = episodes.filter { $0.state == .published }
    let making = episodes.filter { $0.state != .published }.sorted { $0.number < $1.number }
    let scheduled = making.filter { $0.state == .scheduled }
    let natural: PMLoadStatus = live.isEmpty && episodes.isEmpty ? .empty : .ready
    PMDashboard(
      loadStatus: app.shown("home", natural),
      onRetry: { app.retry() },
      title: words.title(app.person?.firstName ?? ""),
      primary: {
        PMDashboard.Panel(title: words.recent) { recent(live) }
        PMDashboard.Panel(title: words.activity) { activity(empty ? [] : app.activity) }
      },
      description: words.description,
      actions: {
        PMInline(gap: .s3, wrap: true) {
          PMButton(
            label: words.add, icon: .upload, onClick: { app.router.sheet = .add(album: nil) })
          PMButton(
            label: words.newEpisode, appearance: .outlineNeutral, icon: .add,
            onClick: { app.router.sheet = .newEpisode })
        }
      },
      onRefresh: { refreshing($refresh, app) },
      refreshing: refresh,
      stats: [
        PMStatProps(
          label: words.pictures, value: Format.count(live.count), numeric: true, icon: .folder,
          description: words.picturesAbout(live.filter(\.starred).count)),
        PMStatProps(
          label: words.albums, value: Format.count(empty ? 0 : app.albums.count), numeric: true,
          icon: .duplicate, description: words.albumsAbout(live.filter { $0.albumId == nil }.count)),
        PMStatProps(
          label: words.published, value: Format.count(published.count), numeric: true,
          icon: .volume,
          description: words.publishedAbout(Format.count(published.reduce(0) { $0 + $1.plays }))),
        PMStatProps(
          label: words.works, value: Format.count(making.count), numeric: true, icon: .edit,
          description: words.worksAbout(scheduled.count)),
      ],
      secondary: {
        PMDashboard.Panel(title: words.next) { next(episodes) }
        PMDashboard.Panel(title: words.works) { works(making) }
        PMDashboard.Panel(title: words.storage) { storage }
      }
    )
    .task { await app.visit("home") }
  }

  // MARK: Panels

  @ViewBuilder
  private func recent(_ live: [Picture]) -> some View {
    let words = Words.Home.self
    let newest = Array(live.sorted { $0.addedAt > $1.addedAt }.prefix(8))
    if newest.isEmpty {
      PMEmptyState(
        title: words.recentEmptyTitle, icon: .upload, headingLevel: .headingLevel3,
        description: words.recentEmptyBody,
        action: {
          PMButton(
            label: words.add, appearance: .softAccent, icon: .upload,
            onClick: { app.router.sheet = .add(album: nil) })
        })
    } else {
      PMStack(gap: .s3) {
        PMCarousel(
          slides: newest.map { picture in
            PMCarouselSlide(
              id: picture.id, label: picture.name,
              content: AnyView(
                PMStack(gap: .s2) {
                  PMImage(
                    src: app.src(picture), alt: picture.alt, aspectRatio: 16.0 / 9, fit: .cover,
                    onClick: { app.router.open(.photo(picture.id)) })
                  PMText(picture.name)
                  PMText(app.name(picture.addedBy), size: .sm, tone: .secondary)
                }))
          },
          label: words.recentLabel, previousLabel: words.newer, nextLabel: words.older)
        PMButton(
          label: words.allPictures, appearance: .ghostAccent, trailingIcon: .forward,
          onClick: { app.router.show(.library) })
      }
    }
  }

  @ViewBuilder
  private func activity(_ acts: [Activity]) -> some View {
    let words = Words.Home.self
    if acts.isEmpty {
      PMEmptyState(
        title: words.activityEmptyTitle, icon: .time, headingLevel: .headingLevel3,
        description: words.activityEmptyBody)
    } else {
      PMStack(gap: .s4) {
        PMTimeline(
          events: acts.prefix(shownActs).map { act in
            PMTimelineEvent(
              title: words.line(app.name(act.by), words.verbs[act.verb] ?? "", act.subject),
              time: Format.dayTime(act.at), href: act.href)
          },
          label: words.activityLabel, onNavigate: { app.router.go($0) })
        if shownActs < acts.count {
          PMButton(
            label: words.earlier, appearance: .outlineNeutral, trailingIcon: .down,
            onClick: { shownActs += 8 })
        }
      }
    }
  }

  @ViewBuilder
  private func next(_ episodes: [Episode]) -> some View {
    let words = Words.Home.self
    if let next = Show.next(episodes, now: app.now), let when = next.publishAt {
      PMStack(gap: .s3, align: .start) {
        PMButton(
          label: Words.Photo.episode(next.number, next.title), appearance: .ghostAccent,
          trailingIcon: .forward, onClick: { app.router.open(.episode(next.id, part: .release)) })
        PMCountdown(
          until: Format.iso(when), label: words.countdown, largestUnit: .day,
          onEnd: { app.arrive(next.id) })
        PMText(words.goesOut(Format.dayTime(when)), size: .sm, tone: .secondary)
      }
    } else {
      PMStack(gap: .s3, align: .start) {
        PMText(words.noneScheduled, tone: .secondary)
        PMButton(
          label: words.seeDrafts, appearance: .ghostAccent, trailingIcon: .forward,
          onClick: {
            app.episodeState = EpisodeState.draft.rawValue
            app.router.show(.episodes)
          })
      }
    }
  }

  @ViewBuilder
  private func works(_ making: [Episode]) -> some View {
    let words = Words.Home.self
    if making.isEmpty {
      PMText(words.allOut, tone: .secondary)
    } else {
      PMList(label: words.worksLabel) {
        ForEach(making) { episode in
          PMList.Item(
            title: episode.title,
            description: Words.Photo.episode(
              episode.number,
              episode.state == .scheduled && episode.publishAt != nil
                ? words.goesOut(Format.dayTime(episode.publishAt!)) : words.works),
            onSelect: { app.router.open(.episode(episode.id, part: .release)) },
            trailing: {
              PMProgress(
                value: Show.progress(episode), label: words.ready(episode.title), shape: .ring,
                size: .sm)
            })
        }
      }
    }
  }

  private var storage: some View {
    let words = Words.Home.self
    let held = app.keptBytes
    return PMStack(gap: .s3, align: .start) {
      PMMeter(
        label: words.storageLabel, value: Double(held), max: Double(allowance),
        warning: Double(allowance) * 0.7, danger: Double(allowance) * 0.9,
        valueText: words.storageValue(Format.bytes(held), Format.bytes(allowance)))
      PMText(words.storageAbout, size: .sm, tone: .secondary)
      PMButton(
        label: words.manage, appearance: .ghostAccent, trailingIcon: .forward,
        onClick: { app.router.show(.settings) })
    }
  }
}
