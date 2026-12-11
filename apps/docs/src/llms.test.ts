import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { GUIDES, guideMarkdownPath } from './guide-catalogue'
import { LLMS_PATHS, llmsPaths, readLlmsFiles, toolsCommand } from './llms'
import { TOOLS_NAME } from './reference/facts'
import {
  MCP_CONFIG,
  OWN_THE_CODE,
  QUICK_START,
  TARGETS,
  THEME_STEPS,
  AGENT_SETUP,
  TOOLS,
} from './reference/install'
import { REGISTRY } from './registry'

/**
 * The files an agent fetches first. They are read from the registry the
 * generator wrote, as `vite.config.ts` reads them, so these assertions hold for
 * what the site serves and writes into `dist/`.
 */

const ROOT = resolve(import.meta.dirname, '../../..')
const files = readLlmsFiles(ROOT)
const text = (path: string) => files[path]?.body ?? ''

describe('/llms.txt points an agent at the contract', () => {
  const index = text(LLMS_PATHS.index)

  it('links the system card and the full text', () => {
    expect(index).toContain(`](${LLMS_PATHS.card})`)
    expect(index).toContain(`](${LLMS_PATHS.full})`)
  })

  it('says the card it serves is React’s, and how to get another framework’s', () => {
    // The site serves the card `pnpm registry` writes, which is the React one.
    expect(readFileSync(resolve(ROOT, 'registry/system-card.md'), 'utf8')).toMatch(
      /card is react's/,
    )
    expect(index).toContain('for a React app')
    expect(index).toContain(`${toolsCommand(REGISTRY)} card --framework <name>`)
    for (const framework of Object.keys(REGISTRY.vendor.frameworks)) {
      expect(index, framework).toContain(`\`${framework}\``)
    }
  })

  it('names the MCP server and `init` by the published package, at the release', () => {
    const command = toolsCommand(REGISTRY)
    expect(command).toBe(`npx -y ${TOOLS_NAME}@^${REGISTRY.version}`)
    expect(index).toContain(`\`${command} mcp\``)
    expect(index).toContain(`\`${command} init my-app\``)
    expect(index).not.toContain('<checkout>')
  })

  it('states the facts an agent works by', () => {
    expect(index).toContain('The vocabulary is closed.')
    expect(index).toContain('Screens are specs or TSX under the rules.')
    expect(index).toContain('Every violation names its fix.')
    // An agent weighing the system for a product with a brand reads that the brand fits.
    expect(index).toContain('A product’s own brand fits, and goes in its theme.')
  })

  it('lists every rule on application code, and no rule on the vocabulary alone', () => {
    const named = (applies: string) =>
      new Set(REGISTRY.laws.filter((law) => law.applies === applies).map((law) => law.name))
    const application = named('application')
    expect(application.size).toBeGreaterThan(0)
    for (const name of application) expect(index).toContain(`\`${name}\``)
    for (const name of named('vocabulary')) {
      if (!application.has(name)) expect(index).not.toContain(`\`${name}\``)
    }
  })

  it('stays short enough to read before anything else', () => {
    // It is an index into the contract, not a copy of it. The card is the long read.
    expect(index.length).toBeLessThan(text(LLMS_PATHS.card).length / 4)
  })
})

describe('the files for agents', () => {
  it('are the ones the site knows the paths of before it reads them', () => {
    expect([...llmsPaths()].sort()).toEqual(Object.keys(files).sort())
  })
})

describe('/llms.txt lists the guides', () => {
  const index = text(LLMS_PATHS.index)

  it('links every guide’s markdown file, which the site serves', () => {
    for (const guide of GUIDES) {
      const path = guideMarkdownPath(guide.slug)
      expect(index).toContain(`- [${guide.title}](${path}): ${guide.description}`)
      expect(files[path]?.type, path).toBe('text/markdown')
    }
  })

  it('links only files the site serves and addresses outside it', () => {
    for (const match of index.matchAll(/\]\(([^)\s]+)\)/g)) {
      const href = match[1]!
      if (!href.startsWith('/')) expect(href).toMatch(/^https:\/\//)
      else expect(files[href], href).toBeDefined()
    }
  })

  it('writes each link in full when the build knows the site’s address', () => {
    const origin = 'https://site.test'
    const absolute = readLlmsFiles(ROOT, origin)[LLMS_PATHS.index]?.body ?? ''
    const hrefs = [...absolute.matchAll(/\]\(([^)\s]+)\)/g)].map((match) => match[1]!)
    expect(hrefs.length).toBeGreaterThan(GUIDES.length)
    for (const href of hrefs) expect(href).toMatch(/^https:\/\//)
    expect(absolute).toContain(`](${origin}${guideMarkdownPath('concepts')})`)
  })
})

