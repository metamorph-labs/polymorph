// The seed as the app reads it, and the studio's acts on it: each changes
// what it says, says so, and the ones that offer Undo put everything back.

import Foundation
import XCTest

@testable import FernlightApp

@MainActor
final class ModelTests: XCTestCase {
  func testTheSeedReadsAsTheWebStudio() throws {
    let app = Fixture.app()
    XCTAssertEqual(app.pictures.count, 49)
    XCTAssertEqual(app.pictures.filter(\.isDeleted).count, 2)
    XCTAssertEqual(app.albums.count, 12)
    XCTAssertEqual(app.episodes.count, 12)
    XCTAssertEqual(app.people.count, 5)
    XCTAssertTrue(try XCTUnwrap(app.picture("harbour-crane")).isLost)
    XCTAssertEqual(app.seed.flakyEpisode, "fog-signal")
    let kelp = try XCTUnwrap(app.episode("kelp-forest"))
    XCTAssertEqual(kelp.state, .published)
    XCTAssertEqual(kelp.chapters.count, 4)
    XCTAssertNotNil(kelp.audio)
    XCTAssertLessThan(try XCTUnwrap(kelp.publishedAt), Fixture.now)
    let terns = try XCTUnwrap(app.episode("terns"))
    XCTAssertGreaterThan(try XCTUnwrap(terns.publishAt), Fixture.now)
  }

  func testTheNextReleaseIsTheSoonestScheduledEpisode() {
    let app = Fixture.app()
    let next = Show.next(app.episodes, now: Fixture.now)
    XCTAssertEqual(next?.state, .scheduled)
    let soonest = app.episodes.filter { $0.state == .scheduled }.compactMap(\.publishAt).min()
    XCTAssertEqual(next?.publishAt, soonest)
  }

  func testDeletingPicturesCanBeUndone() throws {
    let app = Fixture.app()
    let ids = ["saltmarsh-first-light"]
    app.trash(ids)
    XCTAssertTrue(try XCTUnwrap(app.picture(ids[0])).isDeleted)
    XCTAssertEqual(app.flash?.undoable, true)
    app.undo()
    XCTAssertFalse(try XCTUnwrap(app.picture(ids[0])).isDeleted)
    XCTAssertEqual(app.flash?.title, Words.Toasts.undone)
  }

  func testATrashedCoverLeavesItsAlbumWithoutOne() throws {
    let app = Fixture.app()
    let album = try XCTUnwrap(app.albums.first { $0.coverId != nil })
    let cover = try XCTUnwrap(album.coverId)
    app.trash([cover])
    XCTAssertNil(app.album(album.id)?.coverId)
  }

  func testDeletingForGoodTakesTheCoverOffEpisodes() throws {
    let app = Fixture.app()
    let episode = try XCTUnwrap(app.episodes.first { $0.coverId != nil })
    let cover = try XCTUnwrap(episode.coverId)
    app.purge([cover])
    XCTAssertNil(app.picture(cover))
    XCTAssertNil(app.episode(episode.id)?.coverId)
    XCTAssertFalse(app.canUndo)
  }

  func testMovingAndTagging() throws {
    let app = Fixture.app()
    let id = "saltmarsh-first-light"
    app.move([id], to: "crew")
    XCTAssertEqual(app.picture(id)?.albumId, "crew")
    app.tag([id], add: [" Gulls ", "gulls"])
    XCTAssertEqual(app.picture(id)?.tags.filter { $0 == "gulls" }.count, 1)
    app.setTags(id, ["a", "A", "b"])
    XCTAssertEqual(app.picture(id)?.tags, ["a", "b"])
  }

  func testAnAlbumIsMadeEditedAndDeletedWithItsPicturesKept() throws {
    let app = Fixture.app()
    let id = app.createAlbum(name: " Winter swims ", description: "Cold", accent: "#336699")
    XCTAssertEqual(app.album(id)?.name, "Winter swims")
    XCTAssertTrue(app.albumNameTaken("winter swims"))
    XCTAssertFalse(app.albumNameTaken("winter swims", except: id))
    app.move(["saltmarsh-first-light"], to: id)
    app.deleteAlbum(id)
    XCTAssertNil(app.album(id))
    XCTAssertNil(app.picture("saltmarsh-first-light")?.albumId)
    app.undo()
    XCTAssertNotNil(app.album(id))
    XCTAssertEqual(app.picture("saltmarsh-first-light")?.albumId, id)
  }

  func testAnEditIsANewVersionAndAnOlderOneIsRestored() throws {
    let app = Fixture.app()
    let id = "saltmarsh-first-light"
    let first = try XCTUnwrap(app.picture(id)).current
    var edit = first
    edit.id = "edit-1"
    edit.note = "Cropped to 1:1"
    app.addVersion(id, edit)
    XCTAssertEqual(app.picture(id)?.versions.count, 2)
    app.restoreVersion(id, first.id)
    let picture = try XCTUnwrap(app.picture(id))
    XCTAssertEqual(picture.versions.count, 3)
    XCTAssertEqual(picture.current.source, first.source)
    XCTAssertEqual(picture.current.note, Words.Photo.restoredNote(1))
  }

