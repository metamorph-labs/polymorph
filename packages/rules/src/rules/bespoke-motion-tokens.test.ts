import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { allRules } from '../index'

import motion from '../../../../design/motion/motion.json' with { type: 'json' }
import { RULE_CLIMB } from '../ladder'
import { emittedTokens, tokenValues } from '../stylelint/emitted'
import { verifyCode, type VerifyOptions } from '../verify'
import { MESSAGE_LIMIT } from './advice'
import {
  bespokeMotionTokens,
  DURATION_TOKENS,
  easingRole,
  motionFindings,
  nearestDurationSentence,
} from './bespoke-motion-tokens'
import { APP_FILE, jsxRuleTester } from './rule-tester'

/**
 * Motion written inside a zone reads the motion tokens (`docs/rules.md`).
 *
 * The rule reads the `style` a zone or a hosting `<ThirdParty>` boundary
 * lifts, and reports a literal duration and a literal or keyword easing in a
 * transition or an animation. Each report names the token: the duration class
 * nearest by value, or the easing's role. The cases below run it alone under
 * the TSX parser, then through `verify` in each framework's syntax.
 */

const zone = (style: string) =>
  `export const A = () => <Bespoke reason="launch sweep"><div style={${style}} /></Bespoke>`

const DURATION_REASON = 'The token follows the motion temperament and is 0 at `none`.'
const EASING_REASON = "The token is the theme's curve for that role."

