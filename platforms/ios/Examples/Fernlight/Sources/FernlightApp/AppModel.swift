// The app's state: who is signed in, the studio as people have changed it,
// each account's preferences, the look, and the one change that can be undone.
// Every change goes through a method here, which logs it to the studio's
// activity where the web does, says so in a Toast, offers Undo where the web
// does, and writes the session file a moment later, as the web app's
// `state/store.tsx` does.

import Foundation
import Observation
import PolymorphTokens
import PolymorphUI
import SwiftUI

/// The mode the person chose in Settings.
enum Mode: String, CaseIterable, Codable, Sendable {
  case system, light, dark
}

/// A toast the app is showing. A new `id` shows the card again.
struct Flash: Hashable, Sendable {
  enum Tone: Sendable { case success, info, warning }

  var id: Int
  var title: String
  var tone: Tone
  /// Whether the card offers Undo.
  var undoable: Bool
}

/// Everything a session keeps across a relaunch.
struct Session: Codable, Sendable {
  var me: String?
  var people: [Person]
  var pictures: [Picture]
  var albums: [Album]
  var episodes: [Episode]
  var accounts: [Account]
  var activity: [Activity]
  var pairing: String
  var mode: Mode
}

/// Where a session is kept between launches.
struct SessionFile: Sendable {
  let url: URL

  /// `fernlight-session.json` in the app's Application Support folder.
  static var standard: SessionFile {
    let folder =
      (try? FileManager.default.url(
        for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true))
      ?? FileManager.default.temporaryDirectory
    return SessionFile(url: folder.appendingPathComponent("fernlight-session.json"))
  }

  func read() -> Session? {
    guard let data = try? Data(contentsOf: url) else { return nil }
    return try? JSONDecoder().decode(Session.self, from: data)
  }

  func write(_ session: Session) {
    guard let data = try? JSONEncoder().encode(session) else { return }
    try? data.write(to: url, options: .atomic)
  }

  func remove() {
    try? FileManager.default.removeItem(at: url)
  }
}

/// The room the demo allows the files it keeps, as the web does.
let allowance = 200_000_000

@MainActor @Observable
final class AppModel {
  let seed: Seed
  let media: Media
  let router = Router()
  private let file: SessionFile?
  /// How long simulated work takes. A test passes zero.
  let pace: Duration
  /// The moment it is. A test fixes it.
  let clock: @Sendable () -> Date

  // MARK: The session

  private(set) var me: String?
  private(set) var people: [Person]
  private(set) var pictures: [Picture]
  private(set) var albums: [Album]
  private(set) var episodes: [Episode]
  private(set) var accounts: [Account]
  /// Newest first.
  private(set) var activity: [Activity]
  /// The pairing worn, as its theme's `system_palette`.
  var pairing = AppModel.key(.pop_orchid) { didSet { save() } }
  var mode: Mode = .system { didSet { save() } }

  // MARK: What this launch shows

  /// What the library is asked for, kept while the person moves between tabs.
  var query = Query()
  var libraryPage = 1
  /// The episodes' search, state and order.
  var episodeText = ""
  var episodeState = "all"
  var episodeSort = "newest"

  private(set) var flash: Flash?
  private var undoPoint: (pictures: [Picture], albums: [Album], episodes: [Episode])?
  /// A load state every data screen shows in place of its own. A launch sets
  /// it; the failed state's retry clears it.
  var forced: PMLoadStatus?
  /// The screens that have finished their first load in this launch.
  private(set) var visited: Set<String> = []
  /// The seeded failures that have already happened in this launch.
  private(set) var retried: Set<String> = []
  private var saving: Task<Void, Never>?
  private var counter = 0

  init(
    seed data: Data, file: SessionFile? = nil, media: Media = .standard,
    clock: @escaping @Sendable () -> Date = { Date() }, pace: Duration = .milliseconds(800)
  ) {
    let seed: Seed
    do {
      seed = try Seed.decode(data, now: clock())
    } catch {
      fatalError("data.json does not decode as Fernlight's seed: \(error)")
    }
    self.seed = seed
    self.file = file
    self.media = media
    self.clock = clock
    self.pace = pace
    people = seed.people
    pictures = seed.pictures
    albums = seed.albums
    episodes = seed.episodes
    accounts = seed.accounts
    activity = seed.activity
    if let session = file?.read() { restore(session) }
  }