describe('each guide’s markdown file', () => {
  // A code span or a fence may show link syntax, so both are removed before a check.
  const prose = (body: string) =>
    body.replace(/^( *)(`{3,}|~{3,})[\s\S]*?^\1\2\s*$/gm, '').replace(/(`+)[\s\S]*?\1/g, '')

  it('begins with the guide’s own heading', () => {
    for (const guide of GUIDES) {
      expect(text(guideMarkdownPath(guide.slug)).startsWith(`# ${guide.title}\n`), guide.slug).toBe(
        true,
      )
    }
  })

  it('links the other guides by their markdown files, and nothing by a relative path', () => {
    for (const guide of GUIDES) {
      const body = prose(text(guideMarkdownPath(guide.slug)))
      for (const match of body.matchAll(/\]\(([^)\s]+)\)/g)) {
        const href = match[1]!
        if (href.startsWith('#') || /^(https?:|mailto:)/.test(href)) continue
        // What is left is a path from the site's root, and the site serves a file there.
        expect(files[href.split('#')[0]!], `${guide.slug}: ${href}`).toBeDefined()
      }
    }
  })

  it('writes a link to another guide in full when the build knows the site’s address', () => {
    const origin = 'https://site.test'
    const body = readLlmsFiles(ROOT, origin)[guideMarkdownPath('concepts')]?.body ?? ''
    expect(body).toContain(`](${origin}${guideMarkdownPath('theming')})`)
    expect(prose(body)).not.toMatch(/\]\(\/[^)\s]*\)/)
  })
})

describe('the install page names the same bins', () => {
  // The page's commands are built in `reference/install.ts`, so these are the strings it shows.
  const commands = [
    QUICK_START,
    MCP_CONFIG,
    OWN_THE_CODE.code,
    ...THEME_STEPS.map((step) => step.code),
    ...AGENT_SETUP.map((step) => step.code),
    ...TARGETS.flatMap((target) => [
      ...(target.create === undefined ? [] : [target.create.code]),
      ...target.add.map((step) => step.code),
    ]),
  ].join('\n')

  it('runs the CLI and the MCP server from the published package, never by a bare name', () => {
    // A bare `polymorph` is a command no reader has, and `npx polymorph` fetches someone
    // else's package: the tools are run by their scoped name.
    expect(TOOLS).toBe(`npx -y ${TOOLS_NAME}@latest`)
    expect(MCP_CONFIG).toContain('"command": "npx"')
    expect(MCP_CONFIG).toContain(`"${TOOLS_NAME}@^${REGISTRY.version}", "mcp"`)
    expect(commands).toContain(`${TOOLS} add`)
    expect(commands).toContain(`${TOOLS} init my-app`)
    expect(commands).toContain(`${TOOLS} agents`)
    expect(commands).not.toMatch(/^polymorph(-mcp)?\b/m)
    expect(commands).not.toMatch(/npx (-y )?polymorph\b/)
    expect(commands).not.toContain('node ../polymorph/')
  })
})

describe('/llms-full.txt is the contract in one fetch', () => {
  const card = readFileSync(resolve(ROOT, 'registry/system-card.md'), 'utf8')
  const full = text(LLMS_PATHS.full)

  it('begins with the system card’s first heading', () => {
    const heading = card.split('\n').find((line) => line.startsWith('# '))
    expect(heading).toBeDefined()
    expect(full.startsWith(`${heading}\n`)).toBe(true)
  })

  it('holds the whole card, then the rules page', () => {
    expect(full.startsWith(card.trimEnd())).toBe(true)
    // The rules are the text the site serves as the guide's markdown file, so
    // no link in them is relative to the repository.
    const rules = text(guideMarkdownPath('rules'))
    expect(rules).toContain('## The exception ladder')
    expect(full.endsWith(`${rules.trimEnd()}\n`)).toBe(true)
  })

  it('serves the card itself at /system-card.md', () => {
    expect(text(LLMS_PATHS.card)).toBe(card)
  })
})
