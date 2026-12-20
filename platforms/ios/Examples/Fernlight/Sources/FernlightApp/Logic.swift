// The studio's reading of its data, with no view in it: which pictures a
// query holds and in what order, what an episode's chapters and takes work
// out to, a palette measured from pixels, and how sizes, lengths and dates
// are written. The rules are the web app's (`apps/fernlight/src/logic/`,
// `format.ts`), so both apps answer the same.

import Foundation

// MARK: - The library

enum LibraryView: String, CaseIterable, Codable, Hashable, Sendable {
  case all, starred, deleted
}

enum LibrarySort: String, CaseIterable, Codable, Hashable, Sendable {
  case newest, oldest, name, largest
}

/// What the library is asked for.
struct Query: Codable, Hashable, Sendable {
  /// The album value that means "in no album".
  static let unsorted = "unsorted"

  var text = ""
  /// An album's id, `unsorted`, or nil for every album.
  var album: String?
  /// A picture must carry every one of these.
  var tags: [String] = []
  var view: LibraryView = .all
  var sort: LibrarySort = .newest

  /// Whether the query narrows the library at all. The view and the order do not.
  var isNarrowed: Bool {
    !text.trimmingCharacters(in: .whitespaces).isEmpty || album != nil || !tags.isEmpty
  }
}

enum Library {
  private static func fold(_ text: String) -> String {
    text.folding(
      options: [.caseInsensitive, .diacriticInsensitive], locale: Locale(identifier: "en"))
  }

  /// Whether every word of `text` is in the picture's name, description or tags.
  static func matchesText(_ picture: Picture, _ text: String) -> Bool {
    let words = fold(text).split(whereSeparator: \.isWhitespace)
    if words.isEmpty { return true }
    let hay = fold(([picture.name, picture.alt] + picture.tags).joined(separator: " "))
    return words.allSatisfy { hay.contains($0) }
  }

  static func matches(_ picture: Picture, _ query: Query) -> Bool {
    if query.view == .deleted {
      if !picture.isDeleted { return false }
    } else if picture.isDeleted {
      return false
    }
    if query.view == .starred && !picture.starred { return false }
    if query.album == Query.unsorted && picture.albumId != nil { return false }
    if let album = query.album, album != Query.unsorted, picture.albumId != album { return false }
    if !query.tags.allSatisfy(picture.tags.contains) { return false }
    return matchesText(picture, query.text)
  }

  /// The pictures a query holds, in its order. A tie keeps the newest first.
  static func find(_ pictures: [Picture], _ query: Query) -> [Picture] {
    pictures.filter { matches($0, query) }.sorted { a, b in
      switch query.sort {
      case .newest where a.addedAt != b.addedAt: return a.addedAt > b.addedAt
      case .oldest where a.addedAt != b.addedAt: return a.addedAt < b.addedAt
      case .name where a.name != b.name:
        return a.name.localizedStandardCompare(b.name) == .orderedAscending
      case .largest where a.current.bytes != b.current.bytes:
        return a.current.bytes > b.current.bytes
      default:
        return a.addedAt != b.addedAt ? a.addedAt > b.addedAt : a.id < b.id
      }
    }
  }

  /// One page of a list: the page shown, from 1, held inside the pages there are.
  static func page<T>(_ list: [T], _ page: Int, size: Int) -> (items: [T], page: Int, count: Int) {
    let count = max(1, Int((Double(list.count) / Double(max(1, size))).rounded(.up)))
    let shown = min(count, max(1, page))
    let start = min(list.count, (shown - 1) * size)
    return (Array(list[start..<min(list.count, start + size)]), shown, count)
  }

  /// Every tag the live pictures carry, most used first.
  static func tags(_ pictures: [Picture]) -> [(tag: String, count: Int)] {
    var counts: [String: Int] = [:]
    for picture in pictures where !picture.isDeleted {
      for tag in picture.tags { counts[tag, default: 0] += 1 }
    }
    return counts.map { ($0.key, $0.value) }.sorted {
      $0.1 != $1.1 ? $0.1 > $1.1 : $0.0 < $1.0
    }
  }

  /// The items before and after one in a list, or nil at an end.
  static func neighbours<T: Identifiable>(_ list: [T], _ id: T.ID) -> (
    previous: T?, next: T?, index: Int?
  ) {
    guard let index = list.firstIndex(where: { $0.id == id }) else { return (nil, nil, nil) }
    return (
      index > 0 ? list[index - 1] : nil, index + 1 < list.count ? list[index + 1] : nil, index
    )
  }

  /// The bytes every version of every picture takes, deleted ones included.
  static func bytes(_ pictures: [Picture]) -> Int {
    pictures.reduce(0) { $0 + $1.versions.reduce(0) { $0 + $1.bytes } }
  }

