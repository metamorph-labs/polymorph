import { describe, expect, it } from 'vitest'

import {
  RICH_TEXT_FORMAT,
  richTextAnnotations,
  type RichTextDocument,
} from '@polymorph/engine/rich-text'

import { doc } from '../data/markup'
import { plain } from '../logic/body'
import { isLive } from '../logic/tree'
import { seed } from '../test/fixtures'
import { accountOf, fromSeed, isOpen, pageOf, reduce, threadsOf, type WikiState } from './store'

const at = '2026-03-04T15:00:00.000Z'
const start = (): WikiState => ({ ...fromSeed(seed()), me: 'priya', loaded: true })
const words = (text: string): RichTextDocument => doc(text)

describe('accounts', () => {
  it('stars and follows for the person signed in only', () => {
    let state = reduce(start(), { type: 'star', pageId: 'des-maps' })
    state = reduce(state, { type: 'follow', pageId: 'des-maps' })
    expect(accountOf(state).starred).toContain('des-maps')
    expect(accountOf(state).following).toContain('des-maps')
    expect(accountOf({ ...state, me: 'tomas' }).starred).not.toContain('des-maps')
    state = reduce(state, { type: 'star', pageId: 'des-maps' })
    expect(accountOf(state).starred).not.toContain('des-maps')
  })

  it('keeps the latest searches, each once, newest first', () => {
    let state = start()
    for (const query of ['solver', 'on-call', ' Solver ', ''])
      state = reduce(state, { type: 'searched', query })
    expect(accountOf(state).recentSearches.slice(0, 2)).toEqual(['Solver', 'on-call'])
    expect(accountOf(reduce(state, { type: 'clearSearches' })).recentSearches).toEqual([])
  })

  it('signs out and in without losing what an account holds', () => {
    const state = reduce(reduce(start(), { type: 'star', pageId: 'des-maps' }), { type: 'signOut' })
    expect(state.me).toBeNull()
    expect(accountOf(reduce(state, { type: 'signIn', personId: 'priya' })).starred).toContain(
      'des-maps',
    )
  })
})

describe('writing', () => {
  it('publishes a version, clears the draft and follows the page', () => {
    const draft = { title: 'Maps', body: words('Draft.'), sources: [], savedAt: at }
    let state = reduce(start(), { type: 'saveDraft', key: 'des-maps', draft })
    expect(accountOf(state).drafts['des-maps']).toEqual(draft)
    const before = pageOf(state, 'des-maps')
    state = reduce(state, {
      type: 'publish',
      pageId: 'des-maps',
      title: 'Maps and colour, again',
      body: words('New words.'),
      sources: [],
      note: 'Rewrote it.',
      at,
    })
    const page = pageOf(state, 'des-maps')
    expect(page?.title).toBe('Maps and colour, again')
    expect(page?.versions.length).toBe((before?.versions.length ?? 0) + 1)
    expect(page?.versions.at(-1)).toMatchObject({ by: 'priya', note: 'Rewrote it.', at })
    expect(page?.updatedBy).toBe('priya')
    expect(accountOf(state).drafts['des-maps']).toBeUndefined()
    expect(accountOf(state).following).toContain('des-maps')
  })

  it('creates a page last under its parent, with a first version', () => {
    const state = reduce(start(), {
      type: 'create',
      id: 'des-new',
      spaceId: 'design',
      parentId: null,
      title: 'New',
      body: words('Hello.'),
      sources: [],
      at,
    })
    const page = pageOf(state, 'des-new')
    expect(page?.versions.map((version) => version.number)).toEqual([1])
    const siblings = state.pages.filter(
      (held) => held.spaceId === 'design' && held.parentId === null && isLive(held),
    )
    expect(Math.max(...siblings.map((held) => held.order))).toBe(page?.order)
  })

  it('restores an old version as a new one', () => {
    const before = pageOf(start(), 'eng-incident')
    const state = reduce(start(), {
      type: 'restoreVersion',
      pageId: 'eng-incident',
      number: 1,
      note: 'Back.',
      at,
    })
    const page = pageOf(state, 'eng-incident')
    expect(page?.versions.length).toBe((before?.versions.length ?? 0) + 1)
    expect(plain(page?.body ?? words(''))).toBe(plain(before?.versions[0]?.body ?? words('x')))
  })

  it('deletes a page with what is under it, its threads and what accounts held of it', () => {
    const state = reduce(start(), { type: 'delete', pageId: 'eng-ops' })
    expect(pageOf(state, 'eng-ops')).toBeUndefined()
    expect(pageOf(state, 'eng-incident')).toBeUndefined()
    expect(threadsOf(state, 'eng-incident')).toEqual([])
    expect(accountOf(state).starred).not.toContain('eng-incident')
  })

  it('puts a snapshot back', () => {
    const first = start()
    const snapshot = { pages: first.pages, threads: first.threads, accounts: first.accounts }
    const state = reduce(reduce(first, { type: 'delete', pageId: 'eng-ops' }), {
      type: 'put',
      snapshot,
    })
    expect(state.pages).toBe(first.pages)
    expect(accountOf(state).starred).toContain('eng-incident')
  })
})

