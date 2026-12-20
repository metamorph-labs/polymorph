import type { Formatter } from './emit-core'

/**
 * Prettier's standalone build, with the plugins every emitted file needs, as the formatter
 * `emit-browser.ts` takes.
 *
 * The plugins are TypeScript's parser and the printer it prints with (`estree`), the HTML
 * printer, which formats a Vue single-file component, Babel's, whose expression parsers format
 * the bindings in a Vue template, and Angular's, which formats the template inside an Angular
 * component. With them the standalone build writes what Prettier writes in node, and
 * `emit-browser.test.ts` holds it to that for every framework. A page calls this on its first
 * emit, so it loads Prettier only then.
 */
export async function standaloneFormatter(): Promise<Formatter> {
  const [{ format }, typescript, estree, html, babel, angular] = await Promise.all([
    import('prettier/standalone'),
    import('prettier/plugins/typescript'),
    import('prettier/plugins/estree'),
    import('prettier/plugins/html'),
    import('prettier/plugins/babel'),
    import('prettier/plugins/angular'),
  ])
  const plugins = [typescript, estree, html, babel, angular]
  return (source, options) => format(source, { ...options, plugins })
}
