// What a new workspace holds (`apps/analytics/src/state/seed.ts`): the reports the growth team has
// saved over the last year, their folders, the dashboard's pins, the segments, and the dates the
// team has annotated. `scripts/seed.mjs` writes the web's records to `Resources/seed.json`, and
// every date is counted back from the day the data is seeded.

import Foundation

enum Seed {
  private static let tables: [String: JSON] = {
    guard let url = Bundle.module.url(forResource: "seed", withExtension: "json"),
      let data = try? Data(contentsOf: url),
      let tables = JSON.parse(String(decoding: data, as: UTF8.self))?.object
    else {
      preconditionFailure("The package's resources hold seed.json")
    }
    return tables
  }()

  static let folders: [Folder] = Codec.objects(tables, "folders").compactMap(Codec.folder)
  static let segments: [Segment] = Codec.objects(tables, "segments").compactMap(Codec.segment)

  static func seedState(_ now: Int) -> AppState {
    let seedDay = Time.dayOfMs(now)
    let reports = Codec.objects(tables, "specs").compactMap { spec -> SavedReport? in
      guard let kind = Codec.text(spec, "kind").flatMap(ReportKind.init(rawValue:)),
        var def = Codec.overlay(Reports.blank(kind, seedDay - 1), spec["over"]?.object ?? [:]),
        let id = Codec.text(spec, "id"), let name = Codec.text(spec, "name")
      else { return nil }
      if case .retention(var retention) = def, retention.from.isEmpty {
        retention.from = String(Time.isoOfDay(Time.addMonths(seedDay - 1, -3)).prefix(7))
        def = .retention(retention)
      }
      return SavedReport(
        id: id,
        name: name,
        description: Codec.text(spec, "description") ?? "",
        folderId: Codec.text(spec, "folderId"),
        tags: Codec.texts(spec, "tags"),
        def: def,
        ownerId: Codec.text(spec, "owner") ?? "noor",
        createdAt: now - (Codec.int(spec, "made") ?? 0) * dayMs,
        updatedAt: now - (Codec.int(spec, "changed") ?? 0) * dayMs)
    }
    let annotations = Codec.objects(tables, "annotations").compactMap { o -> Annotation? in
      guard let id = Codec.text(o, "id"), let ago = Codec.int(o, "ago"), let label = Codec.text(o, "label") else {
        return nil
      }
      return Annotation(
        id: id, date: Time.isoOfDay(seedDay - ago), label: label,
        kind: Codec.text(o, "kind").flatMap(AnnotationKind.init(rawValue:)) ?? .note)
    }
    let home = tables["home"]?.object
    let goals = tables["goals"]?.object
    return AppState(
      version: stateVersion,
      seededAt: now,
      accountId: nil,
      reports: reports,
      folders: folders,
      pins: Codec.objects(tables, "pins").compactMap(Codec.pin),
      segments: segments,
      annotations: annotations,
      drafts: [:],
      drill: nil,
      home: Home(
        range: Codec.text(home, "range").flatMap(Preset.init(rawValue:)) ?? .d30,
        segmentId: Codec.text(home, "segmentId")),
      goals: Goals(
        signups: Codec.int(goals, "signups") ?? 420, activationRate: Codec.double(goals, "activationRate") ?? 0.7),
      settings: WorkspaceSettings(),
      serial: Codec.int(tables, "serial") ?? 100)
  }
}
