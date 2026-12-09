// The library's search, filters, order and pages, the show's chapters and
// transcript, the palette, the sounds and the notes' markup.

import Foundation
import PolymorphUI
import XCTest

@testable import FernlightApp

@MainActor
final class LogicTests: XCTestCase {
  func testSearchReadsNamesDescriptionsAndTagsWithoutAccents() {
    let app = Fixture.app()
    var query = Query()
    query.text = "sea"
    let found = Library.find(app.pictures, query)
    XCTAssertFalse(found.isEmpty)
    XCTAssertTrue(found.allSatisfy { Library.matchesText($0, "SEA") })
    query.text = "zzz nothing"
    XCTAssertTrue(Library.find(app.pictures, query).isEmpty)
  }

  func testViewsAlbumsAndTagsNarrowTheLibrary() {
    let app = Fixture.app()
    var query = Query()
    XCTAssertEqual(Library.find(app.pictures, query).count, 47)
    query.view = .deleted
    XCTAssertEqual(Library.find(app.pictures, query).count, 2)
    query.view = .starred
    XCTAssertTrue(Library.find(app.pictures, query).allSatisfy(\.starred))
    query = Query()
    query.album = "tideline"
    XCTAssertTrue(Library.find(app.pictures, query).allSatisfy { $0.albumId == "tideline" })
    query.album = Query.unsorted
    XCTAssertTrue(Library.find(app.pictures, query).allSatisfy { $0.albumId == nil })
    let tag = Library.tags(app.live)[0]
    query = Query()
    query.tags = [tag.tag]
    XCTAssertEqual(Library.find(app.pictures, query).count, tag.count)
  }

  func testSortsAndPages() {
    let app = Fixture.app()
    var query = Query()
    query.sort = .name
    let names = Library.find(app.pictures, query).map(\.name)
    XCTAssertEqual(names, names.sorted { $0.localizedStandardCompare($1) == .orderedAscending })
    let page = Library.page(Array(1...47), 3, size: 24)
    XCTAssertEqual(page.page, 2)
    XCTAssertEqual(page.count, 2)
    XCTAssertEqual(page.items.count, 23)
    XCTAssertEqual(Library.page([Int](), 1, size: 24).count, 1)
  }

  func testNeighboursAndFreeNames() {
    let list = Fixture.app().live
    let around = Library.neighbours(list, list[1].id)
    XCTAssertEqual(around.previous?.id, list[0].id)
    XCTAssertEqual(around.next?.id, list[2].id)
    XCTAssertNil(Library.neighbours(list, list[0].id).previous)
    XCTAssertEqual(Library.freeName("Gull", taken: ["Gull", "Gull (2)"]), "Gull (3)")
    XCTAssertEqual(Library.name(fromFile: "IMG_0042.heic"), "IMG 0042")
  }

  func testTheChapterAndTheLineHeard() throws {
    let kelp = try XCTUnwrap(Fixture.app().episode("kelp-forest"))
    let first = try XCTUnwrap(kelp.chapters.min { $0.start < $1.start })
    XCTAssertEqual(Show.chapter(at: first.start, in: kelp.chapters)?.id, first.id)
    let line = try XCTUnwrap(kelp.transcript.first)
    XCTAssertEqual(Show.line(at: line.start, in: kelp.transcript)?.id, line.id)
  }

  func testAChapterIsRefusedForEachFault() {
    let others = [Chapter(id: "a", title: "Open", start: 0, duration: 10)]
    XCTAssertEqual(Show.fault(Chapter(id: "", title: " ", start: 20, duration: 5), among: others, total: 60), .title)
    XCTAssertEqual(Show.fault(Chapter(id: "", title: "B", start: 20, duration: 0), among: others, total: 60), .length)
    XCTAssertEqual(Show.fault(Chapter(id: "", title: "B", start: 55, duration: 10), among: others, total: 60), .pastEnd)
    XCTAssertEqual(Show.fault(Chapter(id: "", title: "B", start: 5, duration: 10), among: others, total: 60), .overlap)
    XCTAssertNil(Show.fault(Chapter(id: "", title: "B", start: 10, duration: 10), among: others, total: 60))
    XCTAssertEqual(Show.afterChapters(others), 10)
  }

  func testATrimKeepsAtLeastASecondInsideTheTake() {
    let held = Show.clampTrim(start: 30, end: 10, seconds: 20)
    XCTAssertGreaterThanOrEqual(held.start, 0)
    XCTAssertLessThanOrEqual(held.end, 20)
    XCTAssertGreaterThanOrEqual(held.end - held.start, 1)
  }

  func testThePaletteOfOneColourIsThatColour() {
    let pixels: [UInt8] = (0..<64).flatMap { _ -> [UInt8] in [0x33, 0x66, 0x99, 255] }
    XCTAssertEqual(Palette.of(rgba: pixels), ["#336699"])
    XCTAssertEqual(Palette.hex(51, 102, 153), "#336699")
    XCTAssertTrue(Palette.rgb("#336699")! == (51, 102, 153))
    XCTAssertNil(Palette.rgb("blue"))
  }

  func testASoundIsTheSameFromItsSeedAndReadsBackFromItsFile() throws {
    let one = Synth.render(seed: 42, seconds: 1)
    XCTAssertEqual(one, Synth.render(seed: 42, seconds: 1))
    XCTAssertNotEqual(one, Synth.render(seed: 43, seconds: 1))
    XCTAssertEqual(one.count, Synth.rate)
    let back = try XCTUnwrap(Synth.decode(Synth.wav(one)))
    XCTAssertEqual(back.rate, Synth.rate)
    XCTAssertEqual(back.samples.count, one.count)
    XCTAssertEqual(Synth.slice(one, start: 0.25, end: 0.75).count, Synth.rate / 2)
  }

  func testTheNotesMarkupReadsBackAsTheSameDocument() throws {
    for episode in Fixture.app().episodes where !Markup.isEmpty(episode.notes) {
      let text = Markup.text(episode.notes)
      XCTAssertEqual(Markup.text(Markup.read(text)), text, episode.id)
    }
    let doc = Markup.read("## Where\n\nOn the **pier**.\n\n- gulls\n- terns")
    XCTAssertEqual(Markup.blocks(doc).count, 3)
    XCTAssertTrue(Markup.isEmpty(Markup.read("  \n")))
  }

  func testTheWordsReadAsTheWebsDo() {
    XCTAssertEqual(Format.clock(75), "1:15")
    XCTAssertEqual(Format.size(1600, 900), "1600 × 900")
    XCTAssertEqual(Words.Library.results(1), "1 picture")
    XCTAssertEqual(Words.Upload.add(2), "Add 2 pictures")
  }
}
