import { userEvent } from 'vitest/browser'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { installTestTheme } from '@polymorph/engine/testing'

import type { MountAdapter, MountProps } from './run'

/**
 * The law for what a Command's status region says (`design/components/command.md`,
 * A11y), which every web shell's Command test calls with its mount adapter.
 * A contract's `announces` statement reads one fixture entry's words
 * (`docs/conformance.md`). This law reads the words in each state the region
 * has, by default and in a host's words from `spoken`, with what `spoken` is
 * given.
 *
 * It mounts the fixture entry that opens the palette on four commands and sets
 * the props under test over it, because a palette is open only while its
 * launcher holds it open.
 */

const STATE = 'open'

export interface CommandLaw {
  /** The shell's name as the law's titles say it: `Vue`. */
  readonly shell: string
  /** The shell's mount adapter. */
  readonly adapter: MountAdapter
}

/** What `spoken` is given. */
interface CommandStatus {
  loading: boolean
  count: number
}

/** The status region of the palette mounted last, whose panel is the last on the page. */
function status(): HTMLElement {
  const element = [
    ...document.querySelectorAll<HTMLElement>('[data-member="command"] [role="status"]'),
  ].at(-1)
  if (element === undefined) throw new Error('the Command drew no status region')
  return element
}

/** The search field of the palette mounted last. */
function field(): HTMLInputElement {
  const input = [
    ...document.querySelectorAll<HTMLInputElement>('[data-member="command"] input'),
  ].at(-1)
  if (input === undefined) throw new Error('the Command drew no field')
  return input
}

/** The highlighted row of the palette mounted last, which Enter runs. */
function highlighted(): HTMLElement | undefined {
  const panel = [...document.querySelectorAll<HTMLElement>('[data-member="command"]')].at(-1)
  return [...(panel?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])].find((row) =>
    row.hasAttribute('data-highlighted'),
  )
}

