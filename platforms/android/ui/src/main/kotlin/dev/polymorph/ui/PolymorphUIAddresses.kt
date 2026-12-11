// The engine's rule for an address from content (`contentAddress`, `sourceDomain` and
// `markdownImageShown` in `packages/engine`), which Markdown's links and pictures, a cited
// source's link and a stored document's links follow, as on the web.
//
// Content is text the application did not write: a model's reply, a source a retrieval step or
// a tool result named, or a document a person stored. Text the model read can steer what it
// writes, so an address in content is chosen by whoever wrote that text. An address from content
// is one of four schemes (`http`, `https`, `mailto`, `tel`) or a path inside the application
// (`/x`, `./x`, `../x`, `?x`, `#x`), read after the spaces at its ends are stripped. Anything else
// is refused: another scheme, `//x` and the other forms a browser reads as another host, a bare
// name, an empty address, and an address that holds a control character anywhere. A refused
// address draws no link and no picture. `ContentAddressTest` holds this file to the engine's
// table of cases.

package dev.polymorph.ui

internal object PMContentAddress {
    /** The schemes an address from content may name. */
    private val SCHEMES = setOf("http", "https", "mailto", "tel")

    /** The last C0 control character's code, and DEL's. */
    private const val LAST_CONTROL = 31
    private const val DELETE = 127

    /** A scheme, as RFC 3986 spells one, at the start of an address. */
    private val SCHEME = Regex("^([a-zA-Z][a-zA-Z0-9+.-]*):")

    /** A path inside the application: `/x` (not `//x` or `/\x`), `./x`, `../x`, `?x` or `#x`. */
    private val RELATIVE = Regex("""^(?:/(?![/\\])|\.\.?/|\?|#)""")

    /** The address content may hold, without the spaces at its ends, or null when it is refused. */
    fun check(raw: String?): String? {
        if (raw == null || raw.any { it.code <= LAST_CONTROL || it.code == DELETE }) return null
        val address = raw.trim(' ')
        if (address.isEmpty()) return null
        val scheme = SCHEME.find(address)?.groupValues?.get(1)
        if (scheme != null) return if (scheme.lowercase() in SCHEMES) address else null
        return if (RELATIVE.containsMatchIn(address)) address else null
    }

    /**
     * The host an `http` or `https` address names, as the web's URL parser reads one: after the
     * slashes or backslashes that follow the scheme, up to the path, the query or the fragment,
     * without a user's name or a port, lower case and without a trailing dot. Null for any other
     * address, which names no host (`/x`, `mailto:`, `tel:`). The iOS port reads it the same way,
     * so the two platforms compare one host one way.
     */
    fun host(address: String): String? {
        val scheme = SCHEME.find(address)?.groupValues?.get(1)?.lowercase() ?: return null
        if (scheme != "http" && scheme != "https") return null
        val rest = address.substring(scheme.length + 1).trimStart('/', '\\')
        val authority = rest.takeWhile { it != '/' && it != '\\' && it != '?' && it != '#' }
        var host = authority.substringAfterLast('@')
        if (host.startsWith("[")) {
            val close = host.indexOf(']')
            if (close >= 0) host = host.substring(0, close + 1)
        } else {
            val colon = host.lastIndexOf(':')
            if (colon >= 0 && host.substring(colon + 1).all { it in '0'..'9' }) host = host.substring(0, colon)
        }
        val name = host.lowercase().removeSuffix(".")
        return name.ifEmpty { null }
    }

    /** A host without a leading `www.`. */
    private fun bare(host: String): String = host.removePrefix("www.")

    /**
     * The domain a source shows beside its link: the application's when it is the link's host or
     * a parent of it, ignoring a leading `www.` on either, and the link's own host otherwise. A
     * source whose link is refused, or names no host, draws no link to disagree with, so its
     * domain is shown as written.
     */
    fun sourceDomain(href: String?, domain: String?): String? {
        if (domain == null) return null
        val linkHost = check(href)?.let { host(it) } ?: return domain
        val linked = bare(linkHost)
        // More than a host's name reads as one host and names another (`a.org@b.net`).
        if (domain.trim().any { it.isWhitespace() || it in "/\\?#@:" }) return linked
        val named = host("https://${domain.trim()}") ?: return linked
        val shown = bare(named)
        return if (linked == shown || linked.endsWith(".$shown")) domain else linked
    }

    /**
     * Whether Markdown draws a picture at `source`, an address the rule already passed, under
     * `images`: every picture, none, or those whose `http` or `https` host is listed, compared
     * exactly. A relative picture names no host, so a list refuses it.
     */
    fun pictureShown(source: String, images: PMMarkdownImages?): Boolean =
        when (val chosen = images ?: PMMarkdownImages.Allowed) {
            PMMarkdownImages.Allowed -> true
            PMMarkdownImages.Refused -> false
            is PMMarkdownImages.Hosts -> {
                val pictured = host(source)
                pictured != null && chosen.value.any { host("https://${it.trim()}") == pictured }
            }
        }
}