  /// A tag as the library keeps it: lower case, single spaces, no leading `#`.
  static func cleanTag(_ raw: String) -> String {
    var text = raw.trimmingCharacters(in: .whitespaces)
    while text.hasPrefix("#") { text.removeFirst() }
    return text.split(whereSeparator: \.isWhitespace).joined(separator: " ").lowercased()
  }

  /// A name no item in `taken` has: the name, or the name with the first free number.
  static func freeName(_ name: String, taken: [String]) -> String {
    if !taken.contains(name) { return name }
    var count = 2
    while taken.contains("\(name) (\(count))") { count += 1 }
    return "\(name) (\(count))"
  }

  /// A file's name without its extension, as a picture's first name.
  static func name(fromFile file: String) -> String {
    var base = file
    if let dot = base.lastIndex(of: "."), base.distance(from: dot, to: base.endIndex) <= 6 {
      base = String(base[..<dot])
    }
    let words = base.replacingOccurrences(of: "_", with: " ").replacingOccurrences(
      of: "-", with: " "
    )
    .split(whereSeparator: \.isWhitespace).joined(separator: " ")
    return words.isEmpty ? file : words
  }
}

// MARK: - The show

enum ChapterFault: String, Sendable {
  case title, length
  case pastEnd = "past-end"
  case overlap
}

enum Show {
  /// The line being spoken at a moment, or nil between lines.
  static func line(at seconds: Double, in transcript: [Line]) -> Line? {
    transcript.first { seconds >= $0.start && seconds < $0.end }
  }

  /// The chapter a moment is in, or nil outside every chapter.
  static func chapter(at seconds: Double, in chapters: [Chapter]) -> Chapter? {
    chapters.first { seconds >= $0.start && seconds < $0.start + $0.duration }
  }

  /// What is wrong with a chapter among the others, or nil. `total` is the
  /// episode's length; an episode with no audio has no end to run past.
  static func fault(_ chapter: Chapter, among others: [Chapter], total: Double) -> ChapterFault? {
    if chapter.title.trimmingCharacters(in: .whitespaces).isEmpty { return .title }
    if chapter.duration <= 0 { return .length }
    if total > 0 && chapter.start + chapter.duration > total + 0.5 { return .pastEnd }
    let end = chapter.start + chapter.duration
    let clash = others.contains {
      $0.id != chapter.id && chapter.start < $0.start + $0.duration && $0.start < end
    }
    return clash ? .overlap : nil
  }

  /// The first moment after every chapter, where a new chapter starts.
  static func afterChapters(_ chapters: [Chapter]) -> Double {
    chapters.reduce(0) { max($0, $1.start + $1.duration) }
  }

  /// How much of the production checklist is done, from 0 to 100.
  static func progress(_ episode: Episode) -> Double {
    (Double(episode.done.count) / Double(ChecklistStep.allCases.count) * 100).rounded()
  }

  enum Blocker: Sendable { case audio, title }

  /// Why an episode cannot go out yet, or nil when it can.
  static func blocker(_ episode: Episode) -> Blocker? {
    if episode.title.trimmingCharacters(in: .whitespaces).isEmpty { return .title }
    if episode.audio == nil { return .audio }
    return nil
  }

  /// The scheduled episode that goes out soonest after `now`.
  static func next(_ episodes: [Episode], now: Date) -> Episode? {
    episodes.filter { $0.state == .scheduled && ($0.publishAt ?? .distantPast) > now }
      .min { ($0.publishAt ?? now) < ($1.publishAt ?? now) }
  }

  /// The number a new episode takes: one more than the highest.
  static func nextNumber(_ episodes: [Episode]) -> Int {
    (episodes.map(\.number).max() ?? 0) + 1
  }

  /// A trim held inside a recording, with at least one second kept.
  static func clampTrim(start: Double, end: Double, seconds: Double) -> Trim {
    let whole = max(1, seconds.rounded(.down))
    let from = min(max(0, start.rounded()), whole - 1)
    let to = min(whole, max(from + 1, end.rounded()))
    return Trim(start: from, end: to)
  }
}

// MARK: - Colour

enum Palette {
  /// A colour as hex, from its three channels.
  static func hex(_ r: Double, _ g: Double, _ b: Double) -> String {
    String(format: "#%02X%02X%02X", Int(r.rounded()), Int(g.rounded()), Int(b.rounded()))
  }

  /// A hex colour's three channels, or nil when it is not `#RRGGBB`.
  static func rgb(_ hex: String) -> (Int, Int, Int)? {
    let digits = hex.hasPrefix("#") ? String(hex.dropFirst()) : hex
    guard digits.count == 6, let value = Int(digits, radix: 16) else { return nil }
    return ((value >> 16) & 0xFF, (value >> 8) & 0xFF, value & 0xFF)
  }

  /// How light a colour looks, from 0 to 255.
  static func lightness(_ r: Double, _ g: Double, _ b: Double) -> Double {
    0.2126 * r + 0.7152 * g + 0.0722 * b
  }

