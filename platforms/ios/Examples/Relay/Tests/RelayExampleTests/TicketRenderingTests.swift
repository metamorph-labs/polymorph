#if os(macOS)
  import AppKit
  import PolymorphTokens
  import SwiftUI
  import XCTest

  @testable import PolymorphUI
  @testable import RelayExample

  /// The emitted ticket, rendered as the inbox is (`ScreenRenders`), from
  /// models that take each branch its spec draws: each status's Badge, an
  /// assignee or none, and a thread of replies, one of them an internal note,
  /// or none, above the reply form the app passes. Each is written to
  /// `platforms/ios/.snapshots/Examples/Relay/ticket.<state>.png`.
  @MainActor
  final class TicketRenderingTests: XCTestCase {
    /// What the app draws under the thread, which the view takes as it is. A Button, because
    /// `ImageRenderer` draws no platform text view.
    private static let composer = AnyView(
      PMButton(props: .init(label: "Write a reply", onClick: {})))

    private static func model(
      status: TicketModel.Status, assignee: String?, replies: [Reply]
    ) -> TicketModel {
      TicketModel(
        loadStatus: .ready, subject: "Refund for a duplicate charge", status: status,
        isAssigned: assignee != nil, assignee: assignee ?? "", replies: replies,
        history: [
          PMTimelineEvent(title: "Opened by dana@northwind.example", time: "2 h ago"),
          PMTimelineEvent(title: "Assigned to Rowan Ellis", time: "1 h ago"),
        ])
    }

    func testTheInertActionsBuildTheView() throws {
      let image = try ScreenRenders.render(
        TicketView(
          model: Self.model(status: .open, assignee: nil, replies: []), actions: .inert,
          composer: Self.composer),
        theme: PMTheme.default)
      XCTAssertEqual(image.width, Int(ScreenRenders.screen.width * ScreenRenders.scale))
    }

    func testTheTicketDrawsEachBranch() throws {
      let states: [(String, TicketModel)] = [
        ("open", Self.model(status: .open, assignee: "Rowan Ellis", replies: Reply.samples)),
        (
          "waiting",
          Self.model(status: .waiting, assignee: nil, replies: Array(Reply.samples.prefix(1)))
        ),
        ("solved", Self.model(status: .solved, assignee: "Rowan Ellis", replies: [])),
      ]
      try ScreenRenders.check(
        "ticket",
        states.map { name, model in
          (name, AnyView(TicketView(model: model, actions: .inert, composer: Self.composer)))
        })
    }
  }
#endif
