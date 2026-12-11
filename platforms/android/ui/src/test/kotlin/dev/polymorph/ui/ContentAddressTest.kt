package dev.polymorph.ui

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * The engine's rule for an address from content (`PMContentAddress`, the engine's
 * `contentAddress`, `sourceDomain` and `markdownImageShown`), held to the engine's table of
 * cases, so Markdown's links and pictures, a cited source's link and a stored document's links
 * refuse on Android what they refuse on the web.
 */
class ContentAddressTest {
    /**
     * The engine's table (`packages/engine/src/address-cases.ts`), case for case: the address,
     * and whether content may hold it. `packages/native/src/address-cases.test.ts` fails when
     * this list and the engine's differ.
     */
    private val cases: List<Pair<String, Boolean>> =
        listOf(
            "https://example.com" to true,
            "http://example.com/a?b=c#d" to true,
            "HTTPS://EXAMPLE.COM" to true,
            "mailto:a@example.com" to true,
            "tel:+442079460958" to true,
            "/orders/7" to true,
            "./orders/7" to true,
            "../orders/7" to true,
            "?page=2" to true,
            "#total" to true,
            "/a:b" to true,
            "#x:y" to true,
            " https://example.com " to true,
            "  /orders/7" to true,
            "javascript:alert(1)" to false,
            "JavaScript:alert(1)" to false,
            " javascript:alert(1)" to false,
            "vbscript:x" to false,
            "data:text/html,x" to false,
            "data:image/svg+xml,x" to false,
            "blob:https://example.com/x" to false,
            "file:///etc/passwd" to false,
            "ftp://example.com/x" to false,
            "java\tscript:alert(1)" to false,
            "java\nscript:alert(1)" to false,
            "JAVA\u0000SCRIPT:alert(1)" to false,
            "\u0001javascript:alert(1)" to false,
            "\u0001 javascript:alert(1)" to false,
            " \u0002\t javascript:alert(1)" to false,
            "https://example.com/\n" to false,
            "https://exa\tmple.com" to false,
            "/orders/\u007F7" to false,
            "//example.com/a.png" to false,
            "/\\example.com" to false,
            "\\\\example.com" to false,
            "\\/example.com" to false,
            "orders/7" to false,
            "example.com" to false,
            "www.example.com/a" to false,
            "a.png" to false,
            "\u00A0javascript:alert(1)" to false,
            "\u00A0/orders/7" to false,
            "" to false,
            "   " to false,
        )

    @Test
    fun answersEveryCaseOfTheEnginesTableAsTheTableSays() {
        assertTrue(cases.size > 30)
        for ((address, allowed) in cases) {
            assertEquals(allowed, PMContentAddress.check(address) != null, address)
            assertEquals(allowed, PMRichTextReader.href(address) != null, address)
            assertEquals(allowed, PMMarkdownSyntax.safeHref(address) != null, address)
        }
    }

    @Test
    fun keepsAnAddressAsWrittenWithoutTheSpacesAtItsEnds() {
        assertEquals("https://example.com/a", PMContentAddress.check("  https://example.com/a  "))
        assertEquals("HTTPS://Example.com/A", PMContentAddress.check("HTTPS://Example.com/A"))
        assertNull(PMContentAddress.check(null))
    }

    @Test
    fun showsASourcesDomainOnlyWhereItAgreesWithTheLinksHost() {
        val domain = PMContentAddress::sourceDomain
        val href = "https://docs.example.org/webhooks/retries"
        assertEquals("docs.example.org", domain(href, "docs.example.org"))
        assertEquals("example.org", domain(href, "example.org"))
        assertEquals("example.org", domain("https://www.example.org/a", "example.org"))
        assertEquals("www.example.org", domain("https://example.org/a", "www.example.org"))
        assertEquals("elsewhere.example.net", domain("https://elsewhere.example.net/guide", "docs.example.org"))
        assertEquals("example.org", domain("https://example.org/a", "docs.example.org"))
        assertEquals("evil.example", domain("https://www.evil.example/a", "example.org"))
        assertEquals("notexample.org", domain("https://notexample.org/a", "example.org"))
        assertEquals("example.org", domain(null, "example.org"))
        assertEquals("example.org", domain("javascript:alert(1)", "example.org"))
        assertEquals("example.org", domain("/docs/retries", "example.org"))
        assertEquals("example.org", domain("mailto:a@example.org", "example.org"))
        assertNull(domain(href, null))
    }

    @Test
    fun drawsThePicturesMarkdownsImagesAllow() {
        val shown = PMContentAddress::pictureShown
        val picture = "https://pictures.example.org/a.png"
        val listed = PMMarkdownImages.Hosts(listOf("pictures.example.org"))
        assertTrue(shown(picture, null))
        assertTrue(shown(picture, PMMarkdownImages.Allowed))
        assertFalse(shown(picture, PMMarkdownImages.Refused))
        assertTrue(shown(picture, listed))
        assertTrue(shown(picture, PMMarkdownImages.Hosts(listOf("Pictures.Example.org."))))
        assertTrue(shown("http://pictures.example.org/a.png", listed))
        assertFalse(shown(picture, PMMarkdownImages.Hosts(listOf("example.org"))))
        assertFalse(shown("https://cdn.pictures.example.org/a.png", listed))
        assertFalse(shown("https://tracker.example.net/p.png", listed))
        assertFalse(shown(picture, PMMarkdownImages.Hosts(emptyList())))
        assertFalse(shown("/pictures/a.png", listed))
        assertFalse(shown("mailto:a@pictures.example.org", listed))
    }

    @Test
    fun drawsAPictureMarkdownMayNotFetchAsItsAlternativeText() {
        assertEquals(
            listOf(PMMarkdownInline.Text("see the chart here")),
            PMMarkdownSyntax.inlines("see ![the chart](javascript:alert(1)) here"),
        )
        assertEquals(listOf(PMMarkdownInline.Text("a")), PMMarkdownSyntax.inlines("![a](//tracker.example.net/p.png)"))
        assertEquals(
            listOf(PMMarkdownInline.Picture("a", "https://pictures.example.org/a.png")),
            PMMarkdownSyntax.inlines("![a](https://pictures.example.org/a.png)"),
        )
    }
}
