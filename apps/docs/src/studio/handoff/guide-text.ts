import type { Pairing } from '@polymorph/project'

import type { GuideTokens, SystemGuide } from './guide'

/**
 * The system guide written as a file: Markdown, which a repository or a wiki keeps and the Markdown
 * member shows, and HTML, a page of its own that wears the project's main system.
 *
 * Both say the same things in the same order. The HTML page's own styles read only the theme's
 * tokens, so its type, spacing and colours are the system's.
 */

const pairingWords = (pairing: Pairing) =>
  `“${pairing.system}” with the palette “${pairing.palette}”`

const cell = (text: string) => text.replaceAll('|', '\\|').replaceAll('\n', ' ')

const row = (cells: readonly string[]) => `| ${cells.map(cell).join(' | ')} |`

function table(head: readonly string[], rows: readonly (readonly string[])[]): string[] {
  return [row(head), `| ${head.map(() => '---').join(' | ')} |`, ...rows.map(row), '']
}

const code = (text: string) => `\`${text.replaceAll('`', '')}\``

/** The guide's sections, each with an anchor for the contents. */
export const GUIDE_SECTIONS = [
  ['systems', 'Systems'],
  ['palettes', 'Palettes'],
  ['tokens', 'Tokens'],
  ['members', 'Components in use'],
  ['one-offs', 'One-offs'],
  ['screens', 'Screens'],
] as const

function intro(guide: SystemGuide): string {
  return `The design system of “${guide.project}”, written by Polymorph Studio with Polymorph ${guide.version}. A screen wears the system ${pairingWords(guide.main)} unless the guide says otherwise.`
}

/** The guide as Markdown. */
export function guideMarkdown(guide: SystemGuide): string {
  const lines: string[] = [`# ${guide.project}: system guide`, '', intro(guide), '']

  lines.push('## Systems', '')
  for (const system of guide.systems) {
    lines.push(`### ${system.name}`, '')
    if (system.register !== undefined) lines.push(system.register, '')
    lines.push(...table(['Choice', 'Setting'], system.choices))
    lines.push(...table(['Font', 'Family'], system.fonts))
    if (system.exceptions.length > 0) {
      lines.push(
        '**Component exceptions.** Each changes one component everywhere the system is worn.',
        '',
        ...table(
          ['Component', 'Change', 'Why'],
          system.exceptions.map((each) => [each.member, each.change, each.because]),
        ),
      )
    }
    lines.push(
      system.screens.length === 0
        ? 'No screen wears it yet.'
        : `Worn by: ${system.screens.join(', ')}.`,
      '',
    )
  }

  lines.push('## Palettes', '')
  for (const palette of guide.palettes) {
    lines.push(`### ${palette.name}`, '', ...table(['Choice', 'Setting'], palette.choices))
    if (palette.pins.length > 0) {
      lines.push(
        '**Pinned colours.** The palette sets these exactly; the system derives every other.',
        '',
        ...table(
          ['Colour', 'Mode', 'Value'],
          palette.pins.map((pin) => [
            pin.role,
            pin.mode === 'light' ? 'Light' : 'Dark',
            code(pin.color),
          ]),
        ),
      )
    }
    lines.push(
      palette.screens.length === 0
        ? 'No screen wears it yet.'
        : `Worn by: ${palette.screens.join(', ')}.`,
      '',
    )
  }

  lines.push(
    '## Tokens',
    '',
    'Every value a component reads, as a CSS custom property, in light and dark mode. Code never writes these values: it names components, and the components read the tokens.',
    '',
  )
  for (const tokens of guide.tokens) lines.push(...tokenMarkdown(tokens))

  lines.push('## Components in use', '')
  lines.push(
    ...(guide.members.length === 0
      ? ['No screen uses a component yet.', '']
      : table(
          ['Component', 'Times drawn', 'Screens'],
          guide.members.map((member) => [
            member.name,
            String(member.count),
            member.screens.join(', '),
          ]),
        )),
  )

  lines.push('## One-offs', '')
  lines.push(
    ...(guide.oneOffs.length === 0
      ? ['Every screen follows the system: no one-offs.', '']
      : [
          'Where a screen changes a component in a way the system does not give, with the reason.',
          '',
          ...table(
            ['Component', 'Change', 'Kind', 'Where', 'Why'],
            guide.oneOffs.map((each) => [
              each.member,
              each.change,
              each.kind,
              each.where,
              each.because,
            ]),
          ),
        ]),
  )

  lines.push('## Screens', '')
  lines.push(
    ...table(
      ['Screen', 'In code', 'Wears', 'States', 'What it is for'],
      guide.screens.map((screen) => [
        screen.title,
        code(screen.name),
        `${screen.pairing.system} with ${screen.pairing.palette}`,
        screen.states.join(', ') || 'None',
        screen.purpose,
      ]),
    ),
  )
  return lines.join('\n')
}