  private func restore(_ session: Session) {
    me = session.me
    people = session.people
    pictures = session.pictures
    albums = session.albums
    episodes = session.episodes
    accounts = session.accounts
    activity = session.activity
    pairing = session.pairing
    mode = session.mode
  }

  var now: Date { clock() }

  var session: Session {
    Session(
      me: me, people: people, pictures: pictures, albums: albums, episodes: episodes,
      accounts: accounts, activity: activity, pairing: pairing, mode: mode)
  }

  /// Writes the session a moment after the last change, so a run of edits is one write.
  private func save() {
    guard let file else { return }
    saving?.cancel()
    saving = Task { [weak self] in
      try? await Task.sleep(for: .milliseconds(300))
      guard !Task.isCancelled, let self else { return }
      file.write(self.session)
    }
  }

  /// Writes the session now, as the app leaves the foreground.
  func saveNow() {
    saving?.cancel()
    file?.write(session)
  }

  // MARK: The theme

  static func key(_ theme: PMTheme) -> String { "\(theme.system)_\(theme.palette)" }

  var theme: PMTheme {
    PMTheme.catalogue.first { Self.key($0) == pairing } ?? .pop_orchid
  }

  /// The mode handed to SwiftUI: the person's choice, else the pairing's own.
  var colorScheme: ColorScheme? {
    switch mode {
    case .system: theme.preferredColorScheme
    case .light: .light
    case .dark: .dark
    }
  }

  // MARK: Lookups

  var account: Account {
    accounts.first { $0.personId == me }
      ?? Account(personId: me ?? "", preferences: seed.preferences)
  }

  var prefs: Preferences { account.preferences }
  var meId: String { me ?? "" }
  var person: Person? { person(me) }

  func person(_ id: String?) -> Person? { id.flatMap { id in people.first { $0.id == id } } }
  func picture(_ id: String?) -> Picture? { id.flatMap { id in pictures.first { $0.id == id } } }
  func album(_ id: String?) -> Album? { id.flatMap { id in albums.first { $0.id == id } } }
  func episode(_ id: String?) -> Episode? { id.flatMap { id in episodes.first { $0.id == id } } }
  /// A person's name, or the words for someone who has left.
  func name(_ id: String?) -> String { person(id)?.name ?? Words.someone }
  func firstName(_ id: String?) -> String { person(id)?.firstName ?? Words.someone }

  /// The pictures that are not in Recently deleted.
  var live: [Picture] { pictures.filter { !$0.isDeleted } }

  /// An album's live pictures, newest first.
  func pictures(in albumId: String) -> [Picture] {
    live.filter { $0.albumId == albumId }.sorted { $0.addedAt > $1.addedAt }
  }

  /// The pictures the library's query holds, in its order.
  var found: [Picture] { Library.find(pictures, query) }

  /// What Image is given for a picture as it is now.
  func src(_ picture: Picture?) -> String {
    picture.map { media.src(of: $0.current) } ?? ""
  }

  /// The bytes of the files kept for the studio: added and edited pictures, and recordings.
  var keptBytes: Int {
    let added = pictures.reduce(0) { sum, picture in
      sum
        + picture.versions.reduce(0) { held, version in
          if case .blob = version.source { return held + version.bytes }
          return held
        }
    }
    let takes = episodes.reduce(0) { sum, episode in
      sum
        + episode.takes.reduce(0) { held, take in
          if case .blob(_, _, let bytes) = take.sound { return held + bytes }
          return held
        }
    }
    return added + takes
  }

  // MARK: Loading

  /// The state a data screen shows: the forced one while a launch holds one,
  /// loading until its first load in this launch ends, else its own.
  func shown(_ key: String, _ natural: PMLoadStatus) -> PMLoadStatus {
    if let forced { return forced }
    return visited.contains(key) ? natural : .loading
  }

  /// A screen's first load: a moment's wait, as a request would take.
  func visit(_ key: String) async {
    guard !visited.contains(key) else { return }
    if pace > .zero { try? await Task.sleep(for: pace) }
    visited.insert(key)
  }