/** The rows of the palette mounted last. */
function rows(): HTMLElement[] {
  const panel = [...document.querySelectorAll<HTMLElement>('[data-member="command"]')].at(-1)
  return [...(panel?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]
}

/**
 * Four commands, the first of which no query below leaves. Each records its id in `ran` when
 * it runs.
 */
function recorded() {
  const ran: string[] = []
  const items = [
    ['new', 'New ticket'],
    ['search', 'Search tickets'],
    ['assign', 'Assign to me'],
    ['archive', 'Archive ticket'],
  ].map(([id = '', label = '']) => ({
    id,
    label,
    onSelect: () => {
      ran.push(id)
    },
  }))
  return { ran, items }
}

/** Waits until the status region says `expected`. */
async function says(expected: string): Promise<void> {
  await vi.waitFor(() => expect(status().textContent?.trim()).toBe(expected), {
    timeout: 2000,
    interval: 25,
  })
}

/** A host's words in French, and what it was given, last call last. */
function french() {
  const given: CommandStatus[] = []
  const spoken = ({ loading, count }: CommandStatus) => {
    given.push({ loading, count })
    if (loading) return 'Chargement des commandes…'
    return count === 1 ? '1 commande' : `${count} commandes`
  }
  return { given, spoken }
}

export function commandLaw({ shell, adapter }: CommandLaw): void {
  describe(`${shell} Command — what its status region says`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
    })

    async function mount(overrides: MountProps['overrides'] = {}): Promise<void> {
      const { unmount } = await adapter.mount('Command', { state: STATE, overrides })
      unmounts.push(unmount)
    }

    it('says how many commands are shown, in English by default', async () => {
      await mount()
      await says('4 commands')
    })

    it('says one command in the singular, in English by default', async () => {
      await mount()
      await says('4 commands')
      await userEvent.type(field(), 'archive')
      await says('1 command')
    })

    it('says the commands are loading, in English by default', async () => {
      await mount({ loading: true })
      await says('Loading commands…')
    })

    it('says emptyMessage when nothing is shown', async () => {
      await mount({ items: [] })
      await says('No results')
    })

    it('says the host’s count from spoken, given how many commands are shown', async () => {
      const host = french()
      await mount({ spoken: host.spoken })
      await says('4 commandes')
      expect(host.given.at(-1)).toEqual({ loading: false, count: 4 })
      expect(status().textContent).not.toMatch(/commands/)
    })

    it('says the host’s loading sentence from spoken, given that the commands load', async () => {
      const host = french()
      await mount({ spoken: host.spoken, loading: true })
      await says('Chargement des commandes…')
      expect(host.given.at(-1)).toEqual({ loading: true, count: 4 })
    })

    it('gives spoken the count the query leaves', async () => {
      const host = french()
      await mount({ spoken: host.spoken })
      await says('4 commandes')
      await userEvent.type(field(), 'archive')
      await says('1 commande')
      expect(host.given.at(-1)).toEqual({ loading: false, count: 1 })
    })

    it('says emptyMessage, not the host’s count, when nothing is shown', async () => {
      const host = french()
      await mount({ spoken: host.spoken, items: [], emptyMessage: 'Aucune commande' })
      await says('Aucune commande')
      expect(host.given.some((given) => !given.loading && given.count === 0)).toBe(false)
    })
  })

  /*
   * Enter runs the highlighted row, and the highlighted row is the top row of what the query
   * shows (`design/components/command.md`, States). A row the query hides is never run, however
   * the text arrived: typed key by key, or inserted in one step, as a paste or dictation inserts
   * it. `archi` is typed key by key because the query one key shorter, `arch`, also shows
   * "Search tickets" above "Archive ticket".
   */
  describe(`${shell} Command — Enter runs the top row of what is shown`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
    })

    async function mount(overrides: MountProps['overrides'] = {}): Promise<void> {
      const { unmount } = await adapter.mount('Command', { state: STATE, overrides })
      unmounts.push(unmount)
    }

    async function runsArchive(enter: () => Promise<void>): Promise<void> {
      const { ran, items } = recorded()
      await mount({ items })
      await says('4 commands')
      await enter()
      await says('1 command')
      await vi.waitFor(() => expect(highlighted()?.textContent).toContain('Archive ticket'), {
        timeout: 2000,
        interval: 25,
      })
      await userEvent.keyboard('{Enter}')
      await vi.waitFor(() => expect(ran).toEqual(['archive']), { timeout: 2000, interval: 25 })
    }

    it('runs the top row the query leaves, for a query typed key by key', async () => {
      await runsArchive(() => userEvent.type(field(), 'archi'))
    })

    it('runs the top row the query leaves, for text inserted in one step', async () => {
      await runsArchive(() => userEvent.fill(field(), 'archive'))
    })

    it('runs nothing and keeps the query when the query shows nothing', async () => {
      const { ran, items } = recorded()
      await mount({ items })
      await says('4 commands')
      await userEvent.fill(field(), 'nothing matches')
      await says('No results')
      expect(rows()).toHaveLength(0)
      expect(highlighted()).toBeUndefined()
      await userEvent.keyboard('{Enter}')
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(ran).toEqual([])
      expect(field().value).toBe('nothing matches')
      await says('No results')
    })
  })

  /*
   * `onQueryChange` reports the field's text: as the palette opens, where each opening starts
   * from an empty query, and on every change after, a cleared query included. Under
   * `filter={false}` the app filters the items by it, and the member shows them as given.
   */
  describe(`${shell} Command — the query it reports`, () => {
    beforeAll(installTestTheme)

    const unmounts: (() => void)[] = []
    afterEach(() => {
      for (const unmount of unmounts.splice(0)) unmount()
    })

    async function mount(overrides: MountProps['overrides'] = {}): Promise<void> {
      const { unmount } = await adapter.mount('Command', { state: STATE, overrides })
      unmounts.push(unmount)
    }

    it('reports the empty query it opens with, each typed query and the cleared one', async () => {
      const queries: string[] = []
      await mount({ onQueryChange: (query: string) => void queries.push(query) })
      await vi.waitFor(() => expect(queries).toEqual(['']), { timeout: 2000, interval: 25 })
      await userEvent.type(field(), 'arc')
      await vi.waitFor(() => expect(queries.at(-1)).toBe('arc'), { timeout: 2000, interval: 25 })
      expect(queries).toEqual(['', 'a', 'ar', 'arc'])
      await userEvent.keyboard('{Escape}')
      await vi.waitFor(() => expect(queries.at(-1)).toBe(''), { timeout: 2000, interval: 25 })
      expect(field().value).toBe('')
    })

    it('reports text inserted in one step', async () => {
      const queries: string[] = []
      await mount({ onQueryChange: (query: string) => void queries.push(query) })
      await userEvent.fill(field(), 'archive')
      await vi.waitFor(() => expect(queries.at(-1)).toBe('archive'), {
        timeout: 2000,
        interval: 25,
      })
    })

    it('shows the items as given under filter={false}, and reports the query', async () => {
      const queries: string[] = []
      await mount({ filter: false, onQueryChange: (query: string) => void queries.push(query) })
      await says('4 commands')
      await userEvent.type(field(), 'zz')
      await vi.waitFor(() => expect(queries.at(-1)).toBe('zz'), { timeout: 2000, interval: 25 })
      expect(rows()).toHaveLength(4)
      await says('4 commands')
    })
  })
}