  /// Up to `size` colours of a run of RGBA pixels, as hex, lightest first. The
  /// pixels are grouped into coarse cells of colour, and the fullest cells that
  /// differ enough from each other are kept. Mostly clear pixels are left out.
  static func of(rgba pixels: [UInt8], size: Int = 5) -> [String] {
    struct Cell {
      var r = 0.0, g = 0.0, b = 0.0, count = 0.0
    }
    var cells: [Int: Cell] = [:]
    var index = 0
    while index + 3 < pixels.count {
      let r = Int(pixels[index])
      let g = Int(pixels[index + 1])
      let b = Int(pixels[index + 2])
      if pixels[index + 3] >= 128 {
        let key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
        var cell = cells[key] ?? Cell()
        cell.r += Double(r)
        cell.g += Double(g)
        cell.b += Double(b)
        cell.count += 1
        cells[key] = cell
      }
      index += 4
    }
    let ranked = cells.values.map {
      Cell(r: $0.r / $0.count, g: $0.g / $0.count, b: $0.b / $0.count, count: $0.count)
    }.sorted { $0.count > $1.count }
    var chosen: [Cell] = []
    for cell in ranked where chosen.count < size {
      let near = chosen.contains {
        ((($0.r - cell.r) * ($0.r - cell.r)) + (($0.g - cell.g) * ($0.g - cell.g))
          + (($0.b - cell.b) * ($0.b - cell.b))).squareRoot() < 48
      }
      if !near { chosen.append(cell) }
    }
    return chosen.sorted { lightness($0.r, $0.g, $0.b) > lightness($1.r, $1.g, $1.b) }
      .map { hex($0.r, $0.g, $0.b) }
  }
}

// MARK: - Writing numbers and dates

enum Format {
  private static let locale = Locale(identifier: "en_GB")

  private static func number(_ value: Double, digits: Int) -> String {
    let format = NumberFormatter()
    format.locale = locale
    format.numberStyle = .decimal
    format.maximumFractionDigits = digits
    return format.string(from: NSNumber(value: value)) ?? String(value)
  }

  /// A size in bytes as a person reads it: "812 KB", "2.4 MB".
  static func bytes(_ bytes: Int) -> String {
    let value = Double(bytes)
    if value < 1000 { return "\(number(value, digits: 0)) B" }
    if value < 1_000_000 { return "\(number(value / 1000, digits: 0)) KB" }
    if value < 1_000_000_000 { return "\(number(value / 1_000_000, digits: 1)) MB" }
    return "\(number(value / 1_000_000_000, digits: 1)) GB"
  }

  /// A count with its thousands grouped.
  static func count(_ count: Int) -> String { number(Double(count), digits: 0) }

  /// A length in seconds as a clock: "0:07", "1:05".
  static func clock(_ seconds: Double) -> String {
    let total = max(0, Int(seconds.rounded()))
    return "\(total / 60):\(String(format: "%02d", total % 60))"
  }

  /// A length in seconds in words: "42 seconds", "1 minute 5 seconds".
  static func length(_ seconds: Double) -> String {
    let total = max(0, Int(seconds.rounded()))
    let minutes = total / 60
    let rest = total % 60
    let unit = { (count: Int, word: String) in "\(count) \(word)\(count == 1 ? "" : "s")" }
    if minutes == 0 { return unit(rest, "second") }
    return rest == 0
      ? unit(minutes, "minute") : "\(unit(minutes, "minute")) \(unit(rest, "second"))"
  }

  /// A day: "3 Dec 2026".
  static func day(_ date: Date) -> String {
    let format = DateFormatter()
    format.locale = locale
    format.setLocalizedDateFormatFromTemplate("d MMM yyyy")
    return format.string(from: date)
  }

  /// A day and a time: "Fri 4 Dec, 07:30".
  static func dayTime(_ date: Date) -> String {
    let format = DateFormatter()
    format.locale = locale
    format.dateFormat = "EEE d MMM, HH:mm"
    return format.string(from: date)
  }

  /// A moment as ISO 8601 text, as the members read one.
  static func iso(_ date: Date) -> String {
    ISO8601DateFormatter().string(from: date)
  }

  /// A picture's dimensions: "1500 × 1000".
  static func size(_ width: Int, _ height: Int) -> String { "\(width) × \(height)" }

  /// A width over a height as the nearest common ratio, or the two reduced.
  static func ratio(_ width: Int, _ height: Int) -> String {
    let value = Double(width) / Double(max(1, height))
    let known: [(String, Double)] = [
      ("1:1", 1), ("4:3", 4.0 / 3), ("3:4", 3.0 / 4), ("3:2", 3.0 / 2), ("2:3", 2.0 / 3),
      ("16:9", 16.0 / 9), ("9:16", 9.0 / 16), ("4:5", 4.0 / 5), ("5:4", 5.0 / 4),
    ]
    return known.first { abs($0.1 - value) < 0.02 }?.0 ?? "\(number(value, digits: 1)):1"
  }
}