  /// A pull to refresh: the same wait, under what is shown.
  func refresh() async {
    if pace > .zero { try? await Task.sleep(for: pace) }
  }

  /// What a held failed screen's retry does.
  func retry() {
    forced = nil
  }

  /// Whether an episode's seeded failure is still to happen in this launch.
  func failsFirst(_ id: String) -> Bool {
    id == seed.flakyEpisode && !retried.contains(id)
  }

  /// The seeded failure has happened.
  func failed(_ id: String) {
    retried.insert(id)
  }

  // MARK: The toast and undo

  func say(_ title: String, tone: Flash.Tone = .success, undoable: Bool = false) {
    counter += 1
    flash = Flash(id: counter, title: title, tone: tone, undoable: undoable)
  }

  func dismissFlash() {
    flash = nil
  }

  private func remember() {
    undoPoint = (pictures, albums, episodes)
  }

  var canUndo: Bool { undoPoint != nil }

  /// Puts the library, the albums and the show back as they were before the last change.
  func undo() {
    guard let point = undoPoint else { return }
    pictures = point.pictures
    albums = point.albums
    episodes = point.episodes
    undoPoint = nil
    save()
    say(Words.Toasts.undone, tone: .info)
  }

  // MARK: Activity

  private func log(_ verb: Verb, _ subject: String, _ href: String?) {
    counter += 1
    let entry = Activity(
      id: "\(verb.rawValue):\(Int(now.timeIntervalSince1970)):\(counter)", at: now, by: meId,
      verb: verb, subject: subject, href: href)
    activity = Array(([entry] + activity).prefix(200))
  }

  /// What a group of pictures is called in the activity: the one's name, or how many.
  private func subject(_ ids: [String]) -> String {
    if ids.count == 1, let first = picture(ids.first) { return first.name }
    return "\(ids.count) pictures"
  }

  private func href(_ ids: [String]) -> String {
    ids.count == 1 ? "/photos/\(ids[0])" : "/library"
  }

  // MARK: Signing in and out

  func signIn(_ id: String) {
    me = id
    undoPoint = nil
    flash = nil
    router.reset(to: .home)
    save()
  }

  func signOut() {
    me = nil
    undoPoint = nil
    router.reset(to: .home)
    saveNow()
    say(Words.SignIn.signedOut, tone: .info)
  }

  /// Puts the studio back as the demo started and removes every added file.
  /// The person stays signed in; the look stays.
  func reset() {
    people = seed.people
    pictures = seed.pictures
    albums = seed.albums
    episodes = seed.episodes
    accounts = seed.accounts
    activity = seed.activity
    undoPoint = nil
    retried = []
    query = Query()
    libraryPage = 1
    media.clear()
    router.reset(to: router.tab)
    save()
    say(Words.Settings.resetDone)
  }

  /// Removes the files the person added and the pictures and takes that held them.
  func clearAdded() {
    pictures = pictures.compactMap { picture in
      var kept = picture
      kept.versions = picture.versions.filter {
        if case .blob = $0.source { return false }
        return true
      }
      return kept.versions.isEmpty ? nil : kept
    }
    episodes = episodes.map { episode in
      var kept = episode
      kept.takes = episode.takes.filter {
        if case .blob = $0.sound { return false }
        return true
      }
      if kept.audio == nil { kept.audioTakeId = nil }
      return kept
    }
    media.clear()
    undoPoint = nil
    save()
    say(Words.Settings.cleared)
  }

  // MARK: Preferences

  func setPrefs(_ change: (inout Preferences) -> Void) {
    guard let me else { return }
    var held = account
    change(&held.preferences)
    if let at = accounts.firstIndex(where: { $0.personId == me }) {
      accounts[at] = held
    } else {
      accounts.append(held)
    }
    save()
  }

  // MARK: Pictures

  private func onPictures(_ ids: [String], _ change: (inout Picture) -> Void) {
    for index in pictures.indices where ids.contains(pictures[index].id) {
      change(&pictures[index])
    }
  }

  func newId(_ prefix: String) -> String {
    counter += 1
    return "\(prefix)-\(Int(now.timeIntervalSince1970))-\(counter)"
  }

