// What the app's screens share: the conversions between the core's values and
// the members', the options fields offer, the addresses a citation follows,
// the page a missing record shows, and the density the person chose.

import Foundation
import PolymorphUI
import SwiftUI

/// A Select's option.
func option(_ value: String, _ label: String, description: String? = nil) -> PMSelectOptionEntry {
  .option(PMSelectOption(value: value, label: label, description: description))
}

/// A Menu's item.
func item(
  _ label: String, _ icon: PMIconRole, danger: Bool = false,
  _ onSelect: @escaping @MainActor () -> Void
) -> PMMenuEntry {
  .item(PMMenuItemEntry(label: label, icon: icon, tone: danger ? .danger : nil, onSelect: onSelect))
}

/// A role the data names by its web name (`ledger`, `terminal`), or a document's when it names none.
func iconOf(_ name: String) -> PMIconRole {
  PMIconRole(rawValue: name) ?? .document
}

extension ArtifactKind {
  var icon: PMIconRole {
    switch self {
    case .document: .document
    case .code: .codeBlock
    case .table: .table
    // The roles have no chart; a ledger is the nearest meaning, figures in columns.
    case .chart: .ledger
    case .screen: .artifact
    }
  }

  var label: String { Words.Artifact.kinds[self] ?? rawValue }

  /// The pane's kind, which names what the pane holds to VoiceOver.
  var pane: PMArtifactPaneKind {
    switch self {
    case .document: .document
    case .code: .code
    case .table, .chart: .data
    case .screen: .preview
    }
  }
}

extension SourceKind {
  var label: String { Words.Library.kinds[self] ?? rawValue }
}

extension JSONValue {
  /// The value as the members read JSON.
  var member: PMJSONValue {
    switch self {
    case .string(let text): .string(text)
    case .number(let number): .number(number)
    case .bool(let flag): .bool(flag)
    case .null: .null
    case .array(let elements): .array(elements.map(\.member))
    case .object(let members): .object(members.map { PMJSONMember($0.key, $0.value.member) })
    }
  }
}

/// The addresses the app writes in Markdown's citations and follows when one is pressed.
enum Links {
  private static let source = "understory://source/"

  static func source(_ id: String, _ paragraph: Int?) -> String {
    source + id + (paragraph.map { "#\($0)" } ?? "")
  }

  /// The source and paragraph an address names, or nil when it is not one of the app's.
  static func parse(_ href: String) -> (sourceId: String, paragraph: Int?)? {
    guard href.hasPrefix(source) else { return nil }
    let rest = href.dropFirst(source.count)
    let parts = rest.split(separator: "#", maxSplits: 1)
    guard let id = parts.first else { return nil }
    return (String(id), parts.count > 1 ? Int(parts[1]) : nil)
  }
}

extension Source {
  /// The source as Citation and SourceList take it. The address is the app's own, which the
  /// router follows.
  func citation(_ paragraph: Int? = nil) -> PMCitationSource {
    PMCitationSource(
      title: title, href: Links.source(id, paragraph), domain: origin,
      snippet: paragraph.flatMap {
        paragraphs.indices.contains($0) ? TextKit.clip(paragraphs[$0], 160) : nil
      })
  }
}

/// A reply's cited passages as SourceList and Markdown take them, in the order `[n]` numbers them.
func citations(_ workspace: Workspace, _ message: Message) -> [PMCitationSource] {
  message.cites.map { cite in
    workspace.source(cite.sourceId)?.citation(cite.paragraph)
      ?? PMCitationSource(title: Words.Turn.removedSource, snippet: Words.Passages.removed)
  }
}

/// How many conversations cite a source.
func citedIn(_ workspace: Workspace, _ sourceId: String) -> Int {
  workspace.conversations.filter { conversation in
    conversation.messages.contains { message in message.cites.contains { $0.sourceId == sourceId } }
  }.count
}

/// When a project was last talked about: its latest conversation's last change.
func lastActivity(_ workspace: Workspace, _ projectId: String) -> Date? {
  workspace.conversations.filter { $0.projectId == projectId }.map(\.updatedAt).max()
}

extension View {
  /// The app's own addresses, followed by its router: a citation's mark pushes the source at
  /// its paragraph. Any other address opens as the system opens it.
  func followsLinks(_ app: AppModel) -> some View {
    environment(
      \.openURL,
      OpenURLAction { url in
        guard let (sourceId, paragraph) = Links.parse(url.absoluteString) else {
          return .systemAction
        }
        app.router.open(.sourceView(sourceId: sourceId, paragraph: paragraph))
        return .handled
      })
  }

  /// The page at the density the person chose, or the pairing's own. A DensityScope is rung 2 of
  /// the exception ladder: the person asks for more or less room, as the web's setting does.
  @ViewBuilder
  func density(_ density: Density) -> some View {
    switch density {
    case .system: self
    case .compact: PMDensityScope(value: .compact) { self }
    case .standard: PMDensityScope(value: .standard) { self }
    case .comfortable: PMDensityScope(value: .comfortable) { self }
    }
  }
}

/// What a screen shows when the record it names is not there, with the way back.
struct Missing: View {
  let title: String
  let body_: String
  let back: String
  let onBack: @MainActor () -> Void

  init(_ title: String, _ body: String, back: String, onBack: @escaping @MainActor () -> Void) {
    self.title = title
    body_ = body
    self.back = back
    self.onBack = onBack
  }

  var body: some View {
    PMListPage(
      loadStatus: .empty, title: Words.Missing.title,
      emptyState: PMEmptyStateProps(
        title: title, icon: .search, description: body_,
        action: AnyView(
          PMButton(label: back, appearance: .outlineNeutral, icon: .back, onClick: onBack)))
    ) {
      EmptyView()
    }
  }
}
