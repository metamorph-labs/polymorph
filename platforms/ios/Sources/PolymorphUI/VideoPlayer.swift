// VideoPlayer (`design/components/video-player.md`): plays one video, a
// product walkthrough, a lesson or a screen recording attached to a ticket.
// Adapted on iOS (`design/platforms/ios.json`): the video is AVKit's own
// player view, `AVPlayerViewController`, with the platform's controls, its
// captions menu, full screen and picture in picture, because a native member
// behaves like the platform's own control. The web's bar, its volume slider
// and its keys are the web's way to the same acts; the platform's controls
// name themselves in the system's language, so `messages` gives only the
// failure's words here.
//
// The player is a box as wide as its container at `aspectRatio` (16:9 when
// absent), so nothing below it moves when the file arrives, on the `bg.subtle`
// fill where the picture does not reach. The video sits in it whole. The
// player is made when the member appears, so the file's length is known before
// a press, and a new `src` starts from nothing. Until the player is made, and
// in it until the video first plays, `poster` is drawn contained in the box:
// in the player's content overlay, under its controls. The poster is a picture
// the app's loader holds (`pmImageLoader`) or a URL, and decorative.
//
// Captions are the platform's: the player offers the legible tracks the video
// carries (an HLS rendition, a file's own text track) in its own menu, and
// shows them as the reader's caption settings say. `locale` prefers that
// language's captions. A WebVTT file beside a progressive video is not one
// AVFoundation offers, so `tracks` is not drawn (`undrawn.ts`).
//
// `onPlay` is called when playback starts, `onEnded` when it reaches the end,
// and `onPositionChange` with the whole second the platform's player shows
// each time it changes, not for the first, and with the length at the end.
// Starting one VideoPlayer pauses every other, because two videos that play
// over each other cannot be followed. A player that leaves the screen pauses.
//
// When the file cannot be loaded, or `src` is empty or no URL, the box holds
// no player and draws the `error` glyph in `danger.text` and
// `messages.failed`, `text.sm` secondary, centred, on the overlay surface
// (`bg.overlay`, a `border.subtle` hairline, `radius.md`, the transient
// shadow), `space.2` by `space.3` inside. A player that appears again asks
// for its file again.
//
// The root is named by `label`, and carries `state` playing, ended or failed,
// failed first. Until the video first plays it is one element for VoiceOver, a
// button that starts a media session and plays the video when activated: the
// platform's controls are hidden at rest, so the box would otherwise hold
// nothing to land on. From the first play, and when it fails, it is a group,
// and the platform's player publishes its own controls in it.

import AVFoundation
import AVKit
import PolymorphTokens
import SwiftUI

#if canImport(UIKit)
  import UIKit
#endif

public struct PMVideoPlayer: PMVideoPlayerRendering {
  @Environment(\.pmTheme) private var theme
  @Environment(\.pmImageLoader) private var loader
  @State private var playback = PMVideoPlayback()
  private let props: PMVideoPlayerProps

  public init(props: PMVideoPlayerProps) {
    self.props = props
  }

  public var body: some View {
    let failing = props.src.isEmpty || playback.failed
    let _ = playback.listen(
      play: props.onPlay, ended: props.onEnded, position: props.onPositionChange)

    ZStack {
      theme.colors.bgSubtle.color
      if failing {
        failure
      } else if let player = playback.player {
        PMPlatformVideo(player: player, poster: playback.started ? nil : poster)
      } else if let poster {
        poster
      }
    }
    .aspectRatio(ratio, contentMode: .fit)
    .frame(maxWidth: .infinity)
    .modifier(PMVideoName(label: props.label, resting: !failing && !playback.started, play: playback.play))
    .pmMember("VideoPlayer", attributes(failing: failing))
    .task(id: props.src) {
      playback.load(props.src, language: language)
    }
    .onDisappear { playback.pause() }
  }

  /// The box's width over its height: `aspectRatio` when it is a ratio, else
  /// the spec's 16:9, so a box exists before the file says its size.
  private var ratio: CGFloat {
    guard let ratio = props.aspectRatio, ratio.isFinite, ratio > 0 else { return 16.0 / 9.0 }
    return ratio
  }

  /// The language of `locale`, whose captions the player prefers.
  private var language: String? {
    props.locale.map { Locale(identifier: $0).language.languageCode?.identifier ?? $0 }
  }