  /// Adds pictures the person read in, newest first, and says so.
  func add(_ added: [Picture]) {
    guard let first = added.first else { return }
    pictures = added + pictures
    log(.added, added.count == 1 ? first.name : "\(added.count) pictures", href(added.map(\.id)))
    save()
    say(Words.Upload.added(added.count))
  }

  func rename(_ id: String, _ name: String) {
    let clean = name.trimmingCharacters(in: .whitespaces)
    guard !clean.isEmpty else { return }
    onPictures([id]) { $0.name = clean }
    save()
    say(Words.Photo.saved)
  }

  func describe(_ id: String, _ alt: String) {
    onPictures([id]) { $0.alt = alt.trimmingCharacters(in: .whitespaces) }
    save()
    say(Words.Photo.described)
  }

  func star(_ ids: [String], _ on: Bool) {
    onPictures(ids) { $0.starred = on }
    save()
    say(on ? Words.Library.Toasts.starred(ids.count) : Words.Library.Toasts.unstarred(ids.count))
  }

  func tag(_ ids: [String], add: [String], remove: [String] = []) {
    var seen = Set<String>()
    let added = add.map(Library.cleanTag).filter { !$0.isEmpty && seen.insert($0).inserted }
    onPictures(ids) { picture in
      picture.tags =
        picture.tags.filter { !remove.contains($0) }
        + added.filter { !picture.tags.contains($0) }
    }
    save()
    say(Words.Library.Toasts.tagged(ids.count))
  }

  /// Sets one picture's tags as the person left them.
  func setTags(_ id: String, _ tags: [String]) {
    var seen = Set<String>()
    let clean = tags.map(Library.cleanTag).filter { !$0.isEmpty && seen.insert($0).inserted }
    onPictures([id]) { $0.tags = clean }
    save()
  }

  func move(_ ids: [String], to albumId: String?) {
    remember()
    onPictures(ids) { $0.albumId = albumId }
    log(.moved, subject(ids), href(ids))
    save()
    if let album = album(albumId) {
      say(Words.Library.Toasts.moved(ids.count, album.name), undoable: true)
    } else {
      say(Words.Library.Toasts.unsorted(ids.count), undoable: true)
    }
  }

  /// Moves pictures to Recently deleted, with undo. A deleted picture is no longer a cover.
  func trash(_ ids: [String]) {
    remember()
    let label = subject(ids)
    onPictures(ids) { $0.deletedAt = self.now }
    for index in albums.indices where albums[index].coverId.map(ids.contains) == true {
      albums[index].coverId = nil
    }
    log(.deleted, label, nil)
    save()
    say(Words.Library.Toasts.trashed(ids.count), undoable: true)
  }

  func restore(_ ids: [String]) {
    remember()
    onPictures(ids) { $0.deletedAt = nil }
    log(.restored, subject(ids), href(ids))
    save()
    say(Words.Library.Toasts.restored(ids.count), undoable: true)
  }

  /// Deletes pictures for good, with their files. An episode that used one
  /// as its cover loses the cover.
  func purge(_ ids: [String]) {
    for picture in pictures where ids.contains(picture.id) {
      for version in picture.versions {
        if case .blob(let id) = version.source { media.remove(id) }
      }
    }
    pictures.removeAll { ids.contains($0.id) }
    for index in episodes.indices where episodes[index].coverId.map(ids.contains) == true {
      episodes[index].coverId = nil
    }
    for index in albums.indices where albums[index].coverId.map(ids.contains) == true {
      albums[index].coverId = nil
    }
    undoPoint = nil
    save()
    say(Words.Library.Toasts.purged(ids.count))
  }

  /// Saves an edit as the picture's newest version.
  func addVersion(_ id: String, _ version: Version) {
    onPictures([id]) { $0.versions.append(version) }
    log(.edited, subject([id]), href([id]))
    save()
    say(Words.Editor.savedVersion(picture(id)?.versions.count ?? 1))
  }

