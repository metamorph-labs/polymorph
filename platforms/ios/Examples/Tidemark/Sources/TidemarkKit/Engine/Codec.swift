// The workspace's records as JSON trees, in the shape the web app stores them (`readStored` and
// `writeStored` in `apps/analytics/src/state/state.ts`), so the seed and the state file read the
// same way. A record that does not read is dropped, never guessed at.

import Foundation

/// A JSON value.
enum JSON: Hashable, Sendable {
  case null
  case bool(Bool)
  case number(Double)
  case string(String)
  case array([JSON])
  case object([String: JSON])

  subscript(key: String) -> JSON? {
    if case .object(let fields) = self { return fields[key] }
    return nil
  }

  var object: [String: JSON]? {
    if case .object(let fields) = self { return fields }
    return nil
  }

  var string: String? {
    if case .string(let text) = self { return text }
    return nil
  }

  var number: Double? {
    if case .number(let value) = self { return value }
    return nil
  }

  /// A whole number that fits an `Int`, or nil.
  var int: Int? {
    guard let value = number, value == value.rounded(), abs(value) < 9_007_199_254_740_992 else { return nil }
    return Int(value)
  }

  var bool: Bool? {
    if case .bool(let value) = self { return value }
    return nil
  }

  var array: [JSON]? {
    if case .array(let items) = self { return items }
    return nil
  }
}

extension JSON: Codable {
  init(from decoder: Decoder) throws {
    let container = try decoder.singleValueContainer()
    if container.decodeNil() {
      self = .null
    } else if let value = try? container.decode(Bool.self) {
      self = .bool(value)
    } else if let value = try? container.decode(Double.self) {
      self = .number(value)
    } else if let value = try? container.decode(String.self) {
      self = .string(value)
    } else if let value = try? container.decode([JSON].self) {
      self = .array(value)
    } else {
      self = .object(try container.decode([String: JSON].self))
    }
  }

  func encode(to encoder: Encoder) throws {
    var container = encoder.singleValueContainer()
    switch self {
    case .null: try container.encodeNil()
    case .bool(let value): try container.encode(value)
    case .number(let value):
      // A whole number is written without a point, as JavaScript writes it.
      if let whole = JSON.number(value).int { try container.encode(whole) } else { try container.encode(value) }
    case .string(let value): try container.encode(value)
    case .array(let value): try container.encode(value)
    case .object(let value): try container.encode(value)
    }
  }

  /// The JSON a text holds, or nil when it is not JSON.
  static func parse(_ text: String) -> JSON? {
    try? JSONDecoder().decode(JSON.self, from: Data(text.utf8))
  }

  /// The value as compact text, its keys in order.
  func text() -> String {
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
    guard let data = try? encoder.encode(self) else { return "null" }
    return String(decoding: data, as: UTF8.self)
  }
}

enum Codec {
  // Reading.

  static func text(_ o: [String: JSON]?, _ key: String) -> String? { o?[key]?.string }

  static func int(_ o: [String: JSON]?, _ key: String) -> Int? { o?[key]?.int }

  static func double(_ o: [String: JSON]?, _ key: String) -> Double? { o?[key]?.number }

  static func flag(_ o: [String: JSON]?, _ key: String) -> Bool? { o?[key]?.bool }

  static func objects(_ o: [String: JSON]?, _ key: String) -> [[String: JSON]] {
    o?[key]?.array?.compactMap(\.object) ?? []
  }

  static func texts(_ o: [String: JSON]?, _ key: String) -> [String] {
    o?[key]?.array?.compactMap(\.string) ?? []
  }

  private static func str(_ value: String?) -> JSON { value.map(JSON.string) ?? .null }

  private static func strings(_ values: [String]) -> JSON { .array(values.map(JSON.string)) }

  private static func num(_ value: Int) -> JSON { .number(Double(value)) }

  // Pieces.

  static func range(_ value: RangeChoice) -> JSON {
    switch value {
    case .of(let preset): .object(["preset": .string(preset.rawValue)])
    case .dates(let start, let end): .object(["start": .string(start), "end": .string(end)])
    }
  }

  static func range(_ o: [String: JSON]?) -> RangeChoice? {
    guard let o else { return nil }
    if let key = text(o, "preset") { return Preset(rawValue: key).map(RangeChoice.of) }
    guard let start = text(o, "start"), let end = text(o, "end") else { return nil }
    return .dates(start: start, end: end)
  }

  static func filter(_ value: Filter) -> JSON {
    .object(["dim": .string(value.dim.rawValue), "values": strings(value.values)])
  }

