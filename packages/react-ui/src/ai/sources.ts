/**
 * A source that supports a sentence. Three members share this shape:
 * `Citation` marks one inline, `SourceList` lists them under a reply, and
 * `Markdown` resolves a `[n]` in the model's prose to the nth source.
 *
 * `href` is where the reader goes. A source with no address, such as a file
 * the reader uploaded or a record in the app, leaves it out, and is drawn as
 * text with no link. The other fields are what the app already knows about the
 * source: its title, its host, and the passage that answered. The app
 * formats them and nothing here derives them (Timeline's rule for time applies
 * to a domain too).
 */
export interface CitationSource {
  /** The page's own title, or the app's name for it. */
  title: string
  /** The link target. A source with no address leaves it out, and draws no link. */
  href?: string
  /** The host, already shortened by the app, such as `example.org` and not a URL. */
  domain?: string
  /** The passage that answered, as the preview's body. */
  snippet?: string
}