  /// Saves an edit as a new picture beside the one it was made from, and returns its id.
  @discardableResult
  func addCopy(of id: String, _ version: Version) -> String? {
    guard let source = picture(id) else { return nil }
    let name = Library.freeName(Words.Editor.copyName(source.name), taken: pictures.map(\.name))
    let copy = Picture(
      id: newId("picture"), name: name, alt: source.alt, albumId: source.albumId, tags: source.tags,
      starred: false, addedBy: meId, addedAt: now, takenAt: source.takenAt, deletedAt: nil,
      versions: [version])
    pictures.insert(copy, at: 0)
    log(.added, name, href([copy.id]))
    save()
    say(Words.Editor.savedCopy(name))
    return copy.id
  }

  /// Makes an older version the picture again, as a new version, with undo.
  func restoreVersion(_ id: String, _ versionId: String) {
    guard let held = picture(id),
      let index = held.versions.firstIndex(where: { $0.id == versionId }),
      versionId != held.current.id
    else { return }
    remember()
    var restored = held.versions[index]
    restored.id = newId("\(id)-v")
    restored.at = now
    restored.by = me ?? restored.by
    restored.note = Words.Photo.restoredNote(index + 1)
    onPictures([id]) { $0.versions.append(restored) }
    save()
    say(Words.Photo.restored(index + 1), undoable: true)
  }

  // MARK: Albums

  @discardableResult
  func createAlbum(name: String, description: String, accent: String) -> String {
    let album = Album(
      id: newId("album"), name: name.trimmingCharacters(in: .whitespaces),
      description: description.trimmingCharacters(in: .whitespaces), accent: accent, coverId: nil,
      createdBy: meId, createdAt: now)
    albums.append(album)
    log(.album, album.name, "/albums/\(album.id)")
    save()
    say(Words.Albums.created(album.name))
    return album.id
  }

  func patchAlbum(_ id: String, _ change: (inout Album) -> Void) {
    guard let index = albums.firstIndex(where: { $0.id == id }) else { return }
    change(&albums[index])
    save()
  }

  func saveAlbum(_ id: String, name: String, description: String, accent: String) {
    patchAlbum(id) {
      $0.name = name.trimmingCharacters(in: .whitespaces)
      $0.description = description.trimmingCharacters(in: .whitespaces)
      $0.accent = accent
    }
    say(Words.Albums.saved)
  }

  func setCover(_ albumId: String, _ pictureId: String) {
    patchAlbum(albumId) { $0.coverId = pictureId }
    say(Words.Albums.coverSet(picture(pictureId)?.name ?? ""))
  }

  /// Deletes an album, with undo. Its pictures stay, in no album.
  func deleteAlbum(_ id: String) {
    guard let album = album(id) else { return }
    remember()
    albums.removeAll { $0.id == id }
    for index in pictures.indices where pictures[index].albumId == id {
      pictures[index].albumId = nil
    }
    save()
    say(Words.Albums.deleted(album.name), undoable: true)
  }

  /// Whether another album has this name.
  func albumNameTaken(_ name: String, except id: String? = nil) -> Bool {
    let clean = name.trimmingCharacters(in: .whitespaces).lowercased()
    return albums.contains { $0.id != id && $0.name.lowercased() == clean }
  }

  // MARK: Episodes

  @discardableResult
  func createEpisode(
    title: String, number: Int, summary: String, hostId: String, guests: [String], coverId: String?
  ) -> String {
    let episode = Episode(
      id: newId("episode"), number: number, title: title.trimmingCharacters(in: .whitespaces),
      summary: summary.trimmingCharacters(in: .whitespaces), state: .draft, publishAt: nil,
      publishedAt: nil, hostId: hostId, guests: guests, coverId: coverId, audioTakeId: nil,
      chapters: [], notes: Markup.empty, transcript: [], takes: [], files: [], done: [],
      updatedAt: now, plays: 0)
    episodes.append(episode)
    log(.episode, episode.title, "/episodes/\(episode.id)")
    save()
    say(Words.Episodes.created(episode.title))
    return episode.id
  }

  /// Changes an episode and stamps it as changed now; `logged` writes the act to the activity.
  func patchEpisode(_ id: String, logged verb: Verb? = nil, _ change: (inout Episode) -> Void) {
    guard let index = episodes.firstIndex(where: { $0.id == id }) else { return }
    change(&episodes[index])
    episodes[index].updatedAt = now
    if let verb { log(verb, episodes[index].title, "/episodes/\(id)") }
    save()
  }

