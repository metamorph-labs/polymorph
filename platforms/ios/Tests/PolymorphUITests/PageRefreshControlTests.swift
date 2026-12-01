#if os(iOS)
  import PolymorphTokens
  import SwiftUI
  import UIKit
  import XCTest

  @testable import PolymorphUI

  /// The pull to refresh as UIKit hosts it (`list-page.md`, Refreshing): the
  /// page's scroll view carries the system's refresh control while the page
  /// offers a refresh and only then, a scroll view the page holds carries
  /// none, and a change of status or of `onRefresh` keeps the page's scroll
  /// view, so its position and what it holds survive. It runs where UIKit
  /// does, on the simulator, in the audit's run of `PolymorphUITests`.
  ///
  /// The control's action is not driven here: SwiftUI runs it from a pull a
  /// person makes, and a control sent `valueChanged` by a test runs nothing,
  /// on a plain `ScrollView` with `refreshable` as on a page. What the action
  /// does is held on macOS (`PageBehaviourTests`, `PageRefreshBridgeTests`).
  @MainActor
  final class PageRefreshControlTests: XCTestCase {
    /// The app's side: the page's status, whether it passes `onRefresh`, and
    /// its `refreshing`.
    @MainActor @Observable
    fileprivate final class Model {
      var status = PMLoadStatus.ready
      var offered = true
      var refreshing = false
    }

    /// A ListPage whose body holds a horizontal scroll view of its own.
    fileprivate struct Page: View {
      let model: Model

      var body: some View {
        PMListPage(
          props: PMListPageProps(
            loadStatus: model.status, title: "Tickets",
            emptyState: PMEmptyStateProps(title: "No tickets"), onRefresh: onRefresh(),
            refreshing: model.refreshing,
            children: AnyView(
              ScrollView(.horizontal) { Text(verbatim: "A row wider than the page") })))
      }

      private func onRefresh() -> (@MainActor () -> Void)? {
        guard model.offered else { return nil }
        return {}
      }
    }

    func testThePagesScrollViewTakesThePullOnlyWhileItOffersOne() throws {
      let model = Model()
      let window = UIWindow(frame: CGRect(x: 0, y: 0, width: 390, height: 844))
      let controller = UIHostingController(rootView: Page(model: model).pmTheme(PMTheme.default))
      window.rootViewController = controller
      window.makeKeyAndVisible()
      defer {
        window.isHidden = true
        window.rootViewController = nil
      }
      settle()

      let scrolls = scrollViews(in: controller.view)
      let page = try XCTUnwrap(scrolls.first, "the page drew no scroll view")
      XCTAssertGreaterThan(scrolls.count, 1, "the body's own scroll view is not drawn")
      XCTAssertNotNil(page.refreshControl, "the page's scroll view takes no pull")
      for inner in scrolls.dropFirst() {
        XCTAssertNil(inner.refreshControl, "a scroll view inside the page takes the page's pull")
      }

      // Each step keeps the page's scroll view, and says whether it takes the pull.
      let steps: [(String, @MainActor () -> Void, Bool)] = [
        ("refreshing", { model.refreshing = true }, true),
        ("loading", { model.status = .loading }, false),
        ("failed", { model.status = .failed(message: "The tickets could not be loaded.") }, true),
        ("ready", { model.status = .ready; model.refreshing = false }, true),
        ("without onRefresh", { model.offered = false }, false),
        ("with onRefresh again", { model.offered = true }, true),
      ]
      for (name, step, pulls) in steps {
        step()
        settle()
        XCTAssertTrue(scrollViews(in: controller.view).first === page, "\(name): the scroll view was rebuilt")
        XCTAssertEqual(page.refreshControl != nil, pulls, "\(name): the pull is \(pulls ? "missing" : "taken")")
      }
    }

    // MARK: Helpers

    /// A few turns of the run loop, in which SwiftUI draws and UIKit lays out.
    private func settle() {
      RunLoop.main.run(until: Date().addingTimeInterval(0.3))
    }

    /// Every scroll view under `view`, outermost first.
    private func scrollViews(in view: UIView) -> [UIScrollView] {
      ((view as? UIScrollView).map { [$0] } ?? []) + view.subviews.flatMap(scrollViews)
    }
  }
#endif
