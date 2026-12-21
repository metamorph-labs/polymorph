import { applyAll, idsIn, type Project } from '@polymorph/project'
import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { loadStarter } from '../starter/starter'
import { screenFrom, TEMPLATES } from './templates'

/**
 * The templates a new screen starts from: one for each page archetype and an empty one, each a
 * screen the check accepts as it is, with new ids each time it is used.
 */

const project: Project = await loadStarter()

describe('the templates for a new screen', () => {
  it('offer every page archetype, and an empty screen', () => {
    const archetypes = REGISTRY.components
      .filter((component) => component.tier === 'archetypes')
      .map((component) => component.name)
      .sort()
    const members = TEMPLATES.flatMap((template) =>
      template.member === null ? [] : [template.member],
    ).sort()
    expect(members).toEqual(archetypes)
    expect(TEMPLATES.filter((template) => template.member === null)).toHaveLength(1)
    expect(new Set(TEMPLATES.map((template) => template.title)).size).toBe(TEMPLATES.length)
  })

  it.each(TEMPLATES.map((template) => [template.title, template] as const))(
    '%s is a screen the check accepts',
    (_title, template) => {
      const screen = screenFrom(template, 'Fresh')
      const added = applyAll(project, [{ type: 'screen.add', screen }], { registry: REGISTRY })
      if (!added.ok) throw new Error(added.faults.map((fault) => fault.message).join('\n'))
      expect(screen.root.component).toBe(template.member ?? 'Stack')
    },
  )

  it('gives each new screen ids of its own', () => {
    const template = TEMPLATES.find((each) => each.id === 'list-page')!
    const first = screenFrom(template, 'One')
    const second = screenFrom(template, 'Two')
    expect(first.id).not.toBe(second.id)
    const own = idsIn(template.root)
    const ids = idsIn(first.root)
    expect(ids).toHaveLength(own.length)
    expect(ids.some((id) => own.includes(id) || idsIn(second.root).includes(id))).toBe(false)
  })
})
