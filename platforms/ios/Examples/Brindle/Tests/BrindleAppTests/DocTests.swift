// The document's reading: parts, outline, lines, anchors and the markup a
// person edits in.

import XCTest

@testable import BrindleApp

@MainActor
final class DocTests: XCTestCase {
  func testThePartsOfAPageWithATableAndACallout() throws {
    let app = Fixture.app()
    let page = try XCTUnwrap(app.page("hb-first-week"))
    let parts = page.body.parts
    XCTAssertTrue(parts.contains { if case .table(let head, _, _) = $0 { head == ["Time", "What", "With"] } else { false } })
    let welcome = try XCTUnwrap(app.page("hb-welcome"))
    XCTAssertTrue(welcome.body.parts.contains { if case .callout(.info, "Note", _) = $0 { true } else { false } })
    XCTAssertEqual(page.body.outline.first?.label, "Before you arrive")
    XCTAssertEqual(page.body.outline.first?.id, "before-you-arrive")
  }

  func testTheMarkupReadsBackAsTheSameWords() throws {
    let app = Fixture.app()
    for page in app.pages {
      let text = Markup.write(page.body, sources: page.sources)
      let back = Markup.read(text, people: app.people, sources: page.sources)
      XCTAssertEqual(back.plain, page.body.plain, page.id)
      XCTAssertEqual(back.mentions, page.body.mentions, page.id)
      XCTAssertEqual(back.parts.count, page.body.parts.count, page.id)
    }
  }

  func testAnAnchorOnASentenceMarksOnlyItsWords() throws {
    let app = Fixture.app()
    let page = try XCTUnwrap(app.page("hb-how"))
    let sentence = try XCTUnwrap(page.body.sentences.dropFirst().first)
    let marked = page.body.annotating(sentence, id: "t-test")
    XCTAssertEqual(marked.plain, page.body.plain)
    XCTAssertTrue(marked.annotations.contains("t-test"))
    var words = ""
    marked.mapInlines { inline in
      if inline.marks.contains(.annotation("t-test")) { words += inline.words }
      return inline
    }
    XCTAssertEqual(words, sentence.text)
    XCTAssertFalse(marked.removingAnnotation("t-test").annotations.contains("t-test"))
  }

  func testEverySeededThreadIsAnchoredInItsPage() throws {
    let app = Fixture.app()
    XCTAssertEqual(app.threads.count, 19)
    for thread in app.threads {
      let page = try XCTUnwrap(app.page(thread.pageId))
      XCTAssertTrue(page.body.annotations.contains(thread.id), thread.id)
    }
  }

  func testLineChangesCountAChangedLineAsOneOfEach() {
    let changes = Doc.lineChanges("a\nb\nc", "a\nB\nc\nd")
    XCTAssertEqual(changes.added, 2)
    XCTAssertEqual(changes.removed, 1)
  }

  func testATableReadsItsNumericColumns() {
    let table = Doc.readTable("Plan | Seats | Price\nDepot | 10 | £240\nNetwork | 50 | £900")
    XCTAssertEqual(table.head, ["Plan", "Seats", "Price"])
    XCTAssertEqual(table.numeric, [false, true, true])
  }
}