  func testACopyGetsAFreeName() throws {
    let app = Fixture.app()
    let source = try XCTUnwrap(app.picture("saltmarsh-first-light"))
    let one = try XCTUnwrap(app.addCopy(of: source.id, source.current))
    let two = try XCTUnwrap(app.addCopy(of: source.id, source.current))
    XCTAssertEqual(app.picture(one)?.name, "Saltmarsh at first light, copy")
    XCTAssertNotEqual(app.picture(two)?.name, app.picture(one)?.name)
  }

  func testAnEpisodeIsStartedScheduledPublishedAndDrafted() throws {
    let app = Fixture.app()
    let id = app.createEpisode(
      title: "Seals", number: Show.nextNumber(app.episodes), summary: "", hostId: "jun",
      guests: ["Ada"], coverId: nil)
    let made = try XCTUnwrap(app.episode(id))
    XCTAssertEqual(made.number, 13)
    XCTAssertEqual(made.state, .draft)
    XCTAssertEqual(Show.blocker(made), .audio)
    let at = Fixture.now.addingTimeInterval(86_400)
    app.schedule("terns", at: at)
    XCTAssertEqual(app.episode("terns")?.publishAt, at)
    app.publish("terns")
    XCTAssertEqual(app.episode("terns")?.state, .published)
    XCTAssertEqual(app.episode("terns")?.publishedAt, Fixture.now)
    app.undo()
    XCTAssertEqual(app.episode("terns")?.state, .scheduled)
    app.unpublish("kelp-forest")
    XCTAssertEqual(app.episode("kelp-forest")?.state, .draft)
    XCTAssertNil(app.episode("kelp-forest")?.publishedAt)
  }

  func testAScheduledEpisodeArrives() {
    let app = Fixture.app()
    app.arrive("terns")
    XCTAssertEqual(app.episode("terns")?.state, .published)
    XCTAssertNil(app.episode("terns")?.publishAt)
  }

  func testDuplicatingAndDeletingAnEpisode() throws {
    let app = Fixture.app()
    let copy = try XCTUnwrap(app.duplicate("kelp-forest"))
    let made = try XCTUnwrap(app.episode(copy))
    XCTAssertEqual(made.state, .draft)
    XCTAssertEqual(made.plays, 0)
    XCTAssertEqual(made.chapters, app.episode("kelp-forest")?.chapters)
    app.deleteEpisode(copy)
    XCTAssertNil(app.episode(copy))
    app.undo()
    XCTAssertNotNil(app.episode(copy))
  }

  func testATakeIsKeptUsedAndDeleted() throws {
    let app = Fixture.app()
    let samples = Synth.render(seed: 7, seconds: 2)
    app.addTake(to: "storm-glass", file: Synth.wav(samples), seconds: 2)
    let take = try XCTUnwrap(app.episode("storm-glass")?.takes.last)
    XCTAssertEqual(take.name, "Take 3")
    XCTAssertGreaterThan(app.keptBytes, 0)
    app.useTake("storm-glass", take.id)
    XCTAssertEqual(app.episode("storm-glass")?.audioTakeId, take.id)
    XCTAssertNotNil(app.media.sound(of: take))
    app.deleteTake("storm-glass", take.id)
    XCTAssertNil(app.episode("storm-glass")?.audioTakeId)
  }

  func testPreferencesAreEachAccounts() {
    let app = Fixture.app()
    app.setPrefs { $0.pageSize = 12 }
    XCTAssertEqual(app.prefs.pageSize, 12)
    app.signIn("jun")
    XCTAssertEqual(app.prefs.pageSize, 24)
  }

  func testResetPutsTheStudioBack() {
    let app = Fixture.app()
    app.trash(["saltmarsh-first-light"])
    app.deleteEpisode("kelp-forest")
    app.reset()
    XCTAssertEqual(app.pictures, app.seed.pictures)
    XCTAssertEqual(app.episodes, app.seed.episodes)
    XCTAssertEqual(app.me, "mara")
  }

  func testTheSessionOutlivesALaunch() throws {
    let file = Fixture.sessionFile()
    let app = Fixture.app(file: file)
    app.star(["saltmarsh-first-light"], true)
    app.pairing = "journal_umber"
    app.mode = .dark
    app.saveNow()
    let again = Fixture.app(signedIn: nil, file: file)
    XCTAssertEqual(again.me, "mara")
    XCTAssertEqual(again.picture("saltmarsh-first-light")?.starred, true)
    XCTAssertEqual(again.pairing, "journal_umber")
    XCTAssertEqual(again.mode, .dark)
  }

  func testAHeldStateWinsUntilRetried() async {
    let app = Fixture.app()
    XCTAssertEqual(app.shown("home", .ready), .loading)
    await app.visit("home")
    XCTAssertEqual(app.shown("home", .ready), .ready)
    app.forced = .empty
    XCTAssertEqual(app.shown("home", .ready), .empty)
    app.retry()
    XCTAssertEqual(app.shown("home", .ready), .ready)
  }

  func testTheFlakyEpisodeFailsOncePerLaunch() {
    let app = Fixture.app()
    XCTAssertTrue(app.failsFirst("fog-signal"))
    XCTAssertFalse(app.failsFirst("kelp-forest"))
    app.failed("fog-signal")
    XCTAssertFalse(app.failsFirst("fog-signal"))
  }
}
