import { richTextAnnotations, type RichTextDocument } from '@polymorph/engine/rich-text'

import { ACCOUNT_IDS, CAST, SPACES } from './cast'
import { doc, type MarkupNames } from './markup'
import design from './pages/design.txt?raw'
import engineering from './pages/engineering.txt?raw'
import handbook from './pages/handbook.txt?raw'
import product from './pages/product.txt?raw'
import { PAGE_SPECS, THREAD_SPECS, type PageSpec, type ThreadSpec, type Undo } from './pages/specs'
import support from './pages/support.txt?raw'
import { TEMPLATES } from './templates'
import type { Account, Page, Person, Preferences, Seed, Source, Thread, Version } from './types'

/**
 * The wiki as it stands when a person first opens it. Every instant is counted back from `now`, so
 * the pages are always a few days, weeks or months old, whenever the demo is opened.
 */

const DAY_MS = 86_400_000
const HOUR_MS = 3_600_000

/** A small stable number from a string, so each page's times of day differ and never change. */
function hash(text: string): number {
  let value = 7
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 100_003
  return value
}

/** An instant `days` days before `now`, at a working hour that `key` fixes. */
function daysAgo(now: string, days: number, key: string): string {
  const date = new Date(new Date(now).getTime() - days * DAY_MS)
  const mark = hash(key)
  date.setUTCHours(8 + (mark % 9), mark % 60, 0, 0)
  if (date.getTime() >= new Date(now).getTime()) date.setTime(date.getTime() - DAY_MS)
  return date.toISOString()
}

function hoursAgo(now: string, hours: number, key: string): string {
  return new Date(
    new Date(now).getTime() - hours * HOUR_MS - (hash(key) % 50) * 60_000,
  ).toISOString()
}

/** The text files cut into one text for each page id. */
function bodies(): Map<string, string> {
  const out = new Map<string, string>()
  for (const file of [handbook, engineering, product, support, design]) {
    const pieces = file.split(/^=== (.+)$/m)
    for (let index = 1; index < pieces.length; index += 2) {
      out.set((pieces[index] ?? '').trim(), (pieces[index + 1] ?? '').trim())
    }
  }
  return out
}