  private var poster: AnyView? {
    guard let src = props.poster, !src.isEmpty else { return nil }
    return AnyView(PMVideoPoster(src: src, loader: loader))
  }

  /// The failure's words over the centre of the box, with the error glyph.
  private var failure: some View {
    let space = theme.defaultDensity.space
    let shape = RoundedRectangle(cornerRadius: theme.radius.md)
    return HStack(spacing: space.s2) {
      PMIconView(.error, size: .sm)
        .foregroundStyle(theme.colors.dangerText.color)
        .accessibilityHidden(true)
      Text((props.messages ?? PMStrings.videoPlayerMessages).failed)
        .pmTextStyle(theme.text.sm)
        .foregroundStyle(theme.colors.textSecondary.color)
        .fixedSize(horizontal: false, vertical: true)
    }
    .padding(.vertical, space.s2)
    .padding(.horizontal, space.s3)
    .background(theme.colors.bgOverlay.color, in: shape)
    .overlay { shape.strokeBorder(theme.colors.borderSubtle.color, lineWidth: PMGeometry.hairline) }
    .pmShadow(theme.shadows.transient)
    .padding(space.s4)
  }

  /// `state`: failed first, because a failed player is neither playing nor
  /// ended; none at rest.
  private func attributes(failing: Bool) -> [String: String] {
    if failing { return ["state": "failed"] }
    if playback.playing { return ["state": "playing"] }
    if playback.ended { return ["state": "ended"] }
    return [:]
  }
}

/// The box's name for VoiceOver. At rest it is one element, a button named by
/// `label` that plays the video; otherwise a group named by `label` around
/// what the box holds.
private struct PMVideoName: ViewModifier {
  let label: String
  let resting: Bool
  let play: @MainActor () -> Void

  func body(content: Content) -> some View {
    // One view in both states, so the first play does not make the player's view again.
    content
      .accessibilityElement(children: resting ? .ignore : .contain)
      .accessibilityLabel(Text(label))
      .accessibilityAddTraits(resting ? [.isButton, .startsMediaSession] : [])
      .accessibilityAction { play() }
  }
}

/// The poster, contained in the box and decorative: the app's own picture
/// when its loader holds `src`, else the picture at the URL, and nothing while
/// it loads or when it fails, so the box's fill shows.
private struct PMVideoPoster: View {
  let src: String
  let loader: PMImageLoader?

