// The emitted screens' models and actions: sign-in, the albums, the episodes,
// a new episode and Settings. Each model is read from the app's state on every
// draw, so a count, a list or a badge follows a change at once.

import PolymorphTokens
import PolymorphUI
import SwiftUI

/// One option of a Select.
func option(_ value: String, _ label: String) -> PMSelectOptionEntry {
  .option(PMSelectOption(value: value, label: label))
}

// MARK: - Sign in

struct SignInRoute: View {
  @Environment(AppModel.self) private var app
  @State private var account = "mara"

  var body: some View {
    SignInView(
      model: SignInModel(
        loadStatus: .ready,
        accounts: app.seed.people.map {
          PMChoiceCardOption(
            value: $0.id, label: $0.name, description: Words.SignIn.about[$0.id] ?? $0.role)
        },
        account: account, picture: "kelp-cove"),
      actions: SignInActions(
        onAccountChange: { account = $0 },
        onSubmit: { app.signIn(account) }))
  }
}

// MARK: - Settings

/// One person of the team, as Settings lists them.
struct TeamRow: Hashable, Identifiable {
  var id: String
  /// The name the avatar's initials come from.
  var name: String
  /// The row's label: the name, with "(You)" for the person signed in.
  var label: String
  var about: String
}

struct SettingsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var clearing = false
  @State private var resetting = false
  @State private var signingOut = false

  var body: some View {
    let prefs = app.prefs
    let words = Words.Settings.self
    let held = app.keptBytes
    let live = app.live
    SettingsView(
      model: SettingsModel(
        loadStatus: app.shown("settings", .ready),
        theme: app.pairing,
        themeOptions: PMTheme.catalogue.map { option(AppModel.key($0), words.theme($0.system)) },
        density: prefs.density,
        densityOptions: ["system", "compact", "standard", "comfortable"].map {
          option($0, words.densities[$0] ?? $0)
        },
        pageSize: String(prefs.pageSize),
        pageSizeOptions: [12, 24, 48].map { option(String($0), words.pageSize($0)) },
        maxSize: String(prefs.maxMegabytes),
        maxSizeOptions: [2, 8, 20].map { option(String($0), words.megabytes($0)) },
        ratio: prefs.ratio.rawValue,
        ratioOptions: Ratio.allCases.map { option($0.rawValue, words.ratios[$0] ?? $0.rawValue) },
        exportSize: String(prefs.exportSize),
        exportSizeOptions: [1080, 1600, 2400].map { option(String($0), words.pixels($0)) },
        mode: app.mode.rawValue,
        modeOptions: [Mode.light, .dark, .system].map {
          PMSegmentedControlOption(value: $0.rawValue, label: words.modes[$0] ?? $0.rawValue)
        },
        confirmDelete: prefs.confirmDelete, follow: prefs.follow,
        team: app.people.map { person in
          TeamRow(
            id: person.id,
            name: person.name,
            label: person.id == app.meId ? "\(person.name) (\(words.you))" : person.name,
            about: "\(person.role). \(words.joined(Format.day(person.joined)))")
        },
        kept: words.kept(
          pictures: live.count, deleted: app.pictures.count - live.count,
          versions: app.pictures.reduce(0) { $0 + $1.versions.count }, albums: app.albums.count,
          episodes: app.episodes.count, takes: app.episodes.reduce(0) { $0 + $1.takes.count }),
        held: Double(held), allowance: Double(allowance),
        heldText: words.storageValue(Format.bytes(held), Format.bytes(allowance)),
        nothingAdded: held == 0, clearing: clearing, resetting: resetting,
        signedInAs: words.signedInAs(app.person?.name ?? ""), signingOut: signingOut),
      actions: SettingsActions(
        onThemeChange: { if let value = $0 { app.pairing = value } },
        onDensityChange: { value in app.setPrefs { $0.density = value ?? "system" } },
        onPageSizeChange: { value in
          app.setPrefs { $0.pageSize = value.flatMap { Int($0) } ?? 24 }
          app.libraryPage = 1
        },
        onMaxSizeChange: { value in
          app.setPrefs { $0.maxMegabytes = value.flatMap { Int($0) } ?? 8 }
        },
        onRatioChange: { value in
          app.setPrefs { $0.ratio = value.flatMap(Ratio.init(rawValue:)) ?? .free }
        },
        onExportSizeChange: { value in
          app.setPrefs { $0.exportSize = value.flatMap { Int($0) } ?? 1600 }
        },
        onModeChange: { app.mode = Mode(rawValue: $0) ?? .system },
        onConfirmDeleteChange: { value in app.setPrefs { $0.confirmDelete = value } },
        onFollowChange: { value in app.setPrefs { $0.follow = value } },
        onClearingChange: { clearing = $0 },
        onClear: { clearing = true },
        onConfirmClear: {
          clearing = false
          app.clearAdded()
        },
        onResettingChange: { resetting = $0 },
        onReset: { resetting = true },
        onConfirmReset: {
          resetting = false
          app.reset()
        },
        onSigningOutChange: { signingOut = $0 },
        onSignOut: { signingOut = true },
        onConfirmSignOut: {
          signingOut = false
          app.signOut()
        },
        onRetry: { app.retry() })
    )
    .task { await app.visit("settings") }
  }
}