  /// The same change, with undo first.
  func patchEpisodeUndoably(
    _ id: String, logged verb: Verb? = nil, _ change: (inout Episode) -> Void
  ) {
    remember()
    patchEpisode(id, logged: verb, change)
  }

  /// A draft copy of an episode, with its chapters, notes, transcript and takes.
  @discardableResult
  func duplicate(_ id: String) -> String? {
    guard var copy = episode(id) else { return nil }
    copy.id = newId("episode")
    copy.number = Show.nextNumber(episodes)
    copy.title = Words.Episode.copyOf(copy.title)
    copy.state = .draft
    copy.publishAt = nil
    copy.publishedAt = nil
    copy.plays = 0
    copy.updatedAt = now
    episodes.append(copy)
    log(.episode, copy.title, "/episodes/\(copy.id)")
    save()
    say(Words.Episode.duplicated(copy.title))
    return copy.id
  }

  /// Deletes an episode, with undo.
  func deleteEpisode(_ id: String) {
    guard let episode = episode(id) else { return }
    remember()
    episodes.removeAll { $0.id == id }
    save()
    say(Words.Episode.removed(episode.title), undoable: true)
  }

  func episodeTitleTaken(_ title: String, except id: String? = nil) -> Bool {
    let clean = title.trimmingCharacters(in: .whitespaces).lowercased()
    return episodes.contains { $0.id != id && $0.title.lowercased() == clean }
  }

  // MARK: Release

  func schedule(_ id: String, at date: Date) {
    remember()
    patchEpisode(id, logged: .scheduled) {
      $0.state = .scheduled
      $0.publishAt = date
      $0.publishedAt = nil
    }
    say(Words.Release.scheduled(Format.dayTime(date)), undoable: true)
  }

  func publish(_ id: String) {
    remember()
    patchEpisode(id, logged: .published) {
      $0.state = .published
      $0.publishAt = nil
      $0.publishedAt = self.now
    }
    say(Words.Release.published, undoable: true)
  }

  func unpublish(_ id: String) {
    remember()
    patchEpisode(id, logged: .drafted) {
      $0.state = .draft
      $0.publishAt = nil
      $0.publishedAt = nil
    }
    say(Words.Release.drafted, undoable: true)
  }

  /// A scheduled episode whose time came: it is out.
  func arrive(_ id: String) {
    guard let held = episode(id), held.state == .scheduled else { return }
    patchEpisode(id, logged: .published) {
      $0.state = .published
      $0.publishedAt = $0.publishAt ?? self.now
      $0.publishAt = nil
    }
    say(Words.Release.published)
  }

  // MARK: Takes

  /// Keeps a recording the person made as the episode's next take.
  func addTake(to episodeId: String, file: Data, seconds: Double) {
    guard let held = episode(episodeId) else { return }
    let id = newId("take")
    media.keep(file, as: "\(id).wav")
    let name = Words.Takes.name(held.takes.count + 1)
    let take = Take(
      id: id, name: name, by: meId, at: now,
      sound: .blob(id: "\(id).wav", seconds: seconds, bytes: file.count), trim: nil)
    patchEpisode(episodeId, logged: .recorded) { $0.takes.append(take) }
    say(Words.Takes.saved(name))
  }

  func patchTake(_ episodeId: String, _ takeId: String, _ change: (inout Take) -> Void) {
    patchEpisode(episodeId) { episode in
      if let index = episode.takes.firstIndex(where: { $0.id == takeId }) {
        change(&episode.takes[index])
      }
    }
  }

  func useTake(_ episodeId: String, _ takeId: String) {
    patchEpisode(episodeId) { $0.audioTakeId = takeId }
    say(Words.Takes.used(episode(episodeId)?.takes.first { $0.id == takeId }?.name ?? ""))
  }

  func deleteTake(_ episodeId: String, _ takeId: String) {
    guard let take = episode(episodeId)?.takes.first(where: { $0.id == takeId }) else { return }
    remember()
    patchEpisode(episodeId) { episode in
      episode.takes.removeAll { $0.id == takeId }
      if episode.audioTakeId == takeId { episode.audioTakeId = nil }
    }
    say(Words.Takes.deleted(take.name), undoable: true)
  }
}