  var body: some View {
    Group {
      if let picture = loader?.image(src) {
        picture.resizable().scaledToFit()
      } else if let url = URL(string: src) {
        AsyncImage(url: url) { phase in
          if case .success(let picture) = phase {
            picture.resizable().scaledToFit()
          }
        }
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .accessibilityHidden(true)
  }
}

#if canImport(UIKit)
  /// AVKit's player view controller, with the platform's controls, captions,
  /// full screen and picture in picture. The poster is a hosted view in its
  /// content overlay, which is drawn over the video and under the controls
  /// and takes no touch.
  private struct PMPlatformVideo: UIViewControllerRepresentable {
    let player: AVPlayer
    let poster: AnyView?

    func makeUIViewController(context: Context) -> AVPlayerViewController {
      let controller = AVPlayerViewController()
      controller.player = player
      controller.videoGravity = .resizeAspect
      let host = UIHostingController(rootView: poster ?? AnyView(EmptyView()))
      host.view.backgroundColor = .clear
      host.view.isUserInteractionEnabled = false
      host.view.translatesAutoresizingMaskIntoConstraints = false
      if let overlay = controller.contentOverlayView {
        controller.addChild(host)
        overlay.addSubview(host.view)
        NSLayoutConstraint.activate([
          host.view.leadingAnchor.constraint(equalTo: overlay.leadingAnchor),
          host.view.trailingAnchor.constraint(equalTo: overlay.trailingAnchor),
          host.view.topAnchor.constraint(equalTo: overlay.topAnchor),
          host.view.bottomAnchor.constraint(equalTo: overlay.bottomAnchor),
        ])
        host.didMove(toParent: controller)
      }
      context.coordinator.host = host
      return controller
    }

    func updateUIViewController(_ controller: AVPlayerViewController, context: Context) {
      if controller.player !== player { controller.player = player }
      context.coordinator.host?.rootView = poster ?? AnyView(EmptyView())
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    final class Coordinator {
      var host: UIHostingController<AnyView>?
    }
  }
#else
  /// AVKit's player view, with the platform's controls; the poster is its
  /// video overlay, drawn over the video and under the controls.
  private struct PMPlatformVideo: View {
    let player: AVPlayer
    let poster: AnyView?

    var body: some View {
      VideoPlayer(player: player) { poster }
    }
  }
#endif

/// One video in AVFoundation's player: what the member draws from it and what
/// it reports. Its state follows the player's own reports: the item's status,
/// the player's time control and time, and the item's end.
@MainActor @Observable
final class PMVideoPlayback {
  private(set) var player: AVPlayer?
  private(set) var playing = false
  private(set) var ended = false
  /// Whether the video has played since it loaded, after which the poster is gone.
  private(set) var started = false
  private(set) var failed = false

  @ObservationIgnored private var onPlay: (@MainActor () -> Void)?
  @ObservationIgnored private var onEnded: (@MainActor () -> Void)?
  @ObservationIgnored private var onPosition: (@MainActor (Double) -> Void)?
  /// The whole second last shown; the first is not reported.
  @ObservationIgnored private var shown: Int?
  @ObservationIgnored private var watching: [NSKeyValueObservation] = []
  @ObservationIgnored private var clock: Any?
  @ObservationIgnored private var reports: [NSObjectProtocol] = []

  /// Every video player in the app, so starting one pauses the others.
  private static let all = NSHashTable<PMVideoPlayback>.weakObjects()

  init() {
    Self.all.add(self)
  }

  /// The app's handlers, which a new rendering may replace.
  func listen(
    play: (@MainActor () -> Void)?, ended: (@MainActor () -> Void)?,
    position: (@MainActor (Double) -> Void)?
  ) {
    onPlay = play
    onEnded = ended
    onPosition = position
  }

  /// Starts from nothing with `src`: not playing, at zero. `language` is the
  /// captions' preferred language.
  func load(_ src: String, language: String?) {
    stop()
    playing = false
    ended = false
    started = false
    failed = false
    shown = nil
    guard !src.isEmpty else { return }
    guard let url = URL(string: src) else {
      failed = true
      return
    }
    let item = AVPlayerItem(url: url)
    let player = AVPlayer(playerItem: item)
    player.actionAtItemEnd = .pause
    if let language {
      player.setMediaSelectionCriteria(
        AVPlayerMediaSelectionCriteria(preferredLanguages: [language], preferredMediaCharacteristics: nil),
        forMediaCharacteristic: .legible)
    }
    self.player = player
    watching = [
      item.observe(\.status, options: [.initial, .new]) { [weak self] item, _ in
        let failed = item.status == .failed
        Task { @MainActor in if failed { self?.fail() } }
      },
      player.observe(\.timeControlStatus, options: [.new]) { [weak self] player, _ in
        let moving = player.timeControlStatus != .paused
        Task { @MainActor in self?.moved(moving) }
      },
    ]
    // A quarter of a second, so the second reported turns within a frame or
    // so of the platform's clock.
    clock = player.addPeriodicTimeObserver(
      forInterval: CMTime(value: 1, timescale: 4), queue: .main
    ) { [weak self] time in
      let seconds = time.seconds
      MainActor.assumeIsolated { self?.show(seconds) }
    }
    let center = NotificationCenter.default
    reports = [
      center.addObserver(
        forName: AVPlayerItem.didPlayToEndTimeNotification, object: item, queue: .main
      ) { [weak self] _ in
        let length = item.duration.seconds
        MainActor.assumeIsolated { self?.finish(length) }
      },
      center.addObserver(
        forName: AVPlayerItem.failedToPlayToEndTimeNotification, object: item, queue: .main
      ) { [weak self] _ in
        MainActor.assumeIsolated { self?.fail() }
      },
    ]
  }

  func pause() {
    player?.pause()
  }

  func play() {
    player?.play()
  }

  /// Reports the whole second shown when it changes, never the first.
  private func show(_ seconds: Double) {
    guard seconds.isFinite else { return }
    let second = PMClock.whole(seconds)
    defer { shown = second }
    guard let shown, shown != second else { return }
    onPosition?(Double(second))
  }

  private func moved(_ now: Bool) {
    guard now != playing else { return }
    playing = now
    guard now else { return }
    ended = false
    started = true
    for other in Self.all.allObjects where other !== self {
      other.pause()
    }
    onPlay?()
  }

  private func finish(_ length: Double) {
    playing = false
    ended = true
    show(length)
    onEnded?()
  }

  private func fail() {
    failed = true
    playing = false
    stop()
  }

  private func stop() {
    player?.pause()
    if let clock { player?.removeTimeObserver(clock) }
    clock = nil
    for report in reports {
      NotificationCenter.default.removeObserver(report)
    }
    reports = []
    watching = []
    player = nil
  }
}

/// VideoPlayer's states, from the spec's States table. The video is a short
/// clip written once to the temporary directory, six frames of a square that
/// moves a step a second, as the web fixture's, so no video file is kept in
/// the repository; no entry is pressed, so none plays. `ImageRenderer` runs no
/// task and draws no platform view, so the renders show each player before
/// its file is read: the box, its fill and the poster. The poster is a title
/// card the app's loader holds, drawn in the pairing's colours. A video's
/// state when the harness reads it depends on how far its file has come, so
/// only the failed entry promises one.
public struct VideoPlayerStates: PMStates {
  public let member = "VideoPlayer"

  public init() {}

  private static let poster = "walkthrough-title-card"

  /// The title card's size in points, the web fixture's.
  private static let posterSize = CGSize(width: 320, height: 180)

  private static let tracks = [
    PMCaptionTrack(src: "https://example.com/lesson-1.en.vtt", srcLang: "en", label: "English"),
    PMCaptionTrack(src: "https://example.com/lesson-1.de.vtt", srcLang: "de", label: "Deutsch"),
  ]

  private static let german = PMVideoPlayerMessages(
    play: "Abspielen", pause: "Pause", replay: "Erneut abspielen",
    scrubber: "Wiedergabeposition", position: { "\($0) von \($1)" }, volume: "Lautstärke",
    mute: "Stumm", captions: "Untertitel", fullscreen: "Vollbild", loading: "Wird geladen",
    failed: "Das Video konnte nicht geladen werden")

  /// A six-second clip as a file URL: 96 by 54 pixels at one frame a second,
  /// a light square on a dark ground one step further on each frame, in H.264.
  /// It is written once, and an empty string when it cannot be.
  static func clip() -> String {
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("polymorph-walkthrough-6s.mp4")
    if FileManager.default.fileExists(atPath: url.path) { return url.absoluteString }
    let width = 96
    let height = 54
    let frames = 6
    guard let writer = try? AVAssetWriter(outputURL: url, fileType: .mp4) else { return "" }
    let input = AVAssetWriterInput(
      mediaType: .video,
      outputSettings: [
        AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: width, AVVideoHeightKey: height,
      ])
    let adaptor = AVAssetWriterInputPixelBufferAdaptor(
      assetWriterInput: input,
      sourcePixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferWidthKey as String: width, kCVPixelBufferHeightKey as String: height,
      ])
    writer.add(input)
    guard writer.startWriting() else { return "" }
    writer.startSession(atSourceTime: .zero)
    for frame in 0...frames {
      var buffer: CVPixelBuffer?
      CVPixelBufferCreate(nil, width, height, kCVPixelFormatType_32BGRA, nil, &buffer)
      guard let buffer else { return "" }
      CVPixelBufferLockBaseAddress(buffer, [])
      let row = CVPixelBufferGetBytesPerRow(buffer)
      if let base = CVPixelBufferGetBaseAddress(buffer)?.assumingMemoryBound(to: UInt8.self) {
        // A square of a third of the height, a step of a seventh of the
        // width further on each frame, as the web fixture's.
        let side = height / 3
        let left = width * min(frame, frames - 1) / 7 + width / 14
        for y in 0..<height {
          for x in 0..<width {
            let square = x >= left && x < left + side && y >= side && y < side * 2
            let pixel = base + y * row + x * 4
            pixel[0] = square ? 64 : 96
            pixel[1] = square ? 176 : 58
            pixel[2] = square ? 236 : 30
            pixel[3] = 255
          }
        }
      }
      CVPixelBufferUnlockBaseAddress(buffer, [])
      while !input.isReadyForMoreMediaData { usleep(1000) }
      adaptor.append(buffer, withPresentationTime: CMTime(value: CMTimeValue(frame), timescale: 1))
    }
    input.markAsFinished()
    let done = DispatchSemaphore(value: 0)
    writer.finishWriting { done.signal() }
    done.wait()
    return writer.status == .completed ? url.absoluteString : ""
  }

  public var entries: [PMStateEntry] {
    let clip = Self.clip()
    return [
      PMStateEntry(
        "rest — a walkthrough whose length the app knows",
        expect: ["label": "Walkthrough: setting up billing"]
      ) {
        VideoPlayerPoster(name: Self.poster, size: Self.posterSize) {
          PMVideoPlayer(
            props: PMVideoPlayerProps(
              src: clip, label: "Walkthrough: setting up billing", poster: Self.poster,
              duration: 6))
        }
      },
      PMStateEntry(
        "the file’s own length — no duration passed",
        expect: ["label": "Screen recording, ticket 4182"]
      ) {
        PMVideoPlayer(props: PMVideoPlayerProps(src: clip, label: "Screen recording, ticket 4182"))
      },
      PMStateEntry(
        "captions — a lesson with captions in two languages", expect: ["label": "Lesson 1: billing"]
      ) {
        VideoPlayerPoster(name: Self.poster, size: Self.posterSize) {
          PMVideoPlayer(
            props: PMVideoPlayerProps(
              src: clip, label: "Lesson 1: billing", poster: Self.poster, tracks: Self.tracks,
              duration: 6, locale: "en-US"))
        }
      },
      PMStateEntry(
        "localized — the captions chosen and the failure’s words in German",
        expect: ["label": "Lektion 1: Abrechnung"]
      ) {
        VideoPlayerPoster(name: Self.poster, size: Self.posterSize) {
          PMVideoPlayer(
            props: PMVideoPlayerProps(
              src: clip, label: "Lektion 1: Abrechnung", poster: Self.poster, tracks: Self.tracks,
              duration: 6, locale: "de-DE", messages: Self.german))
        }
      },
      PMStateEntry("two players — a 4:3 box beside a 16:9 one, one playing at a time") {
        VideoPlayerPoster(name: Self.poster, size: Self.posterSize) {
          VideoPlayerPair(clip: clip, poster: Self.poster)
        }
      },
      PMStateEntry(
        "failed — no video to load",
        expect: ["state": "failed", "label": "Walkthrough: setting up billing"]
      ) {
        PMVideoPlayer(
          props: PMVideoPlayerProps(
            src: "", label: "Walkthrough: setting up billing", poster: Self.poster, duration: 6))
      },
      PMStateEntry(
        "failed — localized", expect: ["state": "failed", "label": "Lektion 1: Abrechnung"]
      ) {
        PMVideoPlayer(
          props: PMVideoPlayerProps(
            src: "", label: "Lektion 1: Abrechnung", locale: "de-DE", messages: Self.german))
      },
    ]
  }
}

/// Two players side by side, `space.4` apart, as the web's Grid of two draws
/// them, without a Grid, whose root the harness would read.
private struct VideoPlayerPair: View {
  @Environment(\.pmTheme) private var theme
  let clip: String
  let poster: String

  var body: some View {
    HStack(alignment: .top, spacing: theme.defaultDensity.space.s4) {
      PMVideoPlayer(
        props: PMVideoPlayerProps(
          src: clip, label: "Screen recording, ticket 4182", aspectRatio: 4.0 / 3.0, duration: 6))
      PMVideoPlayer(
        props: PMVideoPlayerProps(
          src: clip, label: "Walkthrough: invoices", poster: poster, duration: 6))
    }
  }
}

/// `content` under an image loader that holds the title card named `name`: a
/// card in the pairing's accent, with a band across its lower third and a
/// square on its left, as the web fixture's poster.
private struct VideoPlayerPoster<Content: View>: View {
  @Environment(\.pmTheme) private var theme
  let name: String
  let size: CGSize
  @ViewBuilder let content: () -> Content

  var body: some View {
    let colors = theme.colors
    let card = Image(size: size) { context in
      let width = size.width
      let height = size.height
      context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(colors.accentBg.color))
      context.fill(
        Path(CGRect(x: 0, y: height * 0.62, width: width, height: height * 0.16)),
        with: .color(colors.accentSubtle.color))
      context.fill(
        Path(CGRect(x: width * 0.08, y: height * 0.22, width: height * 0.3, height: height * 0.3)),
        with: .color(colors.warningSolid.color))
    }
    content()
      .environment(\.pmImageLoader, PMImageLoader { $0 == name ? card : nil })
  }
}