jsxRuleTester().run('bespoke-motion-tokens', bespokeMotionTokens, {
  valid: [
    // The tokens themselves, and a delay, which is not checked.
    {
      filename: APP_FILE,
      code: zone(
        `{ transition: 'opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-enter) 40ms' }`,
      ),
    },
    // Longhands that read the tokens, a zero time, and the keywords that set no motion.
    {
      filename: APP_FILE,
      code: zone(
        `{ transitionDuration: 'var(--pm-motion-duration-control)', transitionTimingFunction: 'var(--pm-motion-easing-standard)', animationDuration: '0s', transition: 'none', animation: 'inherit' }`,
      ),
    },
    // A fallback is not read: the token decides whenever the theme is installed.
    {
      filename: APP_FILE,
      code: zone(`{ transition: 'opacity var(--pm-motion-duration-surface, 200ms)' }`),
    },
    // A custom property that is no motion token could be the duration or the delay.
    { filename: APP_FILE, code: zone(`{ transition: 'opacity var(--fade) 200ms' }`) },
    // A delay is a sequencing decision, and a value computed is not read.
    { filename: APP_FILE, code: zone(`{ transitionDelay: '120ms', animationDelay: '1s' }`) },
    { filename: APP_FILE, code: zone(`{ transition: fade }`) },
    { filename: APP_FILE, code: zone(`styles`) },
    // A property that is not motion is not read.
    { filename: APP_FILE, code: zone(`{ padding: '12px', transform: 'scale(1.02)' }`) },
    // Outside a zone `no-raw-styles` reports the `style`, so this rule says nothing.
    {
      filename: APP_FILE,
      code: `export const A = () => <div style={{ transition: 'opacity 200ms ease' }} />`,
    },
    // A boundary that hosts nothing lifts nothing, and `no-raw-styles` reports the `style` in it.
    {
      filename: APP_FILE,
      code: `export const A = () => <ThirdParty library="made-up" reason="map"><div style={{ transition: 'opacity 200ms ease' }} /></ThirdParty>`,
    },
  ],

  invalid: [
    // The report names the nearest duration class and the easing's role.
    {
      filename: APP_FILE,
      code: zone(`{ transition: 'opacity 300ms ease-in-out' }`),
      errors: [
        {
          message:
            'Unexpected duration `300ms` in `transition`. Nearest is ' +
            '`var(--pm-motion-duration-overlay)` (260ms). ' +
            DURATION_REASON,
        },
        {
          message:
            'Unexpected easing `ease-in-out` in `transition`. Its role is standard: ' +
            '`var(--pm-motion-easing-standard)`. ' +
            EASING_REASON,
        },
      ],
    },
    // A value a class has exactly is named as that class.
    {
      filename: APP_FILE,
      code: zone(`{ animationDuration: '0.22s' }`),
      errors: [
        {
          message:
            'Unexpected duration `0.22s` in `animationDuration`. It is ' +
            '`var(--pm-motion-duration-surface)` (220ms). ' +
            DURATION_REASON,
        },
      ],
    },
    // Two classes equally near are both named, and the reason is left out to keep the
    // message under the limit.
    {
      filename: APP_FILE,
      code: zone(`{ transitionDuration: '240ms' }`),
      errors: [
        {
          message:
            'Unexpected duration `240ms` in `transitionDuration`. It is between ' +
            '`var(--pm-motion-duration-surface)` (220ms) and ' +
            '`var(--pm-motion-duration-overlay)` (260ms).',
        },
      ],
    },
    // A curve that decelerates enters, and one that accelerates exits.
    {
      filename: APP_FILE,
      code: zone(
        `{ transitionTimingFunction: 'ease-out, cubic-bezier(0.7, 0, 0.84, 0), steps(4)' }`,
      ),
      errors: [
        {
          message:
            /^Unexpected easing `ease-out` .* Its role is enter: `var\(--pm-motion-easing-enter\)`/,
        },
        {
          message:
            /^Unexpected easing `cubic-bezier\(0.7, 0, 0.84, 0\)` .* Its role is exit: `var\(--pm-motion-easing-exit\)`/,
        },
        { message: /^Unexpected easing `steps\(4\)` .* Its role is standard/ },
      ],
    },
    // Each item of a list is read, the first time in a shorthand item is its duration, and a
    // vendor prefix reads as the property it prefixes.
    {
      filename: APP_FILE,
      code: zone(
        `{ WebkitTransition: 'opacity 90ms 40ms, transform var(--pm-motion-duration-surface) 2s' }`,
      ),
      errors: [
        {
          message:
            'Unexpected duration `90ms` in `WebkitTransition`. Nearest is ' +
            '`var(--pm-motion-duration-control-exit)` (91ms). ' +
            DURATION_REASON,
        },
      ],
    },
    // An animation, with a literal time inside a math function.
    {
      filename: APP_FILE,
      code: zone(`{ animation: 'spin calc(2 * 450ms) linear infinite' }`),
      errors: [
        { message: /^Unexpected duration `450ms` in `animation`\./ },
        { message: /^Unexpected easing `linear` in `animation`\. Its role is standard/ },
      ],
    },
    // CSS text, a `css` prop, and both ends of a conditional, each value once.
    {
      filename: APP_FILE,
      code: `export const A = ({ on }) => <Bespoke reason="sweep"><div style="transition: opacity 1s" css={{ transition: on ? 'opacity 1s' : 'opacity 1s ease-in' }} /></Bespoke>`,
      errors: [
        {
          message:
            /^Unexpected duration `1s` in `transition`\. Nearest is `var\(--pm-motion-duration-overlay\)` \(260ms\)/,
        },
        { message: /^Unexpected duration `1s` in `transition`\./ },
        { message: /^Unexpected easing `ease-in` in `transition`\. Its role is exit/ },
      ],
    },
    // A boundary that hosts its library lifts `style` as a zone does, and the motion in it
    // still reads the tokens.
    {
      filename: APP_FILE,
      code: `import { latLng } from 'leaflet'\nimport { ThirdParty } from '@polymorph/react-ui'\nexport const A = () => <ThirdParty library="leaflet" reason="map"><div style={{ transition: 'opacity 300ms' }} /></ThirdParty>\nvoid latLng`,
      errors: [{ message: /^Unexpected duration `300ms` in `transition`\./ }],
    },
  ],
})

describe('what the rule reads in a value', () => {
  it('reads the first time of a shorthand item as its duration, and every easing', () => {
    expect(motionFindings('transition', 'opacity 200ms ease-out 50ms')).toEqual([
      { kind: 'duration', text: '200ms', ms: 200 },
      { kind: 'easing', text: 'ease-out', role: 'enter' },
    ])
    // A token in the first place makes the literal the delay.
    expect(motionFindings('transition', 'opacity var(--pm-motion-duration-surface) 50ms')).toEqual(
      [],
    )
    expect(motionFindings('-moz-animation-duration', '.3s, 0ms')).toEqual([
      { kind: 'duration', text: '.3s', ms: 300 },
    ])
  })

  it('passes what sets no motion of its own and what is not a motion property', () => {
    for (const value of ['none', 'inherit', 'initial', 'unset', 'revert', 'revert-layer', '0s']) {
      expect(motionFindings('transition', value), value).toEqual([])
    }
    expect(motionFindings('animation-duration', 'auto')).toEqual([])
    expect(motionFindings('transition-delay', '200ms')).toEqual([])
    expect(motionFindings('opacity', '200ms')).toEqual([])
  })

  it('names the role of each of the theme’s own curves as that role', () => {
    for (const [role, curve] of Object.entries(motion.easings)) {
      expect(easingRole(curve), role).toBe(role)
    }
    expect(easingRole([0, 0, 1, 1])).toBe('standard')
    expect(easingRole(null)).toBe('standard')
  })
})

