import { describe, expect, it } from 'vitest'

import { REGISTRY } from '../../registry'
import { smallProject } from '../storage/project.fixture'
import { loadStarter } from '../starter/starter'
import { nativeReasons, refusalTitle, sentence } from './emit'

/** Why a screen has no SwiftUI or Compose code, as the Handoff panel and its files say it. */

describe('the native refusal', () => {
  it('says the root’s reason first, and each reason once', async () => {
    const project = await loadStarter()
    const inbox = Object.values(project.screens).find((screen) => screen.name === 'Inbox')
    if (inbox === undefined) throw new Error('the starter has no Inbox')
    const reasons = nativeReasons(project, inbox, 'ios', REGISTRY)
    expect(reasons[0]).toMatch(/^A native screen’s root is a page archetype/)
    expect(new Set(reasons).size).toBe(reasons.length)
    expect(reasons.some((reason) => reason.includes('`AppShell.NavGroup`'))).toBe(true)
    expect(refusalTitle('ios')).toBe('This screen can’t be written in SwiftUI yet')
  })

  it('lets a screen through that keeps the contract', async () => {
    const project = await loadStarter()
    const signIn = Object.values(project.screens).find((screen) => screen.name === 'SignIn')
    if (signIn === undefined) throw new Error('the starter has no SignIn')
    expect(nativeReasons(project, signIn, 'android', REGISTRY)).toEqual([])
    expect(
      nativeReasons(smallProject(), smallProject().screens['scr_welcome0']!, 'ios', REGISTRY),
    ).not.toEqual([])
  })

  it('capitalises a sentence, and leaves a name from code as it is written', () => {
    expect(sentence('the root is no page')).toBe('The root is no page.')
    expect(sentence('n_second000 is gone.')).toBe('n_second000 is gone.')
    expect(sentence('`Stack` is not one.')).toBe('`Stack` is not one.')
  })
})
