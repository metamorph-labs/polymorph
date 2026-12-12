import { describe, expect, it } from 'vitest'

import { memberFault, surfaceOf } from './members'
import { selectVocabulary } from './select'
import { VOCABULARY as Button } from './vocabulary-members/Button.gen'
import { VOCABULARY as Stack } from './vocabulary-members/Stack.gen'

describe('a selective run-time vocabulary', () => {
  const vocabulary = selectVocabulary([Button, Stack])

  it('keeps complete metadata only for the selected members', () => {
    expect(surfaceOf(vocabulary, 'Button')?.props.map(({ name }) => name)).toContain('label')
    expect(surfaceOf(vocabulary, 'Stack')?.props.map(({ name }) => name)).toContain('gap')
    expect(surfaceOf(vocabulary, 'Badge')?.props).toEqual([])
    expect(vocabulary.dataTypes?.length).toBeLessThan(10)
  })

  it('still distinguishes a known refused member from an unknown name', () => {
    expect(memberFault(vocabulary, 'Badge', new Set(['Button', 'Stack']))).toContain(
      'is not one of the members this host draws',
    )
    expect(surfaceOf(vocabulary, 'Buton')).toBeNull()
  })
})