describe('the duration classes the reports name', () => {
  const ROOT = process.cwd()

  it('are tokens the theme emits', () => {
    const emitted = new Set(emittedTokens(ROOT))
    for (const { name } of DURATION_TOKENS) expect(emitted.has(name), name).toBe(true)
    expect(DURATION_TOKENS).toHaveLength(6)
  })

  it('have the values the reference pairing emits, which moves at the standard temperament', () => {
    expect(tokenValues(ROOT).duration).toEqual(
      Object.fromEntries(DURATION_TOKENS.map(({ name, ms }) => [name, `${ms}ms`])),
    )
  })

  it('name the nearest class, as the token rules name the nearest token', () => {
    expect(nearestDurationSentence(140)).toBe('It is `var(--pm-motion-duration-control)` (140ms).')
    expect(nearestDurationSentence(5000)).toBe(
      'Nearest is `var(--pm-motion-duration-overlay)` (260ms).',
    )
  })
})

/** Every framework the verifier reads but `elements`, whose pages the rules do not read. */
type Framework = Exclude<NonNullable<VerifyOptions['framework']>, 'elements'>

const FILES: Record<Framework, string> = {
  react: 'apps/relay/src/Launch.tsx',
  solid: 'apps/relay/src/Launch.tsx',
  vue: 'apps/relay/src/Launch.vue',
  svelte: 'apps/relay/src/Launch.svelte',
  angular: 'apps/relay/src/launch.component.ts',
}

/** A zone holding `inside`, in each syntax. */
const ZONED: Record<Framework, (inside: string) => string> = {
  react: (inside) =>
    `import { Bespoke } from '@polymorph/react-ui'\nexport const A = () => <Bespoke reason="sweep">${inside}</Bespoke>\n`,
  solid: (inside) =>
    `import { Bespoke } from '@polymorph/solid-ui'\nexport const A = () => <Bespoke reason="sweep">${inside}</Bespoke>\n`,
  vue: (inside) =>
    `<script setup lang="ts">\nimport { Bespoke } from '@polymorph/vue-ui'\n</script>\n\n<template>\n  <Bespoke reason="sweep">${inside}</Bespoke>\n</template>\n`,
  svelte: (inside) =>
    `<script lang="ts">\n  import { Bespoke } from '@polymorph/svelte-ui'\n</script>\n\n<Bespoke reason="sweep">${inside}</Bespoke>\n`,
  angular: (inside) =>
    `import { Component } from '@angular/core'\nimport { Bespoke } from '@polymorph/angular-ui'\n\n@Component({\n  selector: 'app-launch',\n  imports: [Bespoke],\n  template: \`<pm-bespoke reason="sweep">${inside}</pm-bespoke>\`,\n})\nexport class Launch {}\n`,
}

/** The same literal transition, written the way each syntax writes a `style`. */
const LITERAL: Record<Framework, string[]> = {
  react: [`<div style={{ transition: 'opacity 300ms ease-in' }} />`],
  solid: [
    `<div style="transition: opacity 300ms ease-in" />`,
    `<div style={{ 'transition-duration': '300ms', 'transition-timing-function': 'ease-in' }} />`,
  ],
  vue: [
    `<div style="transition: opacity 300ms ease-in" />`,
    `<div :style="{ transitionDuration: '300ms', transitionTimingFunction: 'ease-in' }" />`,
  ],
  svelte: [
    `<div style="transition: opacity 300ms ease-in"></div>`,
    `<div style:transition-duration="300ms" style:transition-timing-function="ease-in"></div>`,
  ],
  angular: [
    `<div style="transition: opacity 300ms ease-in"></div>`,
    `<div [ngStyle]="{ 'transition-duration': '300ms' }" [style.transition-timing-function]="'ease-in'"></div>`,
    `<div [style.transition-duration.ms]="300" [style]="'transition-timing-function: ease-in'"></div>`,
  ],
}

