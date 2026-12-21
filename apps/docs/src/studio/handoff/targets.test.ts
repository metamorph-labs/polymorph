import { describe, expect, it } from 'vitest'

import { declared, fileName, filePath, isTarget, TARGETS, targetInfo } from './targets'

describe('the handoff’s targets', () => {
  it('lists the web frameworks, a page with no build and the two phones, each once', () => {
    expect(TARGETS.map((target) => target.id)).toEqual([
      'react',
      'vue',
      'svelte',
      'solid',
      'angular',
      'elements',
      'ios',
      'android',
    ])
    expect(new Set(TARGETS.map((target) => target.folder)).size).toBe(TARGETS.length)
    expect(targetInfo('ios').label).toBe('SwiftUI')
    expect(targetInfo('elements').label).toBe('HTML')
  })

  it('names each screen’s file as the emitted code declares it', () => {
    expect(fileName('react', 'SignIn')).toBe('SignIn.tsx')
    expect(fileName('solid', 'SignIn')).toBe('SignIn.tsx')
    expect(fileName('vue', 'SignIn')).toBe('SignIn.vue')
    expect(fileName('svelte', 'SignIn')).toBe('SignIn.svelte')
    expect(fileName('angular', 'SignIn')).toBe('sign-in.ts')
    expect(fileName('ios', 'SignIn')).toBe('SignInView.swift')
    expect(fileName('android', 'SignIn')).toBe('SignInScreen.kt')
    // A name that already ends in View or Screen is not doubled.
    expect(fileName('ios', 'InboxView')).toBe('InboxView.swift')
    expect(fileName('android', 'InboxScreen')).toBe('InboxScreen.kt')
    expect(filePath('angular', 'OTPSetup')).toBe('angular/otp-setup.ts')
    expect(declared('ios', 'Inbox')).toBe('InboxView')
    expect(declared('react', 'Inbox')).toBe('Inbox')
  })

  it('reads a stored choice only when it names a target', () => {
    expect(isTarget('svelte')).toBe(true)
    expect(isTarget('flutter')).toBe(false)
    expect(isTarget(null)).toBe(false)
  })
})