// MARK: - Albums

/// One album as the albums list shows it.
struct AlbumRow: Hashable, Identifiable {
  var id: String
  var name: String
  var description: String
  var count: String
  /// The album's accent as a swatch's `src`.
  var swatch: String
}

struct AlbumsRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refresh = false
  @State private var creating = false

  var body: some View {
    let rows = app.albums.map { album in
      AlbumRow(
        id: album.id, name: album.name, description: album.description,
        count: Words.Albums.count(app.pictures(in: album.id).count),
        swatch: Media.swatch(album.accent))
    }
    AlbumsView(
      model: AlbumsModel(
        loadStatus: app.shown("albums", rows.isEmpty ? .empty : .ready), albums: rows,
        emptyState: PMEmptyStateProps(
          title: Words.Albums.noneTitle, icon: .duplicate, description: Words.Albums.noneBody,
          action: AnyView(
            PMButton(
              label: Words.Albums.createTitle, appearance: .softAccent, icon: .add,
              onClick: { creating = true }))),
        refreshing: refresh),
      actions: AlbumsActions(
        onOpen: { app.router.open(.album($0)) },
        onCreate: { creating = true },
        onRetry: { app.retry() },
        onRefresh: { refreshing($refresh, app) })
    )
    .background { AlbumForm(open: $creating, albumId: nil) }
    .task { await app.visit("albums") }
  }
}

/// The form for a new album, or for one album's name, description and
/// accent, in a Dialog: a sheet on a phone.
struct AlbumForm: View {
  @Environment(AppModel.self) private var app
  @Binding var open: Bool
  let albumId: String?
  @State private var name = ""
  @State private var about = ""
  @State private var accent = ""
  @State private var tried = false

  var body: some View {
    let words = Words.Albums.self
    let fault: String? =
      name.trimmingCharacters(in: .whitespaces).isEmpty
      ? words.nameRequired : app.albumNameTaken(name, except: albumId) ? words.nameTaken : nil
    PMDialog(
      title: albumId == nil ? words.createTitle : words.editTitle, open: open,
      onOpenChange: { next in
        open = next
        if next { start() }
      },
      description: albumId == nil ? words.createAbout : words.editAbout,
      footer: {
        PMInline(gap: .s3, justify: .end, wrap: true) {
          PMButton(
            label: words.cancel, appearance: .ghostNeutral, onClick: { open = false })
          PMButton(
            label: albumId == nil ? words.create : words.save,
            onClick: {
              tried = true
              guard fault == nil else { return }
              if let albumId {
                app.saveAlbum(albumId, name: name, description: about, accent: accent)
              } else {
                let id = app.createAlbum(name: name, description: about, accent: accent)
                app.router.open(.album(id))
              }
              open = false
            })
        }
      }
    ) {
      PMStack(gap: .s4) {
        PMFormField(label: words.name, error: tried ? fault : nil, required: true) {
          PMInput(value: name, onChange: { name = $0 }, placeholder: words.namePlaceholder)
        }
        PMFormField(label: words.about, description: words.aboutHelp) {
          PMTextarea(rows: 2, value: about, onChange: { about = $0 })
        }
        PMFormField(label: words.accentField, description: words.accentHelp) {
          PMColorInput(pickerLabel: words.picker, value: accent, onChange: { accent = $0 })
        }
      }
    }
    .onChange(of: open) { _, next in if next { start() } }
    .onAppear { if open { start() } }
  }

