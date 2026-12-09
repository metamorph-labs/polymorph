// What the workspace keeps, and every way it changes (`apps/analytics/src/state/state.ts`), with
// the two choices a phone keeps beside it: the pairing and the mode.

import Foundation

let stateVersion = 3

struct Folder: Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var parentId: String?
}

struct SavedReport: Hashable, Sendable, Identifiable {
  var id: String
  var name: String
  var description: String
  var folderId: String?
  var tags: [String]
  var def: ReportDef
  var ownerId: String
  /// Milliseconds since 1970.
  var createdAt: Int
  var updatedAt: Int
}

struct Pin: Hashable, Sendable {
  var reportId: String
  /// Whether the pin takes the dashboard's full width.
  var wide: Bool
}

struct WorkspaceSettings: Hashable, Sendable {
  static let defaultPairing = "flint/cobalt"

  var preferences = Preferences()
  var density: Density = .system
  var load: LoadSpeed = .normal
  /// `system/palette`, a pairing the token package carries.
  var pairing: String = WorkspaceSettings.defaultPairing
  var mode: ModeChoice = .system
}

struct Home: Hashable, Sendable {
  var range: Preset = .d30
  var segmentId: String? = nil
}

struct Goals: Hashable, Sendable {
  var signups = 420
  var activationRate = 0.7
}

struct AppState: Hashable, Sendable {
  var version: Int
  /// When the demo data was made, in milliseconds. The event stream ends the day before.
  var seededAt: Int
  var accountId: String?
  var reports: [SavedReport]
  var folders: [Folder]
  var pins: [Pin]
  var segments: [Segment]
  var annotations: [Annotation]
  /// Definitions being edited and not yet saved, by report id, or `new:<kind>`.
  var drafts: [String: ReportDef]
  /// The accounts the Accounts page is narrowed to, from a mark someone clicked.
  var drill: Drill?
  var home: Home
  var goals: Goals
  var settings: WorkspaceSettings
  /// The number the next id is made from.
  var serial: Int

  /// The day the stream is made from: it ends the day before.
  var seedDay: Int { Time.dayOfMs(seededAt) }

  func report(_ id: String) -> SavedReport? { reports.first { $0.id == id } }

  func segment(_ id: String?) -> Segment? { segments.first { $0.id == id } }

  func isPinned(_ id: String) -> Bool { pins.contains { $0.reportId == id } }

  var workspace: WorkspaceClock {
    WorkspaceClock(
      weekStart: settings.preferences.weekStart, zoneOffset: Formats.zoneOffset(settings.preferences.zone))
  }
}

struct ReportDetails: Hashable, Sendable {
  var name: String
  var description: String
  var folderId: String?
  var tags: [String]
}

/// Slices to put back as they were: what Undo does after a delete. A nil slice stays as it is.
struct Restore: Hashable, Sendable {
  var reports: [SavedReport]? = nil
  var pins: [Pin]? = nil
  var segments: [Segment]? = nil
  var annotations: [Annotation]? = nil
  var drafts: [String: ReportDef]? = nil
}

enum Action: Sendable {
  case signIn(accountId: String)
  case signOut
  /// Keeps a definition being edited, or drops it with nil.
  case draft(key: String, def: ReportDef?)
  case createReport(id: String, details: ReportDetails, def: ReportDef, from: String, at: Int)
  case updateReport(id: String, def: ReportDef, at: Int)
  /// Changes a report's details; a nil field stays as it is. The folder moves only with
  /// `moveFolder`, so a report can move to no folder.
  case describeReport(
    id: String, name: String? = nil, description: String? = nil, folderId: String? = nil,
    moveFolder: Bool = false, tags: [String]? = nil, at: Int)
  case duplicateReport(id: String, newId: String, name: String, at: Int)
  case deleteReports(ids: [String])
  case pinReport(reportId: String)
  case unpin(reportId: String)
  case movePin(reportId: String, by: Int)
  case widenPin(reportId: String, wide: Bool)
  case addFolder(id: String, name: String, parentId: String?)
  case saveSegment(Segment)
  case deleteSegment(id: String)
  case saveAnnotation(Annotation)
  case deleteAnnotation(id: String)
  case setDrill(Drill?)
  case setHome(range: Preset? = nil, segmentId: String? = nil, clearSegment: Bool = false)
  case setGoals(signups: Int? = nil, activationRate: Double? = nil)
  case setSettings(@Sendable (WorkspaceSettings) -> WorkspaceSettings)
  case setPreferences(@Sendable (Preferences) -> Preferences)
  case restore(Restore)
  /// Puts back the seed made at `at`, keeping who is signed in and the settings.
  case reset(at: Int)
}

