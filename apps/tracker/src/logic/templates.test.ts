import { describe, expect, it } from 'vitest'

import { emptyDraft } from '../state/reduce'
import { draftErrors, draftFor } from './templates'

const TODAY = '2026-12-03'

describe('templates', () => {
  it('starts a bug high, labelled and outlined', () => {
    const draft = draftFor('bug', 'mobile')
    expect(draft.priority).toBe('high')
    expect(draft.labels).toEqual(['bug'])
    expect(draft.description?.blocks.length).toBeGreaterThan(0)
    expect(draft.projectId).toBe('mobile')
  })

  it('starts a feature in the backlog', () => {
    expect(draftFor('feature', null).status).toBe('backlog')
    expect(draftFor('blank', null).description).toBeNull()
  })

  it('asks for a title and a project, and refuses a due day that has passed', () => {
    expect(draftErrors(emptyDraft(null), TODAY).map((error) => error.field)).toEqual([
      'title',
      'project',
    ])
    const late = { ...emptyDraft('web'), title: 'A title', due: '2026-12-01' }
    expect(draftErrors(late, TODAY).map((error) => error.field)).toEqual(['due'])
    expect(draftErrors({ ...late, due: TODAY }, TODAY)).toEqual([])
    expect(
      draftErrors({ ...emptyDraft('web'), title: 'x'.repeat(141) }, TODAY).map(
        (error) => error.field,
      ),
    ).toEqual(['title'])
  })
})