  /// The form as the album is, or empty for a new one.
  private func start() {
    let album = app.album(albumId)
    name = album?.name ?? ""
    about = album?.description ?? ""
    accent = album?.accent ?? app.seed.defaultAccent
    tried = false
  }
}

// MARK: - Episodes

/// One episode as a row of the list, every cell as text.
struct EpisodeRow: Hashable, Identifiable {
  var id: String
  var number: Int
  var title: String
  var state: EpisodeState
  var length: String
  var release: String
  var plays: String
}

struct EpisodesRoute: View {
  @Environment(AppModel.self) private var app
  @State private var refresh = false

  var body: some View {
    let words = Words.Episodes.self
    let held = app.forced == .empty ? [] : app.episodes
    let shown = filtered(held)
    let filtered =
      !app.episodeText.trimmingCharacters(in: .whitespaces).isEmpty
      || app.episodeState != "all"
    let published = held.filter { $0.state == .published }.count
    EpisodesView(
      model: EpisodesModel(
        loadStatus: app.shown("episodes", shown.isEmpty ? .empty : .ready),
        description: "\(app.seed.show.tagline) \(published) of \(held.count) are out.",
        refreshing: refresh, query: app.episodeText, state: app.episodeState,
        stateOptions: [option("all", words.all)]
          + EpisodeState.allCases.map { option($0.rawValue, words.states[$0] ?? $0.rawValue) },
        sort: app.episodeSort,
        sortOptions: ["newest", "oldest", "title", "plays"].map {
          option($0, words.sorts[$0] ?? $0)
        },
        isFiltered: filtered,
        resultCount: PMFilterResultCount(shown: Double(shown.count), total: Double(held.count)),
        filterMessages: PMFilterBarMessages(
          clear: words.clear, resultCount: { words.results(Int($0.shown)) },
          filters: Words.Library.filters),
        emptyState: held.isEmpty
          ? PMEmptyStateProps(
            title: words.noneTitle, icon: .record, description: words.noneBody,
            action: AnyView(
              PMButton(
                label: words.start, appearance: .softAccent, icon: .add,
                onClick: { app.router.sheet = .newEpisode })))
          : PMEmptyStateProps(
            title: words.emptyTitle, icon: .search, description: words.emptyBody,
            action: AnyView(
              PMButton(label: words.clear, appearance: .softAccent, onClick: clear))),
        rows: shown.map(row), columns: columns),
      actions: EpisodesActions(
        onCreate: { app.router.sheet = .newEpisode },
        onRetry: { app.retry() },
        onRefresh: { refreshing($refresh, app) },
        onQueryChange: { app.episodeText = $0 },
        onStateChange: { app.episodeState = $0 ?? "all" },
        onSortChange: { app.episodeSort = $0 ?? "newest" },
        onClear: clear,
        getRowId: { $0.id },
        getRowName: { words.rowName($0.number, $0.title) },
        onRowClick: { app.router.open(.episode($0.id)) })
    )
    .task { await app.visit("episodes") }
  }

  private func clear() {
    app.episodeText = ""
    app.episodeState = "all"
  }

  private func filtered(_ episodes: [Episode]) -> [Episode] {
    let words = app.episodeText.lowercased().split(whereSeparator: \.isWhitespace)
    let kept = episodes.filter { episode in
      (app.episodeState == "all" || episode.state.rawValue == app.episodeState)
        && words.allSatisfy { word in
          ([episode.title, episode.summary] + episode.guests).joined(separator: " ").lowercased()
            .contains(word)
        }
    }
    switch app.episodeSort {
    case "oldest": return kept.sorted { $0.number < $1.number }
    case "title":
      return kept.sorted { $0.title.localizedStandardCompare($1.title) == .orderedAscending }
    case "plays":
      return kept.sorted { $0.plays != $1.plays ? $0.plays > $1.plays : $0.number > $1.number }
    default: return kept.sorted { $0.number > $1.number }
    }
  }