/// The state after an action. An action that changes nothing returns the state as it was.
func reduce(_ state: AppState, _ action: Action) -> AppState {
  var next = state
  let bump = state.serial + 1
  switch action {
  case .signIn(let accountId):
    next.accountId = accountId
  case .signOut:
    next.accountId = nil
  case .draft(let key, let def):
    next.drafts[key] = def
  case .createReport(let id, let details, let def, let from, let at):
    let report = SavedReport(
      id: id, name: details.name, description: details.description, folderId: details.folderId,
      tags: details.tags, def: def, ownerId: state.accountId ?? "noor", createdAt: at, updatedAt: at)
    next.serial = bump
    next.drafts[from] = nil
    next.reports = [report] + state.reports
  case .updateReport(let id, let def, let at):
    next.drafts[id] = nil
    next.reports = state.reports.map { report in
      guard report.id == id else { return report }
      var changed = report
      changed.def = def
      changed.updatedAt = at
      return changed
    }
  case .describeReport(let id, let name, let description, let folderId, let moveFolder, let tags, let at):
    next.reports = state.reports.map { report in
      guard report.id == id else { return report }
      var changed = report
      changed.name = name ?? report.name
      changed.description = description ?? report.description
      changed.folderId = moveFolder ? folderId : report.folderId
      changed.tags = tags ?? report.tags
      changed.updatedAt = at
      return changed
    }
  case .duplicateReport(let id, let newId, let name, let at):
    guard let source = state.report(id) else { return state }
    var copy = source
    copy.id = newId
    copy.name = name
    copy.def = state.drafts[id] ?? source.def
    copy.ownerId = state.accountId ?? source.ownerId
    copy.createdAt = at
    copy.updatedAt = at
    next.serial = bump
    next.reports = [copy] + state.reports
  case .deleteReports(let ids):
    let gone = Set(ids)
    next.drafts = state.drafts.filter { !gone.contains($0.key) }
    next.reports = state.reports.filter { !gone.contains($0.id) }
    next.pins = state.pins.filter { !gone.contains($0.reportId) }
  case .pinReport(let reportId):
    if state.isPinned(reportId) { return state }
    next.pins = state.pins + [Pin(reportId: reportId, wide: false)]
  case .unpin(let reportId):
    next.pins = state.pins.filter { $0.reportId != reportId }
  case .movePin(let reportId, let by):
    guard let from = state.pins.firstIndex(where: { $0.reportId == reportId }) else { return state }
    let to = from + by
    if to < 0 || to >= state.pins.count { return state }
    let moved = next.pins.remove(at: from)
    next.pins.insert(moved, at: to)
  case .widenPin(let reportId, let wide):
    next.pins = state.pins.map { $0.reportId == reportId ? Pin(reportId: $0.reportId, wide: wide) : $0 }
  case .addFolder(let id, let name, let parentId):
    next.serial = bump
    next.folders = state.folders + [Folder(id: id, name: name, parentId: parentId)]
  case .saveSegment(let segment):
    next.serial = bump
    if state.segments.contains(where: { $0.id == segment.id }) {
      next.segments = state.segments.map { $0.id == segment.id ? segment : $0 }
    } else {
      next.segments = state.segments + [segment]
    }
  case .deleteSegment(let id):
    next.segments = state.segments.filter { $0.id != id }
  case .saveAnnotation(let annotation):
    next.serial = bump
    if state.annotations.contains(where: { $0.id == annotation.id }) {
      next.annotations = state.annotations.map { $0.id == annotation.id ? annotation : $0 }
    } else {
      next.annotations = state.annotations + [annotation]
    }
  case .deleteAnnotation(let id):
    next.annotations = state.annotations.filter { $0.id != id }
  case .setDrill(let drill):
    next.drill = drill
  case .setHome(let range, let segmentId, let clearSegment):
    next.home.range = range ?? state.home.range
    next.home.segmentId = clearSegment ? nil : segmentId ?? state.home.segmentId
  case .setGoals(let signups, let activationRate):
    next.goals.signups = signups ?? state.goals.signups
    next.goals.activationRate = activationRate ?? state.goals.activationRate
  case .setSettings(let change):
    next.settings = change(state.settings)
  case .setPreferences(let change):
    next.settings.preferences = change(state.settings.preferences)
  case .restore(let restore):
    next.reports = restore.reports ?? state.reports
    next.pins = restore.pins ?? state.pins
    next.segments = restore.segments ?? state.segments
    next.annotations = restore.annotations ?? state.annotations
    next.drafts = restore.drafts ?? state.drafts
  case .reset(let at):
    next = Seed.seedState(at)
    next.accountId = state.accountId
    next.settings = state.settings
  }
  return next
}

/// The folders under a folder, itself included.
func folderWithin(_ folders: [Folder], _ id: String) -> Set<String> {
  var within: Set = [id]
  var grew = true
  while grew {
    grew = false
    for folder in folders {
      if let parent = folder.parentId, within.contains(parent), !within.contains(folder.id) {
        within.insert(folder.id)
        grew = true
      }
    }
  }
  return within
}

/// A folder's path in words: `Growth / Acquisition`.
func folderPath(_ folders: [Folder], _ id: String?) -> String {
  var names: [String] = []
  var at = folders.first { $0.id == id }
  // A folder that names itself as an ancestor would loop; each folder is read once.
  var seen = Set<String>()
  while let folder = at, seen.insert(folder.id).inserted {
    names.insert(folder.name, at: 0)
    let parent = folder.parentId
    at = parent == nil ? nil : folders.first { $0.id == parent }
  }
  return names.joined(separator: " / ")
}

/// A folder and the folders under it, each level in name order, as a tree member takes them
/// (`apps/analytics/src/parts/folders.ts`).
struct FolderNode: Hashable, Sendable, Identifiable {
  let id: String
  let label: String
  let children: [FolderNode]
}

/// Names are ordered as `localeCompare` orders them in English, whatever the device's language.
private let nameOrder = Locale(identifier: "en-US")

func folderTree(_ folders: [Folder], _ parentId: String? = nil) -> [FolderNode] {
  folders
    .filter { $0.parentId == parentId }
    .enumerated()
    .sorted { one, other in
      let order = one.element.name.compare(other.element.name, locale: nameOrder)
      return order != .orderedSame ? order == .orderedAscending : one.offset < other.offset
    }
    .map { FolderNode(id: $0.element.id, label: $0.element.name, children: folderTree(folders, $0.element.id)) }
}