  static func filter(_ o: [String: JSON]) -> Filter? {
    text(o, "dim").flatMap(Dim.init(rawValue:)).map { Filter(dim: $0, values: texts(o, "values")) }
  }

  static func rule(_ value: Rule) -> JSON {
    .object(["field": .string(value.field.rawValue), "op": .string(value.op.rawValue), "value": .string(value.value)])
  }

  static func rule(_ o: [String: JSON]) -> Rule? {
    guard let field = text(o, "field").flatMap(RuleField.init(rawValue:)),
      let op = text(o, "op").flatMap(RuleOp.init(rawValue:))
    else { return nil }
    return Rule(field: field, op: op, value: text(o, "value") ?? "")
  }

  static func segment(_ value: Segment) -> JSON {
    .object([
      "id": .string(value.id),
      "name": .string(value.name),
      "description": .string(value.description),
      "match": .string(value.match.rawValue),
      "rules": .array(value.rules.map(rule)),
    ])
  }

  static func segment(_ o: [String: JSON]) -> Segment? {
    guard let id = text(o, "id"), let name = text(o, "name") else { return nil }
    return Segment(
      id: id, name: name, description: text(o, "description") ?? "",
      match: text(o, "match").flatMap(Match.init(rawValue:)) ?? .all,
      rules: objects(o, "rules").compactMap(rule))
  }

  static func folder(_ value: Folder) -> JSON {
    .object(["id": .string(value.id), "name": .string(value.name), "parentId": str(value.parentId)])
  }

  static func folder(_ o: [String: JSON]) -> Folder? {
    guard let id = text(o, "id"), let name = text(o, "name") else { return nil }
    return Folder(id: id, name: name, parentId: text(o, "parentId"))
  }

  static func annotation(_ value: Annotation) -> JSON {
    .object([
      "id": .string(value.id), "date": .string(value.date), "label": .string(value.label),
      "kind": .string(value.kind.rawValue),
    ])
  }

  static func annotation(_ o: [String: JSON]) -> Annotation? {
    guard let id = text(o, "id"), let date = text(o, "date"), let label = text(o, "label") else { return nil }
    return Annotation(
      id: id, date: date, label: label, kind: text(o, "kind").flatMap(AnnotationKind.init(rawValue:)) ?? .note)
  }

  static func drill(_ value: Drill) -> JSON {
    .object(["label": .string(value.label), "accounts": .array(value.accounts.map(num))])
  }

  static func drill(_ o: [String: JSON]?) -> Drill? {
    guard let o, let accounts = o["accounts"]?.array?.compactMap(\.int) else { return nil }
    return Drill(label: text(o, "label") ?? "", accounts: accounts)
  }

  // Definitions.

  static func def(_ value: ReportDef) -> JSON {
    var o: [String: JSON] = [
      "kind": .string(value.kind.rawValue),
      "range": range(value.range),
      "filters": .array(value.filters.map(filter)),
      "segmentId": str(value.segmentId),
    ]
    switch value {
    case .trend(let def):
      o["measure"] = .string(def.measure)
      o["grain"] = .string(def.grain?.rawValue ?? "auto")
      o["dim"] = str(def.dim?.rawValue)
      o["compare"] = .bool(def.compare)
      o["display"] = .string(def.display.rawValue)
      o["annotations"] = .bool(def.annotations)
    case .funnel(let def):
      o["steps"] = .array(def.steps.map { .object(["type": .string($0.type.rawValue), "feature": str($0.feature)]) })
      o["windowDays"] = num(def.windowDays)
      o["dim"] = str(def.dim?.rawValue)
    case .retention(let def):
      o["every"] = .string(def.every.rawValue)
      o["from"] = .string(def.from)
      o["cohorts"] = num(def.cohorts)
      o["feature"] = str(def.feature)
    case .breakdown(let def):
      o["measure"] = .string(def.measure)
      o["dim"] = .string(def.dim.rawValue)
      o["then"] = str(def.then?.rawValue)
      o["display"] = .string(def.display.rawValue)
    case .distribution(let def):
      o["metric"] = .string(def.metric.rawValue)
      o["bins"] = def.bins.map(num) ?? .null
    case .scatter(let def):
      o["x"] = .string(def.x.rawValue)
      o["y"] = .string(def.y.rawValue)
      o["size"] = str(def.size?.rawValue)
      o["group"] = .string(def.group.rawValue)
    case .profile(let def):
      switch def.by {
      case .segment: o["by"] = .string("segment")
      case .of(let dim): o["by"] = .string(dim.rawValue)
      }
      o["groups"] = strings(def.groups)
      o["axes"] = .array(def.axes.map { .string($0.rawValue) })
    }
    return .object(o)
  }

