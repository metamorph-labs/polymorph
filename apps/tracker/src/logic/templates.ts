import type { RichTextDocument } from '@polymorph/engine/rich-text'

import { doc, heading, list, para } from '../data/rich'
import { emptyDraft, type IssueDraft } from '../state/reduce'
import { WORDS } from '../words'

export type Template = 'blank' | 'bug' | 'feature'

/** The outline a bug report starts from. */
export function bugOutline(): RichTextDocument {
  const words = WORDS.create.bugTemplate
  return doc(
    heading(words.what),
    para(words.whatBody),
    heading(words.expected),
    para(words.expectedBody),
    heading(words.steps),
    list(true, words.step1, words.step2),
  )
}

/** The outline a feature request starts from. */
export function featureOutline(): RichTextDocument {
  const words = WORDS.create.featureTemplate
  return doc(
    heading(words.why),
    para(words.whyBody),
    heading(words.scope),
    list(false, words.scope1),
    heading(words.done),
    list(false, words.done1),
  )
}

/** A new issue's first values for a template: a bug starts high, labelled and outlined. */
export function draftFor(template: Template, projectId: string | null): IssueDraft {
  const draft = emptyDraft(projectId)
  if (template === 'bug') {
    return { ...draft, labels: ['bug'], priority: 'high', description: bugOutline() }
  }
  if (template === 'feature') {
    return { ...draft, labels: ['feature'], status: 'backlog', description: featureOutline() }
  }
  return draft
}

export interface DraftError {
  field: 'title' | 'project' | 'due'
  message: string
}

/** What stops a draft from becoming an issue. An empty list means it can be created. */
export function draftErrors(draft: IssueDraft, today: string): DraftError[] {
  const errors: DraftError[] = []
  const title = draft.title.trim()
  if (title === '') errors.push({ field: 'title', message: WORDS.create.errors.title })
  else if (title.length > 140) {
    errors.push({ field: 'title', message: WORDS.create.errors.titleLong })
  }
  if (draft.projectId === null) {
    errors.push({ field: 'project', message: WORDS.create.errors.project })
  }
  if (draft.due !== null && draft.due < today) {
    errors.push({ field: 'due', message: WORDS.create.errors.due })
  }
  return errors
}
