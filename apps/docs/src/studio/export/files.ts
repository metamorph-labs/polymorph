import {
  jsonText,
  toFiles,
  type Pairing,
  type Project,
  type ProjectRegistry,
} from '@polymorph/project'
import { composeTheme, emitThemeCSS, moreContrastOf, resolveTheme } from '@polymorph/theme'

import { iconDeclaration, systemFontFiles } from '../assets/files'
import { designTokens } from './dtcg'

/**
 * What Studio exports of a project's design: the files a developer puts beside their code, or an
 * agent reads. They are the theme files polymorph reads (each system and palette as JSON), the
 * stylesheet the engine emits for a pairing, the same pairing's tokens in the Design Tokens
 * Community Group's format, the icon declaration `polymorph icons` compiles with its SVG files,
 * and the font files the system's slots name with the `@font-face` rules that load them.
 *
 * The files are the same for the same project: their order, their names and their text depend on
 * the project alone.
 */

/** One file of an export: its path in the export and its contents. */
export interface ExportFile {
  path: string
  contents: string | Uint8Array
}

export type ExportResult = { ok: true; files: ExportFile[] } | { ok: false; reason: string }

const FORMATS: Record<string, string> = {
  woff2: 'woff2',
  woff: 'woff',
  ttf: 'truetype',
  otf: 'opentype',
}

/** The `@font-face` rules for the project's font files a system's slots name. */
function fontFaces(files: ReturnType<typeof systemFontFiles>): string {
  return files
    .map(({ asset, weight, style }) => {
      const extension = asset.file.slice(asset.file.lastIndexOf('.') + 1)
      return [
        '@font-face {',
        `  font-family: ${JSON.stringify(asset.family ?? asset.name)};`,
        `  src: url(${JSON.stringify(`fonts/${asset.file}`)}) format(${JSON.stringify(FORMATS[extension] ?? extension)});`,
        `  font-weight: ${weight};`,
        `  font-style: ${style};`,
        '  font-display: swap;',
        '}',
      ].join('\n')
    })
    .join('\n\n')
}

/** What the export holds, in words, as its `README.md`. */
function readme(
  pairing: Pairing,
  has: { icons: boolean; fonts: boolean; shared: boolean },
): string {
  const css = `${pairing.system}-${pairing.palette}.css`
  return [
    `# ${pairing.system} with ${pairing.palette}`,
    '',
    'Exported from Polymorph Studio.',
    '',
    `- \`systems/\` and \`palettes/\` hold the theme files. Polymorph reads them, and \`polymorph theme validate\` checks them.`,
    `- \`${css}\` is the stylesheet the engine emits for the pairing. A page that wears it sets \`data-system="${pairing.system}"\` and \`data-palette="${pairing.palette}"\` on its root.`,
    '- `tokens.json` holds the same tokens in the Design Tokens Community Group format, for design tools and token pipelines.',
    ...(has.icons
      ? [
          '- `icons.json` declares the icons, and `icons/` holds their SVG files. `polymorph icons` compiles them.',
        ]
      : []),
    ...(has.fonts
      ? [
          '- `fonts/` holds the font files, and `fonts.css` loads them.',
          ...(has.shared
            ? []
            : [
                '',
                'Some of these fonts may not be shareable. Check each font’s licence before you share this export.',
              ]),
        ]
      : []),
    '',
  ].join('\n')
}

/**
 * The export of a project's pairing. Every system and palette the project holds is written; the
 * stylesheet and the tokens are the pairing's.
 */
export function exportFiles(
  project: Project,
  pairing: Pairing,
  registry: ProjectRegistry,
): ExportResult {
  const system = Object.hasOwn(project.systems, pairing.system)
    ? project.systems[pairing.system]
    : undefined
  const palette = Object.hasOwn(project.palettes, pairing.palette)
    ? project.palettes[pairing.palette]
    : undefined
  if (system === undefined || palette === undefined) {
    return { ok: false, reason: 'The project no longer has this system and palette.' }
  }
  let css: string
  let tokens: object
  try {
    const theme = resolveTheme(composeTheme(system, palette))
    css = emitThemeCSS(theme, moreContrastOf(system, palette, Object.values(project.palettes)))
    tokens = designTokens(theme)
  } catch (error) {
    return {
      ok: false,
      reason: `This system cannot be exported yet: ${error instanceof Error ? error.message : String(error)}`,
    }
  }

  // The theme files as the project's folder holds them, in the order of the theme's schemas.
  const files: ExportFile[] = [...toFiles(project)]
    .filter(([path]) => path.startsWith('systems/') || path.startsWith('palettes/'))
    .map(([path, contents]) => ({ path, contents }))
  files.push({ path: `${pairing.system}-${pairing.palette}.css`, contents: css })
  files.push({ path: 'tokens.json', contents: jsonText(tokens) })

  const icons = Object.values(project.assets)
    .filter((asset) => asset.kind === 'icon')
    .sort((a, b) => a.file.localeCompare(b.file))
  if (icons.length > 0) {
    files.push({ path: 'icons.json', contents: jsonText(iconDeclaration(project, registry)) })
    for (const icon of icons) {
      const bytes = project.files[icon.id]
      if (bytes !== undefined) files.push({ path: `icons/${icon.file}`, contents: bytes })
    }
  }

  const fonts = systemFontFiles(project, system)
  if (fonts.length > 0) {
    for (const font of fonts) files.push({ path: `fonts/${font.asset.file}`, contents: font.bytes })
    files.push({ path: 'fonts.css', contents: `${fontFaces(fonts)}\n` })
  }
  files.push({
    path: 'README.md',
    contents: readme(pairing, {
      icons: icons.length > 0,
      fonts: fonts.length > 0,
      shared: fonts.every((font) => font.asset.shareable === true),
    }),
  })
  return { ok: true, files }
}

/** The bytes of a file of the export. */
export const bytesOf = (file: ExportFile): Uint8Array =>
  typeof file.contents === 'string' ? new TextEncoder().encode(file.contents) : file.contents
