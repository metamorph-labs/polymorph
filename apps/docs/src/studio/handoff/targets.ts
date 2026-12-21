import { kebab } from '@polymorph/project'
import { nativeDeclarations } from '@polymorph/spec/validate'

/**
 * What a screen is handed off as: the code of one of the web frameworks, a page with no build
 * (the elements), SwiftUI for iOS or Compose for Android. Each has the words a developer knows it
 * by, the folder its files go in, the file a screen is written to and the language the code block
 * colours it as.
 *
 * File names follow the emitted code: a web screen's component is named as the screen
 * (`SignIn`), so its file is too (`SignIn.tsx`). An Angular component's file is the name in kebab
 * case (`sign-in.ts`), as Angular names a file after the class it holds. SwiftUI and Compose files
 * are named after the view and the composable the emitter declares (`SignInView.swift`,
 * `SignInScreen.kt`).
 */

export type HandoffTarget =
  | 'react'
  | 'vue'
  | 'svelte'
  | 'solid'
  | 'angular'
  | 'elements'
  | 'ios'
  | 'android'

/** Where a target's code runs. */
export type TargetGroup = 'web' | 'phones'

export interface TargetInfo {
  id: HandoffTarget
  /** The name a developer knows it by: "React", "SwiftUI". */
  label: string
  /** A second line for the choice: "iOS", "A page with no build". */
  description?: string
  group: TargetGroup
  /** The folder its files go in, in a handoff. */
  folder: string
  /** The language a code block colours its code as. */
  language: string
  /** The platform a person names it by in a sentence: "the web", "iOS". */
  platform: 'web' | 'iOS' | 'Android'
}

export const TARGETS: readonly TargetInfo[] = [
  { id: 'react', label: 'React', group: 'web', folder: 'react', language: 'tsx', platform: 'web' },
  {
    id: 'vue',
    label: 'Vue',
    group: 'web',
    folder: 'vue',
    language: 'markup',
    platform: 'web',
  },
  {
    id: 'svelte',
    label: 'Svelte',
    group: 'web',
    folder: 'svelte',
    language: 'markup',
    platform: 'web',
  },
  { id: 'solid', label: 'Solid', group: 'web', folder: 'solid', language: 'tsx', platform: 'web' },
  {
    id: 'angular',
    label: 'Angular',
    group: 'web',
    folder: 'angular',
    language: 'typescript',
    platform: 'web',
  },
  {
    id: 'elements',
    label: 'HTML',
    description: 'A page with no build',
    group: 'web',
    folder: 'html',
    language: 'markup',
    platform: 'web',
  },
  {
    id: 'ios',
    label: 'SwiftUI',
    description: 'iOS',
    group: 'phones',
    folder: 'ios',
    language: 'swift',
    platform: 'iOS',
  },
  {
    id: 'android',
    label: 'Compose',
    description: 'Android',
    group: 'phones',
    folder: 'android',
    language: 'kotlin',
    platform: 'Android',
  },
]

const BY_ID = new Map(TARGETS.map((target) => [target.id, target]))

/** A target's words and folder. */
export function targetInfo(target: HandoffTarget): TargetInfo {
  return BY_ID.get(target) as TargetInfo
}

/** Whether a value names a target, as a stored choice must before it is used. */
export const isTarget = (value: unknown): value is HandoffTarget =>
  typeof value === 'string' && BY_ID.has(value as HandoffTarget)

/** The file a screen is written to for a target, by its name alone (`SignIn.tsx`). */
export function fileName(target: HandoffTarget, name: string): string {
  switch (target) {
    case 'react':
    case 'solid':
      return `${name}.tsx`
    case 'vue':
      return `${name}.vue`
    case 'svelte':
      return `${name}.svelte`
    case 'angular':
      return `${kebab(name)}.ts`
    case 'elements':
      return `${kebab(name)}.html`
    case 'ios':
      return `${nativeDeclarations('ios', name)[2] as string}.swift`
    case 'android':
      return `${nativeDeclarations('android', name)[2] as string}.kt`
  }
}

/** The path a screen's file has in a handoff: its target's folder and its file (`react/SignIn.tsx`). */
export const filePath = (target: HandoffTarget, name: string): string =>
  `${targetInfo(target).folder}/${fileName(target, name)}`

/** The component, view or composable a screen's file declares, as code calls it. */
export function declared(target: HandoffTarget, name: string): string {
  if (target === 'ios') return nativeDeclarations('ios', name)[2] as string
  if (target === 'android') return nativeDeclarations('android', name)[2] as string
  return name
}
