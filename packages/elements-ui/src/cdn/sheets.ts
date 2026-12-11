/**
 * Loads the stylesheets a chunk of the no-build files needs, for a page that
 * links `polymorph-base.css` in place of `polymorph.css`.
 *
 * `polymorph.css` holds every member's recipe. `polymorph-base.css` holds the
 * base layer, the host rule and the rules for an element that has not
 * rendered, and each chunk's recipes are a stylesheet beside it. The build
 * writes a call to `loadSheets` at the top of each chunk that has one, so a
 * chunk's elements render after their recipes apply, and a page fetches the
 * recipes of the members it draws.
 *
 * A chunk a module imports runs before that module, so a member's stylesheet
 * follows the stylesheets of the members it renders, as it does in an
 * application a bundler builds.
 *
 * A stylesheet the document already links is not fetched again: a page
 * `polymorph prerender` wrote links the stylesheets of the members it holds
 * after `polymorph-base.css`, each after those of the members it renders
 * (`sheets.json`). The chunk waits for such a link until it has loaded or
 * failed; a link that has done either holds a sheet, an empty one when it
 * failed, in every engine. A stylesheet appended here follows every stylesheet
 * the page links, so the order above holds for both.
 *
 * `polymorph.css` declares `--poly-recipes: all` on the root. Where a page
 * links it, every recipe is already there and nothing more is fetched. A
 * module script runs after the stylesheets the page links before it have
 * loaded, so the value is readable by then.
 */
const WHOLE = '--poly-recipes'

const loading = new Map<string, Promise<void>>()

const whole = (): boolean =>
  getComputedStyle(document.documentElement).getPropertyValue(WHOLE).trim() === 'all'

/** A stylesheet link in the document to `href`, which is resolved, or `null`. */
function linked(href: string): HTMLLinkElement | null {
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet" i]')) {
    if (link.href === href) return link
  }
  return null
}

/** Resolves once a link the page wrote has loaded or failed. */
function settled(link: HTMLLinkElement): Promise<void> {
  if (link.sheet !== null) return Promise.resolve()
  return new Promise<void>((done) => {
    link.addEventListener('load', () => done(), { once: true })
    link.addEventListener('error', () => done(), { once: true })
  })
}

function load(href: string): Promise<void> {
  const known = loading.get(href)
  if (known !== undefined) return known
  const written = linked(href)
  if (written !== null) {
    const loaded = settled(written)
    loading.set(href, loaded)
    return loaded
  }
  const loaded = new Promise<void>((done) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.addEventListener('load', () => done())
    // A member with no recipe is readable and one that never renders is not, so a failed sheet
    // does not hold its chunk back.
    link.addEventListener('error', () => {
      console.error(`polymorph: could not load ${href}, so its members render without their styles`)
      done()
    })
    document.head.append(link)
  })
  loading.set(href, loaded)
  return loaded
}

/** Resolves when each of `files`, named from the chunk at `from`, applies to the page. */
export function loadSheets(files: readonly string[], from: string): Promise<unknown> {
  if (whole()) return Promise.resolve()
  return Promise.all(files.map((file) => load(new URL(file, from).href)))
}