  /// A definition from its JSON, or nil when it names no kind or misses what its kind needs.
  static func def(_ o: [String: JSON]) -> ReportDef? {
    guard let kind = text(o, "kind").flatMap(ReportKind.init(rawValue:)) else { return nil }
    guard let range = range(o["range"]?.object) else { return nil }
    let filters = objects(o, "filters").compactMap(filter)
    let segmentId = text(o, "segmentId")
    func key<T: RawRepresentable>(_ name: String) -> T? where T.RawValue == String {
      text(o, name).flatMap(T.init(rawValue:))
    }
    switch kind {
    case .trend:
      guard let measure = text(o, "measure") else { return nil }
      return .trend(
        TrendDef(
          range: range, filters: filters, segmentId: segmentId, measure: measure, grain: key("grain"), dim: key("dim"),
          compare: flag(o, "compare") ?? false, display: key("display") ?? .line,
          annotations: flag(o, "annotations") ?? true))
    case .funnel:
      let steps = objects(o, "steps").compactMap { step in
        text(step, "type").flatMap(StepType.init(rawValue:)).map { FunnelStep(type: $0, feature: text(step, "feature")) }
      }
      return .funnel(
        FunnelDef(
          range: range, filters: filters, segmentId: segmentId, steps: steps, windowDays: int(o, "windowDays") ?? 30,
          dim: key("dim")))
    case .retention:
      guard let from = text(o, "from") else { return nil }
      return .retention(
        RetentionDef(
          range: range, filters: filters, segmentId: segmentId, every: key("every") ?? .month, from: from,
          cohorts: int(o, "cohorts") ?? 9, feature: text(o, "feature")))
    case .breakdown:
      guard let measure = text(o, "measure"), let dim: Dim = key("dim") else { return nil }
      return .breakdown(
        BreakdownDef(
          range: range, filters: filters, segmentId: segmentId, measure: measure, dim: dim, then: key("then"),
          display: key("display") ?? .bars))
    case .distribution:
      guard let metric: MetricKey = key("metric") else { return nil }
      return .distribution(
        DistributionDef(range: range, filters: filters, segmentId: segmentId, metric: metric, bins: int(o, "bins")))
    case .scatter:
      guard let x: MetricKey = key("x"), let y: MetricKey = key("y") else { return nil }
      return .scatter(
        ScatterDef(
          range: range, filters: filters, segmentId: segmentId, x: x, y: y, size: key("size"),
          group: key("group") ?? ScatterGroup.none))
    case .profile:
      let by: ProfileBy
      if text(o, "by") == "segment" {
        by = .segment
      } else if let dim: Dim = key("by") {
        by = .of(dim)
      } else {
        return nil
      }
      return .profile(
        ProfileDef(
          range: range, filters: filters, segmentId: segmentId, by: by, groups: texts(o, "groups"),
          axes: texts(o, "axes").compactMap(AxisKey.init(rawValue:))))
    }
  }

  /// A definition with some of its fields replaced, as the seed's specs override a blank one.
  static func overlay(_ value: ReportDef, _ over: [String: JSON]) -> ReportDef? {
    guard var fields = def(value).object else { return nil }
    fields.merge(over) { _, new in new }
    return def(fields)
  }

  static func report(_ value: SavedReport) -> JSON {
    .object([
      "id": .string(value.id),
      "name": .string(value.name),
      "description": .string(value.description),
      "folderId": str(value.folderId),
      "tags": strings(value.tags),
      "def": def(value.def),
      "ownerId": .string(value.ownerId),
      "createdAt": num(value.createdAt),
      "updatedAt": num(value.updatedAt),
    ])
  }

  static func report(_ o: [String: JSON]) -> SavedReport? {
    guard let id = text(o, "id"), let name = text(o, "name"), let fields = o["def"]?.object,
      let def = def(fields)
    else { return nil }
    return SavedReport(
      id: id, name: name, description: text(o, "description") ?? "", folderId: text(o, "folderId"),
      tags: texts(o, "tags"), def: def, ownerId: text(o, "ownerId") ?? "noor",
      createdAt: int(o, "createdAt") ?? 0, updatedAt: int(o, "updatedAt") ?? 0)
  }

  static func pin(_ value: Pin) -> JSON {
    .object(["reportId": .string(value.reportId), "wide": .bool(value.wide)])
  }

