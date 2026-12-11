/**
 * Which addresses content may put in a link or a picture (`contentAddress`), and the domain a
 * cited source shows beside its link (`sourceDomain`).
 *
 * Content is text the application did not write: a model's reply, a source a retrieval step
 * found, a document another person stored. A model's reply can be steered by text it read (a
 * page, a document, a tool's result), so an address in content is chosen by whoever wrote that
 * text. Every member that draws an address from content asks this one rule: Markdown's links and
 * pictures (`markdown/parse.ts`), Citation's and SourceList's sources, and a rich-text document's
 * links (`rich-text/href.ts`). The checks of a screen a model writes (`@polymorph/screen`) keep a
 * copy of the rule, because that package depends on no other, and a law holds the copy to this
 * one on the table of cases in `address-cases.ts`.
 *
 * The rule is an allowlist:
 *
 * - the web, mail and telephone schemes: `http:`, `https:`, `mailto:`, `tel:`;
 * - a path inside the application: `/x`, `./x` or `../x`, a query (`?x`) or a fragment (`#x`).
 *
 * Everything else is refused:
 *
 * - another scheme, because one may run code in the page (`javascript:`, `vbscript:`) or show
 *   content the application did not write (`data:`, `blob:`, `file:`);
 * - `//x`, `/\x`, `\\x` and `\/x`, which a browser reads as another host, so a link off the
 *   application looks like a path;
 * - a bare name (`docs/a`, `example.com`), which a reader takes for a host and a browser resolves
 *   against the page's own address;
 * - an address that holds a control character anywhere, because a browser removes a tab or a line
 *   break from inside an address and strips the others from its ends, so `java\tscript:` is
 *   `javascript:` where it is followed, and the text hides what it names;
 * - an empty address.
 *
 * The spaces a browser strips from an address's ends are stripped, and the rest is the address.
 * A scheme is read as a browser reads one, so `HTTPS:` is `https:`, and a colon after a `/`, `?`
 * or `#` names no scheme: `/a:b` and `#x:y` are paths.
 */

/** The schemes an address from content may name. */
export const CONTENT_ADDRESS_SCHEMES: readonly string[] = ['http', 'https', 'mailto', 'tel']

/** A scheme, as RFC 3986 spells one, at the start of an address. */
const SCHEME = /^([a-z][a-z\d+.-]*):/i

/** A path inside the application: `/x` (not `//x` or `/\x`), `./x`, `../x`, `?x` or `#x`. */
const RELATIVE = /^(?:\/(?![/\\])|\.\.?\/|\?|#)/

/** The last C0 control character's code, and DEL's. */
const LAST_CONTROL = 0x1f
const DELETE = 0x7f

/** Whether the text holds a C0 control character or DEL anywhere. */
function holdsControl(text: string): boolean {
  for (let at = 0; at < text.length; at += 1) {
    const code = text.charCodeAt(at)
    if (code <= LAST_CONTROL || code === DELETE) return true
  }
  return false
}

/**
 * The text without the spaces at its ends, which a URL parser strips. A loop, because a
 * regular expression anchored at the end walks a long run of spaces once for each of them.
 */
function unspaced(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && text[start] === ' ') start += 1
  while (end > start && text[end - 1] === ' ') end -= 1
  return text.slice(start, end)
}

/**
 * The address content may put in a link or a picture, without the spaces at its ends, or `null`
 * when it may not hold one. A member draws a refused address as no link and no picture: the
 * link's text, or the picture's alternative text, as text.
 */
export function contentAddress(raw: unknown): string | null {
  if (typeof raw !== 'string' || holdsControl(raw)) return null
  const address = unspaced(raw)
  if (address === '') return null
  const scheme = SCHEME.exec(address)?.[1]
  if (scheme !== undefined) {
    return CONTENT_ADDRESS_SCHEMES.includes(scheme.toLowerCase()) ? address : null
  }
  return RELATIVE.test(address) ? address : null
}

/** A host as a URL parser writes it, lower case and encoded, or `null` when the text names none. */
function hostOf(address: string): string | null {
  try {
    const host = new URL(address).hostname
    return host === '' ? null : host.replace(/\.$/, '')
  } catch {
    return null
  }
}

/** Text that is a host's name and nothing more: no user, port, path, query or fragment. */
const HOST_NAME = /^[^\s/\\?#@:]+$/

/** A host without a leading `www.`. */
const bare = (host: string): string => host.replace(/^www\./, '')

/**
 * The domain a source shows beside its link (`CitationSource.domain`): the application's
 * domain when it agrees with where the link goes, else the link's own host.
 *
 * The application writes the domain, shortened, and the source's `href` is where the reader is
 * sent. The two come from content separately, so a source could show one domain and open
 * another. The domain agrees when it is the link's host, or a parent of it, ignoring a leading
 * `www.` on either: `example.org` agrees with `https://docs.example.org/x`. When it does not, the
 * host is shown, without a leading `www.`. A domain that is more than a host's name, such as
 * `example.org@elsewhere.net` or `elsewhere.net/example.org`, reads as one host and names another,
 * so the host is shown in its place. A source whose link content may not hold
 * (`contentAddress`) or that names no host (`/x`, `mailto:`) draws no link to disagree with, so
 * its domain is shown as written. With no domain, none is shown.
 */
export function sourceDomain(
  href: string | undefined,
  domain: string | undefined,
): string | undefined {
  if (domain === undefined) return undefined
  const address = contentAddress(href)
  const host = address === null ? null : hostOf(address)
  if (host === null) return domain
  const linked = bare(host)
  if (!HOST_NAME.test(domain.trim())) return linked
  const named = hostOf(`https://${domain.trim()}`)
  if (named === null) return linked
  const shown = bare(named)
  return linked === shown || linked.endsWith(`.${shown}`) ? domain : linked
}