const HEADING = /^(#{1,3}) /

/** The text before a change, from the text after it. An undo that finds nothing is a fault in the seed. */
export function undo(text: string, steps: Undo[], pageId: string): string {
  let out = text
  for (const step of steps) {
    if (Array.isArray(step)) {
      const [now, before] = step
      if (!out.includes(now)) throw new Error(`seed: ${pageId} does not hold "${now}"`)
      out = out.replaceAll(now, before)
      continue
    }
    const lines = out.split('\n')
    if ('section' in step) {
      const start = lines.indexOf(step.section)
      const level = HEADING.exec(step.section)?.[1]?.length ?? 1
      if (start === -1) throw new Error(`seed: ${pageId} has no section "${step.section}"`)
      let end = start + 1
      while (end < lines.length) {
        const found = HEADING.exec(lines[end] ?? '')?.[1]?.length
        if (found !== undefined && found <= level) break
        end += 1
      }
      lines.splice(start, end - start)
    } else {
      const start = lines.findIndex((line) => line.startsWith(step.block))
      if (start === -1) throw new Error(`seed: ${pageId} has no block "${step.block}"`)
      let end = start
      while (end < lines.length && (lines[end] ?? '').trim() !== '') end += 1
      lines.splice(start, end - start + 1)
    }
    out = lines
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  }
  return out
}

function buildPage(
  spec: PageSpec,
  text: string,
  now: string,
  names: MarkupNames,
  order: number,
): Page {
  const sources: Source[] = spec.sources ?? []
  const pageNames: MarkupNames = {
    person: names.person,
    source: (id) => sources.findIndex((source) => source.id === id) + 1,
  }
  const changes = spec.changes ?? []
  // The newest text first, each older one made by undoing the change that followed it.
  const texts = [text]
  for (const change of changes)
    texts.push(undo(texts[texts.length - 1] ?? '', change.undo, spec.id))
  const count = texts.length
  const versions: Version[] = texts
    .map((held, index): Version => {
      const change = changes[index]
      const number = count - index
      return {
        number,
        by: change?.by ?? spec.by,
        at: daysAgo(now, change?.ago ?? spec.created, `${spec.id}:${number}`),
        note: change?.note ?? 'Created the page.',
        title: spec.title,
        body: doc(held, pageNames),
      }
    })
    .reverse()
  const first = versions[0]
  const last = versions[versions.length - 1]
  if (first === undefined || last === undefined) throw new Error(`seed: ${spec.id} has no version`)
  const age = changes[0]?.ago ?? spec.created
  return {
    id: spec.id,
    spaceId: spec.space,
    parentId: spec.parent ?? null,
    order,
    title: spec.title,
    body: last.body,
    sources,
    versions,
    createdBy: spec.by,
    createdAt: first.at,
    updatedBy: last.by,
    updatedAt: last.at,
    reviewedAt: daysAgo(now, spec.reviewed ?? Math.min(age, 300), `${spec.id}:reviewed`),
    archivedAt:
      spec.archived === undefined ? null : daysAgo(now, spec.archived, `${spec.id}:archived`),
    ...(spec.flaky === true ? { flaky: true } : {}),
  }
}

function buildThread(spec: ThreadSpec, pages: Page[], now: string, names: MarkupNames): Thread {
  const page = pages.find((held) => held.id === spec.page)
  const anchor =
    page === undefined
      ? undefined
      : richTextAnnotations(page.body).find((held) => held.id === spec.id)
  if (anchor === undefined) throw new Error(`seed: thread ${spec.id} has no anchor in ${spec.page}`)
  return {
    id: spec.id,
    pageId: spec.page,
    quote: anchor.text,
    resolvedBy: spec.resolved?.by ?? null,
    resolvedAt:
      spec.resolved === undefined ? null : hoursAgo(now, spec.resolved.ago, `${spec.id}:resolved`),
    comments: spec.comments.map((comment, index) => ({
      id: `${spec.id}-c${index + 1}`,
      by: comment.by,
      at: hoursAgo(now, comment.ago, `${spec.id}:${index}`),
      body: doc(comment.text, names),
      edited: comment.edited === true,
    })),
  }
}

export const DEFAULT_PREFERENCES: Preferences = {
  density: 'system',
  textSize: 'md',
  showContents: true,
  showResolved: false,
  toolbar: 'fixed',
  startPage: 'home',
  homeSpace: 'handbook',
  followOnEdit: true,
  followOnComment: true,
  notifyMentions: true,
  weeklyDigest: false,
  reviewMonths: 12,
}

function withParagraph(body: RichTextDocument, text: string): RichTextDocument {
  return {
    ...body,
    blocks: [...body.blocks, { type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

function buildAccounts(pages: Page[], now: string): Account[] {
  const body = (id: string) => pages.find((page) => page.id === id)
  const failover = body('eng-runbook-db')
  const week = body('sup-wk-48')
  const accounts: Record<
    (typeof ACCOUNT_IDS)[number],
    Omit<Account, 'personId' | 'recentSearches'>
  > = {
    priya: {
      starred: ['eng-incident', 'eng-solver', 'eng-arch', 'hb-time-off', 'prod-spec-holidays'],
      following: [
        'eng-incident',
        'eng-oncall',
        'eng-runbook-feed',
        'eng-deploy',
        'eng-pm-export',
        'prod-strategy',
        'prod-spec-holidays',
        'sup-wk-48',
      ],
      drafts:
        failover === undefined
          ? {}
          : {
              'eng-runbook-db': {
                title: failover.title,
                body: withParagraph(
                  failover.body,
                  'If the promoted replica is in a different zone from the application, expect slower queries until the old primary is back.',
                ),
                sources: failover.sources,
                savedAt: hoursAgo(now, 19, 'draft:priya'),
              },
            },
      preferences: { ...DEFAULT_PREFERENCES, homeSpace: 'engineering' },
    },
    tomas: {
      starred: ['sup-escalation', 'sup-sla', 'sup-macros', 'eng-incident'],
      following: ['sup-escalation', 'sup-sla', 'sup-faq-holiday', 'eng-incident', 'prod-rel-nov'],
      drafts:
        week === undefined
          ? {}
          : {
              'sup-wk-48': {
                title: week.title,
                body: withParagraph(
                  week.body,
                  'Also: two operators asked for the weekly numbers by email.',
                ),
                sources: week.sources,
                savedAt: hoursAgo(now, 3, 'draft:tomas'),
              },
            },
      preferences: { ...DEFAULT_PREFERENCES, homeSpace: 'support' },
    },
    ines: {
      starred: [],
      following: [],
      drafts: {},
      preferences: { ...DEFAULT_PREFERENCES, homeSpace: 'design' },
    },
  }
  return ACCOUNT_IDS.map((personId) => ({ personId, recentSearches: [], ...accounts[personId] }))
}

/** The whole wiki, resolved against an instant. */
export function buildSeed(now: string): Seed {
  const people: Person[] = CAST.map(({ joinedDaysAgo, ...person }) => ({
    ...person,
    joined: daysAgo(now, joinedDaysAgo, person.id).slice(0, 10),
  }))
  const names: MarkupNames = {
    person: (id) => people.find((person) => person.id === id)?.name ?? id,
    source: () => 1,
  }
  const texts = bodies()
  const orders = new Map<string, number>()
  const pages = PAGE_SPECS.map((spec) => {
    const text = texts.get(spec.id)
    if (text === undefined) throw new Error(`seed: no text for ${spec.id}`)
    const key = `${spec.space}:${spec.parent ?? ''}`
    const order = orders.get(key) ?? 0
    orders.set(key, order + 1)
    return buildPage(spec, text, now, names, order)
  })
  const threads = THREAD_SPECS.map((spec) => buildThread(spec, pages, now, names))
  return {
    now,
    people,
    spaces: SPACES,
    pages,
    threads,
    templates: TEMPLATES,
    accounts: buildAccounts(pages, now),
  }
}