function tokenMarkdown(tokens: GuideTokens): string[] {
  const lines = [`### ${tokens.pairing.system} with ${tokens.pairing.palette}`, '']
  if (tokens.fault !== undefined)
    return [...lines, `The tokens cannot be built: ${tokens.fault}`, '']
  for (const family of tokens.families) {
    lines.push(
      `#### ${family.family}`,
      '',
      ...table(
        ['Token', 'Light', 'Dark', 'Set by'],
        family.rows.map((each) => [
          code(each.name),
          code(each.light),
          each.dark === each.light ? 'Same' : code(each.dark),
          each.source,
        ]),
      ),
    )
  }
  return lines
}

/* -------------------------------------------------------------------------- */
/* HTML                                                                       */
/* -------------------------------------------------------------------------- */

const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

/** A value that is a colour, which the page shows beside a swatch of it. */
const COLOUR = /^(?:#[0-9a-f]{3,8}|(?:rgb|rgba|hsl|hsla|oklch|oklab|color)\(.*\))$/i

/** The page's own styles. They read only the theme's tokens. */
const STYLES = `
body {
  margin: 0;
  background: var(--pm-bg-app);
  color: var(--pm-text-primary);
  font-family: var(--pm-text-md-family);
  font-size: var(--pm-text-md-size);
  line-height: var(--pm-text-md-line-height);
}
main {
  max-inline-size: calc(var(--pm-space-10) * 14);
  margin-inline: auto;
  padding-block: var(--pm-space-10);
  padding-inline: var(--pm-space-6);
}
h1, h2, h3, h4 { margin-block: 0 var(--pm-space-4); }
h1 {
  font-family: var(--pm-text-3xl-family);
  font-size: var(--pm-text-3xl-size);
  line-height: var(--pm-text-3xl-line-height);
  font-weight: var(--pm-text-3xl-weight);
  letter-spacing: var(--pm-text-3xl-tracking);
}
h2 {
  margin-block-start: var(--pm-space-10);
  padding-block-start: var(--pm-space-6);
  border-block-start: var(--pm-border-width) solid var(--pm-border-subtle);
  font-family: var(--pm-text-2xl-family);
  font-size: var(--pm-text-2xl-size);
  line-height: var(--pm-text-2xl-line-height);
  font-weight: var(--pm-text-2xl-weight);
  letter-spacing: var(--pm-text-2xl-tracking);
}
h3 {
  margin-block-start: var(--pm-space-8);
  font-family: var(--pm-text-xl-family);
  font-size: var(--pm-text-xl-size);
  line-height: var(--pm-text-xl-line-height);
  font-weight: var(--pm-text-xl-weight);
}
h4 {
  margin-block-start: var(--pm-space-6);
  font-family: var(--pm-text-lg-family);
  font-size: var(--pm-text-lg-size);
  line-height: var(--pm-text-lg-line-height);
  font-weight: var(--pm-text-lg-weight);
}
p, ul { margin-block: 0 var(--pm-space-4); }
.secondary { color: var(--pm-text-secondary); }
table {
  inline-size: 100%;
  margin-block: 0 var(--pm-space-6);
  border-collapse: collapse;
  font-size: var(--pm-text-sm-size);
  line-height: var(--pm-text-sm-line-height);
}
th, td {
  padding-block: var(--pm-space-2);
  padding-inline: var(--pm-space-3);
  border-block-end: var(--pm-border-width) solid var(--pm-border-subtle);
  text-align: start;
  vertical-align: top;
}
th { color: var(--pm-text-secondary); font-weight: var(--pm-text-sm-weight); }
code { font-family: var(--pm-font-mono); overflow-wrap: anywhere; }
.swatch {
  display: inline-block;
  inline-size: var(--pm-space-4);
  block-size: var(--pm-space-4);
  margin-inline-end: var(--pm-space-2);
  border: var(--pm-border-width) solid var(--pm-border-default);
  border-radius: var(--pm-radius-sm);
  vertical-align: middle;
}
`

function htmlTable(head: readonly string[], rows: readonly (readonly string[])[]): string {
  return [
    '<table>',
    `<thead><tr>${head.map((each) => `<th scope="col">${escape(each)}</th>`).join('')}</tr></thead>`,
    '<tbody>',
    // The cells are written already escaped, so a cell may hold a swatch or code.
    ...rows.map((cells) => `<tr>${cells.map((each) => `<td>${each}</td>`).join('')}</tr>`),
    '</tbody>',
    '</table>',
  ].join('\n')
}

const htmlCode = (text: string) => `<code>${escape(text)}</code>`

function valueCell(value: string): string {
  if (!COLOUR.test(value.trim())) return htmlCode(value)
  return `<span class="swatch" style="background: ${escape(value)}"></span>${htmlCode(value)}`
}

const words = (rows: readonly (readonly string[])[]) =>
  rows.map((cells) => cells.map((each) => escape(each)))

/**
 * The guide as an HTML page. `css` is the stylesheet the engine emits for the main pairing, which
 * the page wears.
 */
export function guideHtml(guide: SystemGuide, css: string): string {
  const parts: string[] = []
  const add = (...html: string[]) => parts.push(...html)

  add(
    `<h1>${escape(guide.project)}: system guide</h1>`,
    `<p class="secondary">${escape(intro(guide))}</p>`,
    '<nav aria-label="Contents"><ul>',
    ...GUIDE_SECTIONS.map(([id, title]) => `<li><a href="#${id}">${escape(title)}</a></li>`),
    '</ul></nav>',
  )

  add('<h2 id="systems">Systems</h2>')
  for (const system of guide.systems) {
    add(`<h3>${escape(system.name)}</h3>`)
    if (system.register !== undefined) add(`<p>${escape(system.register)}</p>`)
    add(htmlTable(['Choice', 'Setting'], words(system.choices)))
    add(htmlTable(['Font', 'Family'], words(system.fonts)))
    if (system.exceptions.length > 0) {
      add(
        '<p><strong>Component exceptions.</strong> Each changes one component everywhere the system is worn.</p>',
        htmlTable(
          ['Component', 'Change', 'Why'],
          words(system.exceptions.map((each) => [each.member, each.change, each.because])),
        ),
      )
    }
    add(
      `<p class="secondary">${escape(system.screens.length === 0 ? 'No screen wears it yet.' : `Worn by: ${system.screens.join(', ')}.`)}</p>`,
    )
  }

  add('<h2 id="palettes">Palettes</h2>')
  for (const palette of guide.palettes) {
    add(
      `<h3>${escape(palette.name)}</h3>`,
      htmlTable(['Choice', 'Setting'], words(palette.choices)),
    )
    if (palette.pins.length > 0) {
      add(
        '<p><strong>Pinned colours.</strong> The palette sets these exactly; the system derives every other.</p>',
        htmlTable(
          ['Colour', 'Mode', 'Value'],
          palette.pins.map((pin) => [
            escape(pin.role),
            pin.mode === 'light' ? 'Light' : 'Dark',
            valueCell(pin.color),
          ]),
        ),
      )
    }
    add(
      `<p class="secondary">${escape(palette.screens.length === 0 ? 'No screen wears it yet.' : `Worn by: ${palette.screens.join(', ')}.`)}</p>`,
    )
  }

  add(
    '<h2 id="tokens">Tokens</h2>',
    '<p>Every value a component reads, as a CSS custom property, in light and dark mode. Code never writes these values: it names components, and the components read the tokens.</p>',
  )
  for (const tokens of guide.tokens) {
    add(`<h3>${escape(`${tokens.pairing.system} with ${tokens.pairing.palette}`)}</h3>`)
    if (tokens.fault !== undefined) {
      add(`<p>${escape(`The tokens cannot be built: ${tokens.fault}`)}</p>`)
      continue
    }
    for (const family of tokens.families) {
      add(
        `<h4>${escape(family.family)}</h4>`,
        htmlTable(
          ['Token', 'Light', 'Dark', 'Set by'],
          family.rows.map((each) => [
            htmlCode(each.name),
            valueCell(each.light),
            each.dark === each.light ? 'Same' : valueCell(each.dark),
            escape(each.source),
          ]),
        ),
      )
    }
  }

  add('<h2 id="members">Components in use</h2>')
  add(
    guide.members.length === 0
      ? '<p>No screen uses a component yet.</p>'
      : htmlTable(
          ['Component', 'Times drawn', 'Screens'],
          words(
            guide.members.map((member) => [
              member.name,
              String(member.count),
              member.screens.join(', '),
            ]),
          ),
        ),
  )

  add('<h2 id="one-offs">One-offs</h2>')
  add(
    guide.oneOffs.length === 0
      ? '<p>Every screen follows the system: no one-offs.</p>'
      : [
          '<p>Where a screen changes a component in a way the system does not give, with the reason.</p>',
          htmlTable(
            ['Component', 'Change', 'Kind', 'Where', 'Why'],
            words(
              guide.oneOffs.map((each) => [
                each.member,
                each.change,
                each.kind,
                each.where,
                each.because,
              ]),
            ),
          ),
        ].join('\n'),
  )

  add(
    '<h2 id="screens">Screens</h2>',
    htmlTable(
      ['Screen', 'In code', 'Wears', 'States', 'What it is for'],
      guide.screens.map((screen) => [
        escape(screen.title),
        htmlCode(screen.name),
        escape(`${screen.pairing.system} with ${screen.pairing.palette}`),
        escape(screen.states.join(', ') || 'None'),
        escape(screen.purpose),
      ]),
    ),
  )

  return [
    '<!doctype html>',
    // No `data-mode`: the page opens in the system's own default mode.
    `<html lang="en" data-system="${escape(guide.main.system)}" data-palette="${escape(guide.main.palette)}">`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escape(`${guide.project}: system guide`)}</title>`,
    `<style>\n${css}\n${STYLES}</style>`,
    '</head>',
    '<body>',
    '<main>',
    ...parts,
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n')
}
