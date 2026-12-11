#if os(macOS)
  import AppKit
  import ImageIO
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI

  /// What Lightbox, AudioPlayer and RecordButton do when a reader acts on them,
  /// read through the accessibility tree AppKit publishes, as an assistive
  /// client reads it. AudioPlayer plays silent recordings, so nothing is
  /// heard. The scene is `BehaviourTests.Scene`.
  @MainActor
  final class MediaBehaviourTests: XCTestCase {
    typealias Scene = BehaviourTests.Scene

    override func setUp() async throws {
      // SwiftUI builds its accessibility nodes once an assistive client asks;
      // setting `AXEnhancedUserInterface`, as such a client does, turns them on.
      _ = NSApplication.shared.perform(
        NSSelectorFromString("accessibilitySetValue:forAttribute:"),
        with: NSNumber(value: true), with: "AXEnhancedUserInterface" as NSString)
    }

    // MARK: Lightbox

    /// Three pictures with nothing to load, so each is Image's named fallback.
    private static let pictures = ["A harbour at dusk", "A pine ridge", "Red cliffs"].map {
      PMLightboxImage(src: "", alt: $0)
    }

    /// `lightbox.md`: previous and next move one picture and the position
    /// follows; previous is disabled on the first picture and next on the
    /// last, because the lightbox does not wrap.
    func testTheTravelButtonsMoveOnePictureAndStopAtTheEnds() throws {
      let words = PMStrings.lightboxMessages
      let scene = Scene(
        LightboxInPlace(label: "Photographs", images: Self.pictures),
        size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      let previous = try XCTUnwrap(scene.element(role: .button, named: words.previous))
      XCTAssertFalse(enabled(previous), "previous is enabled on the first picture")
      XCTAssertNotNil(scene.element(named: words.position(1, 3)))
      XCTAssertNotNil(scene.element(named: "A harbour at dusk"))

      press(try XCTUnwrap(scene.element(role: .button, named: words.next)))
      XCTAssertNotNil(scene.element(named: words.position(2, 3)), "next did not move")
      XCTAssertNotNil(scene.element(named: "A pine ridge"))
      XCTAssertTrue(enabled(try XCTUnwrap(scene.element(role: .button, named: words.previous))))

      press(try XCTUnwrap(scene.element(role: .button, named: words.next)))
      XCTAssertNotNil(scene.element(named: words.position(3, 3)))
      XCTAssertFalse(
        enabled(try XCTUnwrap(scene.element(role: .button, named: words.next))),
        "next is enabled on the last picture")

      press(try XCTUnwrap(scene.element(role: .button, named: words.previous)))
      XCTAssertNotNil(scene.element(named: words.position(2, 3)), "previous did not move")
    }

    /// One picture has nowhere to move: no previous, no next, no position.
    func testOnePictureDrawsNoTravelAndNoPosition() throws {
      let words = PMStrings.lightboxMessages
      let scene = Scene(
        LightboxInPlace(label: "Attachment preview", images: [Self.pictures[0]]),
        size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(role: .button, named: words.close))
      XCTAssertNil(scene.element(role: .button, named: words.previous))
      XCTAssertNil(scene.element(role: .button, named: words.next))
      XCTAssertNil(scene.element(named: words.position(1, 1)))
    }

    /// The arrow keys move one picture by the layout's direction: right to
    /// left, the left arrow moves to the next picture.
    func testTheArrowKeysMoveByTheLayoutsDirection() throws {
      let words = PMStrings.lightboxMessages
      for (direction, forward) in [
        (LayoutDirection.leftToRight, KeyEquivalent.rightArrow),
        (.rightToLeft, .leftArrow),
      ] {
        let scene = Scene(
          LightboxInPlace(label: "Photographs", images: Self.pictures)
            .environment(\.layoutDirection, direction),
          size: CGSize(width: 360, height: 640))
        defer { scene.close() }
        scene.press(key: forward)
        XCTAssertNotNil(
          scene.element(named: words.position(2, 3)), "\(direction): the arrow did not move")
        scene.press(key: forward == .rightArrow ? .leftArrow : .rightArrow)
        XCTAssertNotNil(
          scene.element(named: words.position(1, 3)), "\(direction): the arrow did not move back")
      }
    }

    /// A controlled lightbox reports a move and shows the app's `index`.
    func testAControlledLightboxReportsAMoveAndShowsTheAppsIndex() throws {
      let words = PMStrings.lightboxMessages
      var reported: [Double] = []
      let panel = PMLightboxPanel(
        props: PMLightboxProps(images: Self.pictures, label: "Photographs", index: 2), index: 2,
        travel: { reported.append(Double($0)) }, close: {})
      let scene = Scene(panel, size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(named: words.position(3, 3)))
      press(try XCTUnwrap(scene.element(role: .button, named: words.previous)))
      XCTAssertEqual(reported, [1])
    }

    /// `carousel.md`: the travel Buttons are "Previous slide" and "Next slide"
    /// when the app passes no names, the package's defaults.
    func testACarouselsTravelButtonsHaveDefaultNames() throws {
      let slides = ["One", "Two"].map {
        PMCarouselSlide(id: $0, label: $0, content: AnyView(Text($0)))
      }
      let scene = Scene(
        PMCarousel(props: PMCarouselProps(slides: slides, label: "Photographs")),
        size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      XCTAssertNotNil(scene.element(role: .button, named: PMStrings.carouselPrevious))
      XCTAssertNotNil(scene.element(role: .button, named: PMStrings.carouselNext))
      XCTAssertEqual(PMStrings.carouselNext, "Next slide")
    }

    /// `image.md`, Where the picture comes from: the app's loader is asked
    /// first, so a picture the app holds is drawn at once at its own size,
    /// and a `src` it does not hold is fetched as a URL.
    func testTheAppsLoaderGivesAPictureItHolds() throws {
      let held = NSImage(size: NSSize(width: 160, height: 100), flipped: false) { rect in
        NSColor.systemBlue.setFill()
        rect.fill()
        return true
      }
      var asked: [String] = []
      let loader = PMImageLoader { src in
        asked.append(src)
        return src == "harbour" ? Image(nsImage: held) : nil
      }
      let scene = Scene(
        VStack {
          PMImage(props: PMImageProps(src: "harbour", alt: "A harbour"))
          PMImage(props: PMImageProps(src: "ridge", alt: "A ridge"))
        }
        .environment(\.pmImageLoader, loader),
        size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      let harbour = (try XCTUnwrap(scene.element(named: "A harbour")) as AnyObject)
        .accessibilityFrame()
      XCTAssertEqual(harbour.width, 160, accuracy: 0.5)
      XCTAssertEqual(harbour.height, 100, accuracy: 0.5)
      XCTAssertTrue(asked.contains("harbour"))
      XCTAssertTrue(asked.contains("ridge"), "a src the loader does not hold is asked of it first")
    }

    /// `image.md`: `width` and `height` are the picture's size. Where nothing
    /// offers a width, as in a List item's leading mark, the box is that size;
    /// where less room is offered, it narrows at its ratio.
    func testAPictureWithAWidthAndHeightTakesThatSizeWhereNothingOffersOne() throws {
      // A List item's leading mark is drawn at its own size (`fixedSize`).
      let cover = NSHostingView(
        rootView: PMImage(props: PMImageProps(src: "", alt: "Cover", width: 24, height: 24))
          .fixedSize()
          .pmTheme(PMTheme.default)
      ).fittingSize
      XCTAssertEqual(cover.width, 24, accuracy: 0.5, "a picture at its own size is not its width")
      XCTAssertEqual(cover.height, 24, accuracy: 0.5, "a picture at its own size is not its height")
      let scene = Scene(
        PMImage(props: PMImageProps(src: "", alt: "Wide", width: 640, height: 320)),
        size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      let wide = (try XCTUnwrap(scene.element(named: "Wide")) as AnyObject).accessibilityFrame()
      XCTAssertEqual(wide.width, 360, accuracy: 0.5, "a picture wider than the room overflows it")
      XCTAssertEqual(wide.height, 180, accuracy: 0.5, "a narrowed picture loses its ratio")
    }

    /// `image.md`: a picture that covers its box is cut at the box's edges, and
    /// the box is what assistive technology frames, so its focus is never
    /// drawn over what the cut picture leaves out.
    func testACoveringPictureIsFramedByItsBox() throws {
      // 160 by 100 drawn to cover a box of 4:3 reaches 20% past each side.
      let held = NSImage(size: NSSize(width: 160, height: 100), flipped: false) { rect in
        NSColor.systemBlue.setFill()
        rect.fill()
        return true
      }
      let scene = Scene(
        PMImage(
          props: PMImageProps(src: "harbour", alt: "A harbour", aspectRatio: 4.0 / 3.0, fit: .cover)
        )
        .frame(width: 300)
        .environment(\.pmImageLoader, PMImageLoader { _ in Image(nsImage: held) }),
        size: CGSize(width: 360, height: 480))
      defer { scene.close() }
      let picture = (try XCTUnwrap(scene.element(named: "A harbour")) as AnyObject)
        .accessibilityFrame()
      XCTAssertEqual(picture.width, 300, accuracy: 0.5, "the frame is the uncut picture's width")
      XCTAssertEqual(picture.height, 225, accuracy: 0.5, "the frame is not the box's height")
    }

    /// Avatar asks the app's loader first, as Image does: a picture the app
    /// holds is drawn over the initials at once, and with no loader the same
    /// `src` is a URL that has not arrived, so the initials show.
    func testAvatarDrawsAPictureTheAppsLoaderHolds() throws {
      let held = NSImage(size: NSSize(width: 64, height: 64), flipped: false) { rect in
        NSColor(srgbRed: 1, green: 0, blue: 0, alpha: 1).setFill()
        rect.fill()
        return true
      }
      var asked: [String] = []
      let loader = PMImageLoader { src in
        asked.append(src)
        return src == "ada" ? Image(nsImage: held) : nil
      }
      let avatar = PMAvatar(props: PMAvatarProps(name: "Ada Lovelace", src: "ada", size: .lg))
      let red = { (pixel: [UInt8]) in pixel[0] > 200 && pixel[1] < 60 && pixel[2] < 60 }
      let drawn = try centre(avatar.environment(\.pmImageLoader, loader))
      XCTAssertTrue(red(drawn), "the held picture is not drawn: \(drawn)")
      XCTAssertTrue(asked.contains("ada"))
      let waiting = try centre(avatar)
      XCTAssertFalse(red(waiting), "with no loader the picture cannot be there yet: \(waiting)")
    }

    /// The colour at the centre of a view, drawn once with the default theme.
    private func centre(_ view: some View) throws -> [UInt8] {
      let renderer = ImageRenderer(content: view.pmTheme(PMTheme.default))
      renderer.scale = 1
      let image = try XCTUnwrap(renderer.cgImage)
      var bytes = [UInt8](repeating: 0, count: 4)
      let context = try XCTUnwrap(
        CGContext(
          data: &bytes, width: 1, height: 1, bitsPerComponent: 8, bytesPerRow: 4,
          space: CGColorSpace(name: CGColorSpace.sRGB)!,
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
      let (width, height) = (CGFloat(image.width), CGFloat(image.height))
      context.draw(image, in: CGRect(x: -width / 2, y: -height / 2, width: width, height: height))
      return bytes
    }

    /// The close Button closes; a press on the picture does not.
    func testTheCloseButtonCloses() throws {
      var closed = 0
      let panel = PMLightboxPanel(
        props: PMLightboxProps(images: Self.pictures, label: "Photographs"), index: 0,
        travel: { _ in }, close: { closed += 1 })
      let scene = Scene(panel, size: CGSize(width: 360, height: 640))
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: PMStrings.lightboxMessages.close)))
      XCTAssertEqual(closed, 1)
    }

    /// `lightbox.md`, Detail: a picture is fitted inside the panel less
    /// `space.4` on each side, by its height when it is tall and by its width
    /// when it is wide, and a small one is drawn at its own size.
    func testAPictureIsFittedInsideThePanelAndNeverEnlarged() throws {
      let space = PMTheme.default.defaultDensity.space
      let panel = CGSize(width: 360, height: 640)
      for (width, height) in [(600, 1600), (2400, 900), (120, 80)] {
        let url = try Self.picture(width: width, height: height)
        let alt = "A picture of \(width) by \(height)"
        let scene = Scene(
          PMLightboxPanel(
            props: PMLightboxProps(images: [PMLightboxImage(src: url, alt: alt)], label: "Pictures"),
            index: 0, travel: { _ in }, close: {}
          )
          .frame(width: panel.width, height: panel.height),
          size: panel)
        defer { scene.close() }
        var drawn = CGRect.zero
        for _ in 0..<40 where drawn.width < 1 {
          scene.settle()
          drawn = scene.element(named: alt).map(frame) ?? .zero
        }
        let room = CGSize(
          width: panel.width - space.s4 * 2, height: panel.height - space.s4 * 2)
        let scale = min(1, room.width / CGFloat(width), room.height / CGFloat(height))
        XCTAssertEqual(drawn.width, CGFloat(width) * scale, accuracy: 1, "\(alt): its width")
        XCTAssertEqual(drawn.height, CGFloat(height) * scale, accuracy: 1, "\(alt): its height")
      }
    }

    /// A PNG of one colour at `width` by `height` pixels, written to a
    /// temporary file, as a file URL.
    private static func picture(width: Int, height: Int) throws -> String {
      let context = try XCTUnwrap(
        CGContext(
          data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
          space: CGColorSpaceCreateDeviceRGB(),
          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue))
      context.setFillColor(CGColor(red: 0.2, green: 0.3, blue: 0.4, alpha: 1))
      context.fill(CGRect(x: 0, y: 0, width: width, height: height))
      let image = try XCTUnwrap(context.makeImage())
      let url = FileManager.default.temporaryDirectory
        .appendingPathComponent("lightbox-\(width)x\(height)-\(UUID().uuidString).png")
      let destination = try XCTUnwrap(
        CGImageDestinationCreateWithURL(url as CFURL, "public.png" as CFString, 1, nil))
      CGImageDestinationAddImage(destination, image, nil)
      XCTAssertTrue(CGImageDestinationFinalize(destination))
      return url.absoluteString
    }

    // MARK: AudioPlayer

    /// `audio-player.md`: a press plays the recording, which is reported once
    /// and names the Button "Pause"; the recording plays to its end, which is
    /// reported once, and the player is ended, its Button "Play" again.
    func testAPressPlaysTheRecordingToItsEnd() throws {
      let words = PMStrings.audioPlayerMessages
      var played = 0
      var ended = 0
      let scene = Scene(
        PMAudioPlayer(
          props: PMAudioPlayerProps(
            src: AudioPlayerStates.recording(1), label: "Voice message from Ada",
            onPlay: { played += 1 }, onEnded: { ended += 1 })))
      defer { scene.close() }
      XCTAssertTrue(wait(scene) { self.state(of: "AudioPlayer", in: scene) == nil })
      press(try XCTUnwrap(scene.element(role: .button, named: words.play)))
      XCTAssertTrue(
        wait(scene) { self.state(of: "AudioPlayer", in: scene) == "playing" }, "it did not play")
      XCTAssertNotNil(scene.element(role: .button, named: words.pause))
      XCTAssertTrue(
        wait(scene) { self.state(of: "AudioPlayer", in: scene) == "ended" }, "it did not end")
      XCTAssertNotNil(scene.element(role: .button, named: words.play))
      XCTAssertEqual(played, 1)
      XCTAssertEqual(ended, 1)
    }

    /// Starting one player pauses the other, so two recordings never play
    /// over each other.
    func testStartingOnePlayerPausesTheOther() throws {
      let words = PMStrings.audioPlayerMessages
      let scene = Scene(
        VStack {
          PMAudioPlayer(
            props: PMAudioPlayerProps(src: AudioPlayerStates.recording(18), label: "Ada"))
          PMAudioPlayer(
            props: PMAudioPlayerProps(src: AudioPlayerStates.recording(7), label: "Grace"))
        })
      defer { scene.close() }
      press(try XCTUnwrap(scene.element(role: .button, named: words.play)))
      XCTAssertTrue(wait(scene) { self.buttons(named: words.pause, in: scene) == 1 })
      // The first "Play" is now the second player's.
      press(try XCTUnwrap(scene.element(role: .button, named: words.play)))
      XCTAssertTrue(
        wait(scene) {
          self.buttons(named: words.pause, in: scene) == 1
            && self.buttons(named: words.play, in: scene) == 1
            && self.identities(of: "AudioPlayer", in: scene).last?["state"] == "playing"
        }, "both players play")
      XCTAssertNil(self.identities(of: "AudioPlayer", in: scene).first?["state"])
      press(try XCTUnwrap(scene.element(role: .button, named: words.pause)))
    }

    /// Without `duration` the scrubber takes the file's own length, and is
    /// enabled once the file gives it.
    func testTheScrubberTakesTheFilesOwnLength() throws {
      let words = PMStrings.audioPlayerMessages
      let scene = Scene(
        PMAudioPlayer(
          props: PMAudioPlayerProps(
            src: AudioPlayerStates.recording(18), label: "Recorded call")))
      defer { scene.close() }
      XCTAssertTrue(
        wait(scene) { scene.element(named: words.scrubber).map(self.enabled) == true },
        "the file's length did not arrive")
    }

    /// A file that cannot be loaded shows the failure's words in place of the
    /// scrubber, and keeps the Button, enabled, so a press asks again; an
    /// empty `src` has nothing to ask for, and disables it.
    func testAFailureKeepsTheButtonAndAnEmptySourceDisablesIt() throws {
      let words = PMStrings.audioPlayerMessages
      let missing = FileManager.default.temporaryDirectory
        .appendingPathComponent("polymorph-missing-\(UUID().uuidString).wav").absoluteString
      let scene = Scene(
        PMAudioPlayer(props: PMAudioPlayerProps(src: missing, label: "Ada", duration: 18)))
      defer { scene.close() }
      XCTAssertTrue(
        wait(scene) { self.state(of: "AudioPlayer", in: scene) == "failed" }, "it did not fail")
      XCTAssertNotNil(scene.element(named: words.failed))
      XCTAssertNil(scene.element(named: words.scrubber))
      XCTAssertTrue(enabled(try XCTUnwrap(scene.element(role: .button, named: words.play))))

      let empty = Scene(PMAudioPlayer(props: PMAudioPlayerProps(src: "", label: "Ada")))
      defer { empty.close() }
      XCTAssertEqual(state(of: "AudioPlayer", in: empty), "failed")
      XCTAssertNotNil(empty.element(named: words.failed))
      XCTAssertFalse(enabled(try XCTUnwrap(empty.element(role: .button, named: words.play))))
    }

    /// `position` (`audio-player.md`, Moving the player from the application):
    /// the first value moves the recording once its file is read; a change to
    /// another second moves it, held within the recording; the second the
    /// clock shows is no change; each move is reported, and none plays.
    func testThePositionMovesTheRecordingWithinItsLength() throws {
      let seconds = Seconds(12)
      var reported: [Double] = []
      let scene = Scene(
        MovedPlayer(seconds: seconds) { reported.append($0) })
      defer { scene.close() }
      XCTAssertTrue(wait(scene) { reported.last == 12 }, "the first value did not move it: \(reported)")
      XCTAssertNil(state(of: "AudioPlayer", in: scene), "a move started the recording")

      // The second the clock shows, with a fraction, is no change.
      seconds.value = 12.6
      scene.settle()
      XCTAssertEqual(reported, [12], "the shown second moved the recording")

      seconds.value = 3.5
      XCTAssertTrue(wait(scene) { reported.last == 3 }, "a new second did not move it: \(reported)")
      seconds.value = 99
      XCTAssertTrue(wait(scene) { reported.last == 18 }, "past the end is not the end: \(reported)")
      seconds.value = -4
      XCTAssertTrue(wait(scene) { reported.last == 0 }, "before the start is not the start: \(reported)")
      XCTAssertEqual(reported, [12, 3, 18, 0])
      XCTAssertNil(state(of: "AudioPlayer", in: scene), "a move started or ended the recording")
    }

    // MARK: RecordButton

    /// `record-button.md`: a press calls `onStart` at rest and `onStop` while
    /// recording and changes nothing itself; the Button's name says what a
    /// press does, and the time is read as its length in words.
    func testAPressReportsAndTheAppDecidesTheState() throws {
      var started = 0
      var stopped = 0
      let button = { (recording: Bool) in
        PMRecordButton(
          props: PMRecordButtonProps(
            label: "Record a voice message", stopLabel: "Stop recording", recording: recording,
            elapsed: 12, locale: "en-US", onStart: { started += 1 }, onStop: { stopped += 1 }))
      }
      let rest = Scene(button(false))
      defer { rest.close() }
      press(try XCTUnwrap(rest.element(role: .button, named: "Record a voice message")))
      XCTAssertEqual([started, stopped], [1, 0])
      XCTAssertNotNil(
        rest.element(role: .button, named: "Record a voice message"),
        "a press changed the state the app holds")
      XCTAssertNil(rest.element(named: "12 seconds"), "the time shows at rest")

      let live = Scene(button(true))
      defer { live.close() }
      press(try XCTUnwrap(live.element(role: .button, named: "Stop recording")))
      XCTAssertEqual([started, stopped], [1, 1])
      XCTAssertNotNil(live.element(named: "12 seconds"), "the time is not read as its length")
      XCTAssertEqual(state(of: "RecordButton", in: live), "recording")
    }

    // MARK: Helpers

    /// Turns the run loop until `condition` holds, for up to five seconds.
    private func wait(_ scene: Scene, until condition: () -> Bool) -> Bool {
      for _ in 0..<25 {
        if condition() { return true }
        scene.settle()
      }
      return condition()
    }

    /// The attributes of each element whose identifier names `member`, in order.
    private func identities(of member: String, in scene: Scene) -> [[String: String]] {
      Scene.elements(in: scene.host).compactMap { element in
        guard let parsed = PMMember.parse(attribute(element, "accessibilityIdentifier") ?? ""),
          parsed.name == member
        else { return nil }
        return parsed.attributes
      }
    }

    /// The first `member`'s `state`.
    private func state(of member: String, in scene: Scene) -> String? {
      identities(of: member, in: scene).first?["state"]
    }

    private func buttons(named name: String, in scene: Scene) -> Int {
      Scene.elements(in: scene.host).filter {
        attribute($0, "accessibilityRole") == NSAccessibility.Role.button.rawValue
          && attribute($0, "accessibilityLabel") == name
      }.count
    }

    private func attribute(_ element: NSObject, _ name: String) -> String? {
      guard element.responds(to: NSSelectorFromString(name)) else { return nil }
      return element.value(forKey: name).map { "\($0)" }
    }

    private func press(_ element: NSObject) {
      _ = element.perform(NSSelectorFromString("accessibilityPerformPress"))
      RunLoop.main.run(until: Date().addingTimeInterval(0.2))
    }

    private func frame(_ element: NSObject) -> CGRect {
      (element.value(forKey: "accessibilityFrame") as? NSValue)?.rectValue ?? .zero
    }

    private func enabled(_ element: NSObject) -> Bool {
      (element.value(forKey: "accessibilityEnabled") as? Bool) ?? true
    }
  }

  /// The second an app asks a player to move to, which a test changes.
  @MainActor @Observable
  final class Seconds {
    var value: Double?

    init(_ value: Double?) {
      self.value = value
    }
  }

  /// An 18-second recording whose `position` is the app's `seconds`.
  struct MovedPlayer: View {
    let seconds: Seconds
    let reported: @MainActor (Double) -> Void

    var body: some View {
      PMAudioPlayer(
        props: PMAudioPlayerProps(
          src: AudioPlayerStates.recording(18), label: "Recorded call", duration: 18,
          onPositionChange: reported, position: seconds.value))
    }
  }
#endif