describe('comments', () => {
  const comment = { id: 'c-new', by: 'priya', at, body: words('A thought.'), edited: false }

  it('starts a thread with its anchor in the page', () => {
    const body: RichTextDocument = { format: RICH_TEXT_FORMAT, blocks: [] }
    const thread = {
      id: 't-new',
      pageId: 'des-maps',
      quote: 'Grey',
      resolvedBy: null,
      resolvedAt: null,
      comments: [comment],
    }
    const state = reduce(start(), { type: 'startThread', thread, body })
    expect(threadsOf(state, 'des-maps').map((held) => held.id)).toContain('t-new')
    expect(pageOf(state, 'des-maps')?.body).toBe(body)
    expect(accountOf(state).following).toContain('des-maps')
  })

  it('replies, resolves and reopens', () => {
    let state = reduce(start(), { type: 'reply', threadId: 't-inc-1', comment })
    const thread = () => state.threads.find((held) => held.id === 't-inc-1')
    expect(thread()?.comments.at(-1)).toBe(comment)
    state = reduce(state, { type: 'resolve', threadId: 't-inc-1', at })
    expect(thread()).toMatchObject({ resolvedBy: 'priya', resolvedAt: at })
    state = reduce(state, { type: 'reopen', threadId: 't-inc-1' })
    expect(thread() !== undefined && isOpen(thread()!)).toBe(true)
  })

  it('edits a comment and marks it edited', () => {
    const state = reduce(start(), {
      type: 'editComment',
      threadId: 't-inc-1',
      commentId: seed().threads[0]!.comments[0]!.id,
      body: words('Changed.'),
    })
    expect(state.threads[0]?.comments[0]).toMatchObject({ edited: true })
  })

  it('removes a thread and its anchor with its last comment', () => {
    const single = seed().threads.find(
      (thread) => thread.comments.length === 1 && thread.resolvedAt === null,
    )
    if (single === undefined) throw new Error('no thread with one comment')
    const state = reduce(start(), {
      type: 'deleteComment',
      threadId: single.id,
      commentId: single.comments[0]!.id,
    })
    expect(state.threads.some((thread) => thread.id === single.id)).toBe(false)
    expect(
      richTextAnnotations(pageOf(state, single.pageId)?.body).some((held) => held.id === single.id),
    ).toBe(false)
  })
})

describe('the demo', () => {
  it('resets to the seed and keeps the person signed in', () => {
    const changed = reduce(start(), { type: 'delete', pageId: 'eng-ops' })
    const state = reduce(changed, { type: 'reset', seed: seed() })
    expect(pageOf(state, 'eng-ops')).toBeDefined()
    expect(state.me).toBe('priya')
    expect(state.loaded).toBe(true)
  })

  it('remembers a page that has failed once in this sitting', () => {
    const state = reduce(reduce(start(), { type: 'retried', pageId: 'hb-vendors' }), {
      type: 'retried',
      pageId: 'hb-vendors',
    })
    expect(state.retried).toEqual(['hb-vendors'])
  })
})