  static func pin(_ o: [String: JSON]) -> Pin? {
    text(o, "reportId").map { Pin(reportId: $0, wide: flag(o, "wide") ?? false) }
  }

  static func settings(_ value: WorkspaceSettings) -> JSON {
    .object([
      "preferences": .object([
        "weekStart": num(value.preferences.weekStart.day),
        "currency": .string(value.preferences.currency.rawValue),
        "locale": .string(value.preferences.locale.rawValue),
        "zone": .string(value.preferences.zone),
      ]),
      "density": .string(value.density.rawValue),
      "load": .string(value.load.rawValue),
      "pairing": .string(value.pairing),
      "mode": .string(value.mode.rawValue),
    ])
  }

  static func settings(_ o: [String: JSON]?) -> WorkspaceSettings {
    let defaults = WorkspaceSettings()
    guard let o else { return defaults }
    let p = o["preferences"]?.object
    let zone = text(p, "zone").flatMap { zone in Formats.zones.contains { $0.key == zone } ? zone : nil }
    let preferences = Preferences(
      weekStart: int(p, "weekStart").flatMap(WeekStart.of) ?? defaults.preferences.weekStart,
      currency: text(p, "currency").flatMap(Currency.init(rawValue:)) ?? defaults.preferences.currency,
      locale: text(p, "locale").flatMap(NumberLocale.init(rawValue:)) ?? defaults.preferences.locale,
      zone: zone ?? defaults.preferences.zone)
    return WorkspaceSettings(
      preferences: preferences,
      density: text(o, "density").flatMap(Density.init(rawValue:)) ?? defaults.density,
      load: text(o, "load").flatMap(LoadSpeed.init(rawValue:)) ?? defaults.load,
      pairing: text(o, "pairing") ?? defaults.pairing,
      mode: text(o, "mode").flatMap(ModeChoice.init(rawValue:)) ?? defaults.mode)
  }

  static func state(_ value: AppState) -> JSON {
    .object([
      "version": num(value.version),
      "seededAt": num(value.seededAt),
      "accountId": str(value.accountId),
      "reports": .array(value.reports.map(report)),
      "folders": .array(value.folders.map(folder)),
      "pins": .array(value.pins.map(pin)),
      "segments": .array(value.segments.map(segment)),
      "annotations": .array(value.annotations.map(annotation)),
      "drafts": .object(value.drafts.mapValues(def)),
      "drill": value.drill.map(drill) ?? .null,
      "home": .object(["range": .string(value.home.range.rawValue), "segmentId": str(value.home.segmentId)]),
      "goals": .object([
        "signups": num(value.goals.signups), "activationRate": .number(value.goals.activationRate),
      ]),
      "settings": settings(value.settings),
      "serial": num(value.serial),
    ])
  }

  /// A kept state, or nil when it is of another version or does not read.
  static func state(_ o: [String: JSON]) -> AppState? {
    guard int(o, "version") == stateVersion, let seededAt = int(o, "seededAt") else { return nil }
    let home = o["home"]?.object
    let goals = o["goals"]?.object
    var drafts: [String: ReportDef] = [:]
    for (key, value) in o["drafts"]?.object ?? [:] {
      if let fields = value.object, let def = def(fields) { drafts[key] = def }
    }
    return AppState(
      version: stateVersion,
      seededAt: seededAt,
      accountId: text(o, "accountId"),
      reports: objects(o, "reports").compactMap(report),
      folders: objects(o, "folders").compactMap(folder),
      pins: objects(o, "pins").compactMap(pin),
      segments: objects(o, "segments").compactMap(segment),
      annotations: objects(o, "annotations").compactMap(annotation),
      drafts: drafts,
      drill: drill(o["drill"]?.object),
      home: Home(range: text(home, "range").flatMap(Preset.init(rawValue:)) ?? .d30, segmentId: text(home, "segmentId")),
      goals: Goals(
        signups: int(goals, "signups") ?? Goals().signups,
        activationRate: double(goals, "activationRate") ?? Goals().activationRate),
      settings: settings(o["settings"]?.object),
      serial: int(o, "serial") ?? 100)
  }
}

/// Reads and writes the kept state as text.
enum StateFile {
  static func write(_ state: AppState) -> String { Codec.state(state).text() }

  /// The state a text holds, or nil when it holds none this version can read.
  static func read(_ text: String) -> AppState? {
    JSON.parse(text)?.object.flatMap(Codec.state)
  }
}
