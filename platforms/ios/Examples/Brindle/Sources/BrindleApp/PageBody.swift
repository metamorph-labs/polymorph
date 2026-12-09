// A page's document, drawn part by part, as the web app's `parts/PageBody.tsx`
// draws it: headings a table of contents can scroll to, each with a way to
// copy a link to it, prose in RichTextContent with its comment anchors, tables
// in Table and callouts in Alert. A mention is a link to the person; a
// citation is Citation, which opens the source.

import PolymorphUI
import SwiftUI

/// What a reader can do with a page's comment anchors.
struct Commenting {
  /// The threads whose anchors are drawn.
  var open: [String]
  var active: String?
  var onSelect: @MainActor (String) -> Void
}

struct PageBody: View {
  @Environment(AppModel.self) private var app
  let doc: Doc
  let sources: [Source]
  var size: PMRichTextContentSize = .md
  /// The page's link, which a heading's copied link is made from. Absent,
  /// headings carry no copy control.
  var address: String?
  var commenting: Commenting?
  /// Where a citation of a source outside the wiki goes: the page's source list.
  var onSources: (@MainActor () -> Void)?

  var body: some View {
    PMStack(gap: .s8) {
      ForEach(Array(sections.enumerated()), id: \.offset) { _, groups in
        PMStack(gap: .s6) {
          ForEach(Array(groups.enumerated()), id: \.offset) { _, group in
            PMStack(gap: .s4) {
              ForEach(Array(group.enumerated()), id: \.offset) { _, part in
                draw(part)
              }
            }
          }
        }
      }
    }
  }

  /// A section is a top-level heading with what follows it, and a deeper
  /// heading starts a group inside it, so the space above a heading is wider
  /// than the space under it.
  private var sections: [[[Part]]] {
    var out: [[[Part]]] = []
    for part in doc.parts {
      if case .heading(_, let level, _) = part {
        if level == 1 || out.isEmpty { out.append([[part]]) } else { out[out.count - 1].append([part]) }
      } else if out.isEmpty {
        out.append([[part]])
      } else {
        out[out.count - 1][out[out.count - 1].count - 1].append(part)
      }
    }
    return out
  }

  @ViewBuilder
  private func draw(_ part: Part) -> some View {
    switch part {
    case .heading(let id, let level, let text):
      PMInline(gap: .s2, align: .center) {
        PMHeading(text, level: Self.level(level), id: id)
        if let address {
          PMCopyButton(
            value: "\(address)#\(id)", label: Words.Page.copyLink(text),
            copiedLabel: Words.Page.copied, size: .sm)
        }
      }
      .id(id)
    case .prose(_, _, let piece):
      PMRichTextContent(
        value: piece.json, size: size, entity: entity, onNavigate: navigate,
        annotations: commenting?.open ?? [], activeAnnotation: commenting?.active,
        onAnnotationSelect: commenting?.onSelect)
    case .table(let head, let rows, let numeric):
      PMTable(caption: Words.Page.tableCaption(head.joined(separator: ", "))) {
        PMTable.Row {
          ForEach(Array(head.enumerated()), id: \.offset) { column, text in
            PMTable.Header(numeric: numeric[column]) { Text(verbatim: text) }
          }
        }
        ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
          PMTable.Row {
            ForEach(Array(row.enumerated()), id: \.offset) { column, text in
              PMTable.Cell(numeric: numeric[column]) { Text(verbatim: text) }
            }
          }
        }
      }
    case .callout(let tone, let title, let piece):
      PMAlert(tone: Self.tone(tone), title: Words.callouts[title] ?? title) {
        PMRichTextContent(
          value: piece.json, size: .sm, entity: entity, onNavigate: navigate, annotations: [])
      }
    }
  }

  private static func level(_ depth: Int) -> PMHeadingLevel {
    switch depth {
    case 1: .level2
    case 2: .level3
    default: .level4
    }
  }

  private static func tone(_ tone: CalloutTone) -> PMAlertTone {
    switch tone {
    case .info: .info
    case .success: .success
    case .warning: .warning
    case .danger: .danger
    }
  }

  /// A mention is a link to the person; a citation is Citation.
  private func entity(_ node: PMRichTextEntity) -> PMContent {
    switch node.kind {
    case "person":
      return PMContent(
        PMLink(node.label, href: "person:\(node.id)", onNavigate: { _ in navigate("person:\(node.id)") }))
    case "cite":
      guard let index = sources.firstIndex(where: { $0.id == node.id }) else {
        return PMRichTextContent.entityToken(node)
      }
      let source = sources[index]
      return PMContent(
        PMCitation(
          index: Double(index + 1),
          source: PMCitationSource(
            title: source.title, href: source.href.map { "page:\($0)" } ?? "source:\(source.id)",
            domain: source.origin, snippet: source.snippet),
          onNavigate: { navigate($0) }))
    default:
      return PMRichTextContent.entityToken(node)
    }
  }

  /// Follows a link inside the wiki: a page, a person or a source.
  private func navigate(_ target: String) {
    var path = target
    if path.hasPrefix("page:") { path = String(path.dropFirst(5)) }
    if path.hasPrefix("person:") {
      app.router.open(.person(String(path.dropFirst(7))))
    } else if path.hasPrefix("source:") {
      onSources?()
    } else if path.hasPrefix("/pages/") {
      let id = path.dropFirst(7).split(separator: "#").first.map(String.init) ?? ""
      app.router.open(.page(id))
    } else if path.hasPrefix("/spaces/") {
      app.router.open(.space(String(path.dropFirst(8).split(separator: "/").first ?? "")))
    } else if path.hasPrefix("/people/") {
      app.router.open(.person(String(path.dropFirst(8))))
    }
  }
}

/// A term and its words, for a DescriptionList.
func fact(_ term: String, _ detail: String) -> PMDescriptionListItem {
  PMDescriptionListItem(term: term, detail: PMContent(Text(verbatim: detail)))
}
