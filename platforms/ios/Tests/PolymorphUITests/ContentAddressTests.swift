import XCTest

@testable import PolymorphUI

/// The engine's rule for an address from content (`PMContentAddress`, the engine's
/// `contentAddress`, `sourceDomain` and `markdownImageShown`), held to the engine's table of
/// cases, so Markdown's links and pictures, a cited source's link and a stored document's links
/// refuse on iOS what they refuse on the web.
final class ContentAddressTests: XCTestCase {
  /// The engine's table (`packages/engine/src/address-cases.ts`), case for case: the address,
  /// and whether content may hold it. `packages/native/src/address-cases.test.ts` fails when
  /// this list and the engine's differ.
  private let cases: [(String, Bool)] = [
    ("https://example.com", true),
    ("http://example.com/a?b=c#d", true),
    ("HTTPS://EXAMPLE.COM", true),
    ("mailto:a@example.com", true),
    ("tel:+442079460958", true),
    ("/orders/7", true),
    ("./orders/7", true),
    ("../orders/7", true),
    ("?page=2", true),
    ("#total", true),
    ("/a:b", true),
    ("#x:y", true),
    (" https://example.com ", true),
    ("  /orders/7", true),
    ("javascript:alert(1)", false),
    ("JavaScript:alert(1)", false),
    (" javascript:alert(1)", false),
    ("vbscript:x", false),
    ("data:text/html,x", false),
    ("data:image/svg+xml,x", false),
    ("blob:https://example.com/x", false),
    ("file:///etc/passwd", false),
    ("ftp://example.com/x", false),
    ("java\tscript:alert(1)", false),
    ("java\nscript:alert(1)", false),
    ("JAVA\u{0}SCRIPT:alert(1)", false),
    ("\u{1}javascript:alert(1)", false),
    ("\u{1} javascript:alert(1)", false),
    (" \u{2}\t javascript:alert(1)", false),
    ("https://example.com/\n", false),
    ("https://exa\tmple.com", false),
    ("/orders/\u{7F}7", false),
    ("//example.com/a.png", false),
    ("/\\example.com", false),
    ("\\\\example.com", false),
    ("\\/example.com", false),
    ("orders/7", false),
    ("example.com", false),
    ("www.example.com/a", false),
    ("a.png", false),
    ("\u{A0}javascript:alert(1)", false),
    ("\u{A0}/orders/7", false),
    ("", false),
    ("   ", false),
  ]

  func testEveryCaseOfTheEnginesTableIsAnsweredAsTheTableSays() {
    XCTAssertGreaterThan(cases.count, 30)
    for (address, allowed) in cases {
      XCTAssertEqual(PMContentAddress.check(address) != nil, allowed, address.debugDescription)
      XCTAssertEqual(PMRichTextReader.href(address) != nil, allowed, address.debugDescription)
    }
  }

  func testAnAddressIsKeptAsWrittenWithoutTheSpacesAtItsEnds() {
    XCTAssertEqual(PMContentAddress.check("  https://example.com/a  "), "https://example.com/a")
    XCTAssertEqual(PMContentAddress.check("HTTPS://Example.com/A"), "HTTPS://Example.com/A")
    XCTAssertNil(PMContentAddress.check(nil))
  }

  func testASourceShowsItsDomainOnlyWhereItAgreesWithTheLinksHost() {
    let domain = PMContentAddress.sourceDomain
    let href = "https://docs.example.org/webhooks/retries"
    XCTAssertEqual(domain(href, "docs.example.org"), "docs.example.org")
    XCTAssertEqual(domain(href, "example.org"), "example.org")
    XCTAssertEqual(domain("https://www.example.org/a", "example.org"), "example.org")
    XCTAssertEqual(domain("https://example.org/a", "www.example.org"), "www.example.org")
    XCTAssertEqual(
      domain("https://elsewhere.example.net/guide", "docs.example.org"), "elsewhere.example.net")
    XCTAssertEqual(domain("https://example.org/a", "docs.example.org"), "example.org")
    XCTAssertEqual(domain("https://www.evil.example/a", "example.org"), "evil.example")
    XCTAssertEqual(domain("https://notexample.org/a", "example.org"), "notexample.org")
    XCTAssertEqual(domain(nil, "example.org"), "example.org")
    XCTAssertEqual(domain("javascript:alert(1)", "example.org"), "example.org")
    XCTAssertEqual(domain("/docs/retries", "example.org"), "example.org")
    XCTAssertEqual(domain("mailto:a@example.org", "example.org"), "example.org")
    XCTAssertNil(domain(href, nil))
  }

  func testMarkdownDrawsThePicturesItsImagesAllow() {
    let shown = PMContentAddress.pictureShown
    let picture = "https://pictures.example.org/a.png"
    XCTAssertTrue(shown(picture, nil))
    XCTAssertTrue(shown(picture, .allowed))
    XCTAssertFalse(shown(picture, .refused))
    XCTAssertTrue(shown(picture, .hosts(["pictures.example.org"])))
    XCTAssertTrue(shown(picture, .hosts(["Pictures.Example.org."])))
    XCTAssertTrue(shown("http://pictures.example.org/a.png", .hosts(["pictures.example.org"])))
    XCTAssertFalse(shown(picture, .hosts(["example.org"])))
    XCTAssertFalse(
      shown("https://cdn.pictures.example.org/a.png", .hosts(["pictures.example.org"])))
    XCTAssertFalse(shown("https://tracker.example.net/p.png", .hosts(["pictures.example.org"])))
    XCTAssertFalse(shown(picture, .hosts([])))
    XCTAssertFalse(shown("/pictures/a.png", .hosts(["pictures.example.org"])))
    XCTAssertFalse(shown("mailto:a@pictures.example.org", .hosts(["pictures.example.org"])))
  }
}
