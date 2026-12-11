// The engine's rule for an address from content (`contentAddress`, `sourceDomain` and
// `markdownImageShown` in `packages/engine`), which Markdown's links and pictures and a cited
// source's link follow, as on the web.
//
// Content is text the application did not write: a model's reply, or a source a retrieval step
// or a tool result named. Text the model read can steer what it writes, so an address in content
// is chosen by whoever wrote that text. An address from content is one of four schemes (`http`,
// `https`, `mailto`, `tel`) or a path inside the application (`/x`, `./x`, `../x`, `?x`, `#x`),
// read after the spaces at its ends are stripped. Anything else is refused: another scheme, `//x`
// and the other forms a browser reads as another host, a bare name, an empty address, and an
// address that holds a control character anywhere. A refused address draws no link and no
// picture. `ContentAddressTests` holds this file to the engine's table of cases.

import Foundation

enum PMContentAddress {
  /// The schemes an address from content may name.
  static let schemes: Set<String> = ["http", "https", "mailto", "tel"]

  /// The address content may hold, without the spaces at its ends, or `nil` when it is refused.
  static func check(_ raw: String?) -> String? {
    guard let raw else { return nil }
    let scalars = Array(raw.unicodeScalars)
    if scalars.contains(where: { ("\u{0}"..."\u{1F}").contains($0) || $0 == "\u{7F}" }) {
      return nil
    }
    // The spaces at the ends, which a URL parser strips.
    guard let first = scalars.firstIndex(where: { $0 != " " }),
      let last = scalars.lastIndex(where: { $0 != " " })
    else { return nil }
    var address = ""
    address.unicodeScalars.append(contentsOf: scalars[first...last])
    if let scheme = Self.scheme(of: address) {
      return schemes.contains(scheme.lowercased()) ? address : nil
    }
    return relative(address) ? address : nil
  }

  /// The scheme at the start of an address, as RFC 3986 spells one: a letter, then letters,
  /// digits, `+`, `.` or `-`, up to a colon. `/a:b` and `#x:y` name none.
  private static func scheme(of address: String) -> String? {
    var name = ""
    for scalar in address.unicodeScalars {
      if scalar == ":" { return name.isEmpty ? nil : name }
      let letter = ("a"..."z").contains(scalar) || ("A"..."Z").contains(scalar)
      let other = ("0"..."9").contains(scalar) || ["+", ".", "-"].contains(scalar)
      guard letter || (!name.isEmpty && other) else { return nil }
      name.unicodeScalars.append(scalar)
    }
    return nil
  }

  /// A path inside the application: `/x` (not `//x` or `/\x`), `./x`, `../x`, `?x` or `#x`.
  private static func relative(_ address: String) -> Bool {
    if address.hasPrefix("?") || address.hasPrefix("#") { return true }
    if address.hasPrefix("./") || address.hasPrefix("../") { return true }
    guard address.hasPrefix("/") else { return false }
    // `//x` and `/\x` name another host.
    let next = address.unicodeScalars.dropFirst().first
    return next != "/" && next != "\\"
  }

  /// The host an `http` or `https` address names, as the web's URL parser reads one: after the
  /// slashes or backslashes that follow the scheme, up to the path, the query or the fragment,
  /// without a user's name or a port, lower case and without a trailing dot. `nil` for any other
  /// address, which names no host (`/x`, `mailto:`, `tel:`). The Android port reads it the same
  /// way, so the two platforms compare one host one way.
  static func host(of address: String) -> String? {
    guard let scheme = Self.scheme(of: address)?.lowercased(),
      scheme == "http" || scheme == "https"
    else { return nil }
    var rest = Substring(address.dropFirst(scheme.count + 1))
    while let first = rest.first, first == "/" || first == "\\" { rest.removeFirst() }
    let authority = rest.prefix { !["/", "\\", "?", "#"].contains($0) }
    var host = authority
    if let at = authority.lastIndex(of: "@") { host = authority[authority.index(after: at)...] }
    if host.hasPrefix("[") {
      if let close = host.firstIndex(of: "]") { host = host[...close] }
    } else if let colon = host.lastIndex(of: ":"),
      host[host.index(after: colon)...].allSatisfy({ $0.isASCII && $0.isNumber })
    {
      host = host[..<colon]
    }
    var name = host.lowercased()
    if name.hasSuffix(".") { name.removeLast() }
    return name.isEmpty ? nil : name
  }

  /// A host without a leading `www.`.
  private static func bare(_ host: String) -> String {
    host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
  }

  /// The domain a source shows beside its link: the application's when it is the link's host or
  /// a parent of it, ignoring a leading `www.` on either, and the link's own host otherwise. A
  /// source whose link is refused, or names no host, draws no link to disagree with, so its
  /// domain is shown as written.
  static func sourceDomain(href: String?, domain: String?) -> String? {
    guard let domain else { return nil }
    guard let address = check(href), let linkHost = Self.host(of: address) else { return domain }
    let linked = bare(linkHost)
    let trimmed = domain.trimmingCharacters(in: .whitespaces)
    // More than a host's name reads as one host and names another (`a.org@b.net`).
    if trimmed.contains(where: { $0.isWhitespace || "/\\?#@:".contains($0) }) { return linked }
    guard let named = Self.host(of: "https://\(trimmed)") else { return linked }
    let shown = bare(named)
    return linked == shown || linked.hasSuffix(".\(shown)") ? domain : linked
  }

  /// Whether Markdown draws a picture at `source`, an address the rule already passed, under
  /// `images`: every picture, none, or those whose `http` or `https` host is listed, compared
  /// exactly. A relative picture names no host, so a list refuses it.
  static func pictureShown(_ source: String, images: PMMarkdownImages?) -> Bool {
    switch images ?? .allowed {
    case .allowed: return true
    case .refused: return false
    case .hosts(let listed):
      guard let pictured = Self.host(of: source) else { return false }
      return listed.contains { entry in
        Self.host(of: "https://\(entry.trimmingCharacters(in: .whitespaces))") == pictured
      }
    }
  }
}