  private func row(_ episode: Episode) -> EpisodeRow {
    let words = Words.Episodes.self
    let when = episode.publishedAt ?? episode.publishAt
    return EpisodeRow(
      id: episode.id, number: episode.number, title: episode.title, state: episode.state,
      length: episode.audio == nil ? words.noAudio : Format.clock(episode.seconds),
      release: when.map(Format.day) ?? words.noDate,
      plays: episode.state == .published ? Format.count(episode.plays) : Words.Release.notOut)
  }

  private var columns: [PMDataTableColumn<EpisodeRow>] {
    let tone: (EpisodeState) -> PMBadgeTone = {
      switch $0 {
      case .published: .success
      case .scheduled: .info
      case .draft: .neutral
      }
    }
    return [
      PMDataTableColumn(key: "title", header: "Episode", value: { "\($0.number). \($0.title)" }),
      PMDataTableColumn(
        key: "state", header: "State", value: { Words.Episodes.states[$0.state] ?? "" },
        cell: { row in AnyView(PMBadge(Words.Episodes.states[row.state], tone: tone(row.state))) }),
      PMDataTableColumn(key: "length", header: "Length", value: \.length, numeric: true),
      PMDataTableColumn(key: "release", header: "Release", value: \.release),
      PMDataTableColumn(key: "plays", header: "Plays", value: \.plays, numeric: true),
    ]
  }
}

// MARK: - A new episode

/// Each field's fault after a refused start, or nil.
struct NewEpisodeErrors: Hashable {
  var title: String?
  var number: String?
  var host: String?
}

struct NewEpisodeRoute: View {
  @Environment(AppModel.self) private var app
  @State private var title = ""
  @State private var number: Double?
  @State private var summary = ""
  @State private var host: String? = "jun"
  @State private var guests: [String] = []
  @State private var cover: String?
  @State private var tried = false

  var body: some View {
    let errors = faults
    NewEpisodeView(
      model: NewEpisodeModel(
        loadStatus: .ready, title: title, number: number ?? Double(Show.nextNumber(app.episodes)),
        summary: summary, host: host,
        hostOptions: app.people.map {
          PMComboboxOption(value: $0.id, label: $0.name, description: $0.role)
        },
        guests: guests, cover: cover,
        coverOptions: app.live.map { PMComboboxOption(value: $0.id, label: $0.name) },
        errors: tried ? errors : NewEpisodeErrors(),
        summaryErrors: [
          errors.title.map { PMErrorSummaryError(label: $0, fieldId: "title") },
          errors.number.map { PMErrorSummaryError(label: $0, fieldId: "number") },
          errors.host.map { PMErrorSummaryError(label: $0, fieldId: "host") },
        ].compactMap { $0 },
        refused: tried && errors != NewEpisodeErrors()),
      actions: NewEpisodeActions(
        onTitleChange: { title = $0 },
        onNumberChange: { number = $0 },
        onSummaryChange: { summary = $0 },
        onHostChange: { host = $0 },
        onGuestsChange: { guests = $0 },
        onCoverChange: { cover = $0 },
        onSubmit: submit,
        onCancel: { app.router.sheet = nil }))
  }

  private var chosenNumber: Int { Int(number ?? Double(Show.nextNumber(app.episodes))) }

  private var faults: NewEpisodeErrors {
    let words = Words.Episodes.self
    var errors = NewEpisodeErrors()
    if title.trimmingCharacters(in: .whitespaces).isEmpty {
      errors.title = words.nameRequired
    } else if app.episodeTitleTaken(title) {
      errors.title = words.nameTaken
    }
    if chosenNumber < 1 {
      errors.number = words.numberRequired
    } else if app.episodes.contains(where: { $0.number == chosenNumber }) {
      errors.number = words.numberTaken
    }
    if app.person(host) == nil { errors.host = words.hostRequired }
    return errors
  }

  private func submit() {
    tried = true
    guard faults == NewEpisodeErrors(), let host else { return }
    let id = app.createEpisode(
      title: title, number: chosenNumber, summary: summary, hostId: host, guests: guests,
      coverId: cover)
    app.router.sheet = nil
    app.router.show(.episodes)
    app.router.open(.episode(id))
  }
}
