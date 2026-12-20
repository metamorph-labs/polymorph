import { describe, expect, it } from 'vitest'

import { drawnData, expandScreen, expandTree } from './expand'

const REPLIES = [
  { id: 'r1', author: 'Dana', isInternal: false, tags: ['billing'], badge: { tone: 'info' } },
  { id: 'r2', author: 'Rowan', isInternal: true, tags: [], badge: null },
]

const LIST = {
  id: 'n_list0000',
  component: 'Stack',
  children: [
    {
      $each: 'replies',
      as: 'reply',
      key: 'id',
      element: {
        id: 'n_card0000',
        component: 'Card',
        props: { title: { $: 'reply.author' }, patch: { $: 'reply.badge' } },
        children: [
          { id: 'n_text0000', component: 'Text', children: [{ $: 'reply.author' }] },
          {
            $when: 'reply.isInternal',
            cases: { true: { id: 'n_note0000', component: 'Badge', children: ['Internal'] } },
          },
          {
            id: 'n_quote000',
            component: 'Button',
            props: { label: 'Quote', onClick: { $: 'onQuote', with: ['reply.id'] } },
          },
          {
            $each: 'reply.tags',
            as: 'tag',
            element: { component: 'Badge', children: [{ $: 'tag' }] },
          },
        ],
      },
    },
  ],
}

describe('a list drawn from its data', () => {
  const drawn = expandTree(LIST, { replies: REPLIES }) as {
    children: { id?: string; props: Record<string, unknown>; children: unknown[] }[]
  }

  it('draws one copy of the element for each item, in the list’s order', () => {
    expect(drawn.children).toHaveLength(2)
    expect(drawn.children.map((card) => card.props['title'])).toEqual(['Dana', 'Rowan'])
  })

  it('keeps the template’s ids on the first copy only, so an id names one drawn element', () => {
    expect(drawn.children[0]?.id).toBe('n_card0000')
    expect(drawn.children[1]?.id).toBeUndefined()
    expect(JSON.stringify(drawn.children[1])).not.toContain('n_')
  })

  it('writes an object of the item as a structured value, and leaves a null out', () => {
    expect(drawn.children[0]?.props['patch']).toEqual({ $object: { tone: 'info' } })
    expect(drawn.children[1]?.props).not.toHaveProperty('patch')
  })

  it('draws a choice inside an item from the item, and a list inside an item from it', () => {
    const [first, second] = drawn.children
    expect(first?.children).toHaveLength(3)
    expect(second?.children).toHaveLength(3)
    expect(JSON.stringify(first?.children)).toContain('billing')
    expect(JSON.stringify(first?.children)).not.toContain('Internal')
    expect(JSON.stringify(second?.children)).toContain('Internal')
  })

  it('leaves out an action’s `with` that names the item, and keeps the action', () => {
    const button = drawn.children[0]?.children.find(
      (child) => (child as { component?: string }).component === 'Button',
    ) as { props: Record<string, unknown> }
    expect(button.props['onClick']).toEqual({ $: 'onQuote' })
  })

  it('draws nothing for a list the data does not hold', () => {
    expect(expandTree(LIST, {})).toEqual({ id: 'n_list0000', component: 'Stack', children: [] })
  })

  it('draws a list in a prop that holds elements', () => {
    const tree = {
      component: 'Inline',
      props: {
        trailing: {
          $each: 'names',
          as: 'name',
          element: { component: 'Text', children: [{ $: 'name' }] },
        },
      },
    }
    expect(expandTree(tree, { names: ['a', 'b'] })).toEqual({
      component: 'Inline',
      props: {
        trailing: [
          { component: 'Text', children: ['a'] },
          { component: 'Text', children: ['b'] },
        ],
      },
    })
  })
})

describe('a choice drawn from its data', () => {
  const choice = {
    component: 'Stack',
    children: [
      {
        $when: 'isAssigned',
        cases: {
          true: { component: 'Text', children: ['Assigned'] },
          false: { component: 'Text', children: ['Unassigned'] },
        },
      },
      {
        $when: 'status',
        cases: { open: { component: 'Badge', children: ['Open'] } },
      },
    ],
  }
  const texts = (data: Record<string, unknown>) =>
    JSON.stringify(expandTree(choice, data)).match(/"[A-Z][a-z]+"/g)

  it('draws the case its value names', () => {
    expect(texts({ isAssigned: true, status: 'open' })).toEqual([
      '"Stack"',
      '"Text"',
      '"Assigned"',
      '"Badge"',
      '"Open"',
    ])
  })

  it('takes the false case for a boolean with no value, as a falsy value does in code', () => {
    expect(texts({})).toEqual(['"Stack"', '"Text"', '"Unassigned"'])
  })

  it('draws nothing for a value no case names', () => {
    expect(texts({ isAssigned: false, status: 'solved' })).toEqual([
      '"Stack"',
      '"Text"',
      '"Unassigned"',
    ])
  })

  it('keeps a binding to an input for the walk to read', () => {
    const bound = { component: 'Text', children: [{ $: 'subject' }] }
    expect(expandTree(bound, { subject: 'Hello' })).toEqual(bound)
  })
})

describe('the data a screen is drawn with', () => {
  const screen = {
    states: [
      { id: 'st_default', name: 'Default', data: { count: 1, name: 'one' } },
      { id: 'st_emptyst', name: 'Empty', data: { count: 0 } },
    ],
    root: { component: 'Stack', children: [] },
  }

  it('is the first state’s when none is named', () => {
    expect(drawnData(screen, undefined)).toEqual({ count: 1, name: 'one' })
  })

  it('is the named state’s, under what the host gives', () => {
    expect(drawnData(screen, 'st_emptyst', { name: 'host' })).toEqual({ count: 0, name: 'host' })
  })

  it('leaves every field but the root as it was', () => {
    const expanded = expandScreen(screen, {})
    expect(expanded['states']).toBe(screen.states)
    expect(expanded['root']).toEqual(screen.root)
  })
})