function reports(code: string, framework: Framework) {
  const result = verifyCode(code, {
    filename: FILES[framework],
    ...(framework === 'solid' || framework === 'angular' ? { framework } : {}),
  })
  expect(result.fatal, String(result.fatal)).toBeNull()
  return result.diagnostics.filter(
    (diagnostic) => diagnostic.rule === 'polymorph/bespoke-motion-tokens',
  )
}

describe('in each framework, through verify', () => {
  for (const framework of Object.keys(ZONED) as Framework[]) {
    for (const written of LITERAL[framework]) {
      it(`${framework}: ${written}`, () => {
        const found = reports(ZONED[framework](written), framework)
        expect(found.map(({ message }) => message.split('.')[0])).toEqual([
          expect.stringMatching(
            /^Unexpected duration `300ms` in `transition(-duration|Duration)?`$/,
          ),
          expect.stringMatching(
            /^Unexpected easing `ease-in` in `transition(-timing-function|TimingFunction)?`$/,
          ),
        ])
        for (const report of found) {
          // A warning, which leaves the source lawful, on no rung.
          expect(report.severity).toBe('warning')
          expect(report.fix).toBeNull()
          expect(report.message.length).toBeLessThan(MESSAGE_LIMIT)
          expect(report.alternatives.length, report.message).toBeGreaterThan(0)
          for (const alternative of report.alternatives) {
            expect(alternative.token).toMatch(/^--pm-motion-(duration|easing)-/)
            expect(alternative.rung).toBeNull()
          }
        }
      })
    }

    it(`${framework}: says nothing about the tokens`, () => {
      const tokens: Record<Framework, string> = {
        react: `<div style={{ transition: 'opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-exit)' }} />`,
        solid: `<div style="transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-exit)" />`,
        vue: `<div style="transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-exit)" />`,
        svelte: `<div style="transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-exit)"></div>`,
        angular: `<div style="transition: opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-exit)"></div>`,
      }
      expect(reports(ZONED[framework](tokens[framework]), framework)).toEqual([])
    })
  }

  it('is answered by no rung', () => {
    expect(RULE_CLIMB['polymorph/bespoke-motion-tokens']).toEqual([])
  })
})

/** Each framework's `app-zone-motion` fixture (`packages/rules/fixtures/README.md`). */
const ZONE_MOTION: Record<Framework, string> = {
  react: 'app-zone-motion.tsx',
  solid: 'solid/app-zone-motion.tsx',
  vue: 'vue/app-zone-motion.vue',
  svelte: 'svelte/app-zone-motion.svelte',
  angular: 'angular/app-zone-motion.component.ts',
}

describe('the zone-motion fixtures', () => {
  for (const framework of Object.keys(ZONE_MOTION) as Framework[]) {
    it(`${framework}: reports the violating zone only, and leaves the style outside to no-raw-styles`, () => {
      const code = readFileSync(
        resolve(process.cwd(), 'packages/rules/fixtures', ZONE_MOTION[framework]),
        'utf8',
      )
      const result = verifyCode(code, {
        filename: FILES[framework],
        rules: allRules,
        ...(framework === 'solid' || framework === 'angular' ? { framework } : {}),
      })
      expect(result.fatal, String(result.fatal)).toBeNull()
      const motionTexts = result.diagnostics
        .filter((diagnostic) => diagnostic.rule === 'polymorph/bespoke-motion-tokens')
        .map((diagnostic) => /`([^`]+)`/.exec(diagnostic.message)?.[1])
      // The first zone's duration, easing and animation duration; nothing from the second
      // zone (its delay included) or from the `style` outside both.
      expect(motionTexts).toEqual(['300ms', 'ease-in-out', '1.2s'])
      const styles = result.diagnostics.filter(
        (diagnostic) => diagnostic.rule === 'polymorph/no-raw-styles',
      )
      expect(styles).toHaveLength(1)
      expect(styles[0]?.message).toMatch(/^Unexpected `style` on <div>/)
    })
  }
})
