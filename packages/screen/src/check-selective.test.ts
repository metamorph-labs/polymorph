import { describe, expect, it } from 'vitest'

import { checkScreen } from './check'
import { selectVocabulary } from './select'
import { VOCABULARY as Button } from './vocabulary-members/Button.gen'
import { VOCABULARY as Stack } from './vocabulary-members/Stack.gen'

/**
 * The check against a selective vocabulary, which holds the props of the
 * members a host selected and only the names of the rest. A member the host
 * did not select is refused, as a member the host does not draw. The
 * validator knows none of its props, so what it says about them is left out.
 */

const screen = (root: object) => ({
  spec: 'polymorph-screen/1',
  name: 'Selected',
  purpose: 'A screen checked against the members a host selected.',
  inputs: [],
  root,
})

describe('checking against a selective vocabulary', () => {
  const vocabulary = selectVocabulary([Button, Stack])
  const members = ['Button', 'Stack']

  it('accepts a document of the selected members', () => {
    const document = screen({
      component: 'Stack',
      children: [{ component: 'Button', props: { label: 'Save' } }],
    })
    expect(checkScreen(document, { vocabulary, members })).toEqual({ ok: true, faults: [] })
  })

  it('refuses a member the host did not select, and says nothing of its props or children', () => {
    const document = screen({
      component: 'Stack',
      children: [
        { component: 'Button', props: { label: 'Save' } },
        {
          component: 'Badge',
          props: { tone: 'success' },
          children: [{ component: 'Badge', props: { tone: 'info' }, children: ['New'] }],
        },
      ],
    })
    const { ok, faults } = checkScreen(document, { vocabulary, members })
    expect(ok).toBe(false)
    // Each refused member is told once, the one inside another included.
    expect(faults.map((fault) => fault.path)).toEqual([
      '$.root.children[1]',
      '$.root.children[1].children[0]',
    ])
    for (const fault of faults) {
      expect(fault.message).toContain('is not one of the members this host draws')
    }
  })

  it('still reports a selected member’s unknown prop, beside a refused member', () => {
    const document = screen({
      component: 'Stack',
      children: [
        { component: 'Button', props: { label: 'Save', colour: 'red' } },
        { component: 'Badge', props: { tone: 'success' } },
      ],
    })
    const messages = checkScreen(document, { vocabulary, members }).faults.map(
      (fault) => `${fault.path}: ${fault.message}`,
    )
    expect(messages.some((message) => /children\[0\].*has no prop/.test(message))).toBe(true)
    expect(messages.some((message) => /children\[1\].*has no prop/.test(message))).toBe(false)
  })
})
