import { userEvent } from 'vitest/browser'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MountAdapter, Mounted } from './run'

/**
 * The law for a copy control where the clipboard is missing or refuses
 * (`design/components/copy-button.md`, Behavior; `code-block.md`, Copy): a press throws nothing,
 * leaves no rejection unhandled, shows no confirmation, and warns in development that the
 * member could not write the clipboard.
 *
 * `navigator.clipboard` exists only in a secure context, so on a page served over plain
 * `http://` from another machine it is `undefined`; a browser may also refuse a write, or the
 * call may throw. A contract statement cannot set the page's clipboard, so the law mounts each
 * copy control's fixture entry through the shell's own adapter, replaces the clipboard for the
 * press, and reads what the press left. With a clipboard that writes, the same press shows the
 * confirmation in the same wait, so the law's reading cannot pass by reading too early.
 * `conformanceLaw` calls it for every generated shell, and the React shell's law calls it beside
 * its contract statements.
 *
 * A throw reaches the page as an `error` event in React, Vue, Svelte, Solid and the elements,
 * and as a logged error in Angular, whose error handler catches a listener's throw; the law
 * reads both.
 */

/** The copy controls, each with the fixture entry that draws its control. */
const COPY_CONTROLS: readonly (readonly [member: string, state: string])[] = [
  ['CopyButton', 'rest'],
  ['CodeBlock', 'copyable — the corner control, named "Copy"'],
]

/** The clipboards a page can have. */
const CLIPBOARDS = {
  missing: undefined,
  refusing: {
    writeText: () =>
      Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError')),
  },
  throwing: {
    writeText: () => {
      throw new DOMException('Document is not focused.', 'NotAllowedError')
    },
  },
  writing: { writeText: () => Promise.resolve() },
} as const

type Clipboard = keyof typeof CLIPBOARDS

/** How long a press has to show its confirmation: several frames after the write settles. */
const SETTLE_MS = 150

/** What a press left: errors thrown, rejections unhandled, and errors logged. */
interface Left {
  faults: string[]
  warnings: string[]
}

/** Replaces the page's clipboard until the returned function puts the page's own back. */
function installClipboard(clipboard: Clipboard): () => void {
  const own = Object.getOwnPropertyDescriptor(navigator, 'clipboard')
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: CLIPBOARDS[clipboard],
  })
  return () => {
    if (own === undefined) Reflect.deleteProperty(navigator, 'clipboard')
    else Object.defineProperty(navigator, 'clipboard', own)
  }
}

/** Presses `control` and records, until the press has settled, what it threw, rejected or logged. */
export async function pressQuietly(control: Element): Promise<Left> {
  const faults: string[] = []
  const warnings: string[] = []
  const thrown = (event: ErrorEvent) => {
    event.preventDefault()
    faults.push(`threw: ${String(event.error ?? event.message)}`)
  }
  const rejected = (event: PromiseRejectionEvent) => {
    event.preventDefault()
    faults.push(`left a rejection unhandled: ${String(event.reason)}`)
  }
  window.addEventListener('error', thrown)
  window.addEventListener('unhandledrejection', rejected)
  const logged = vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    faults.push(`logged an error: ${args.map(String).join(' ')}`)
  })
  const warned = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
    warnings.push(args.map(String).join(' '))
  })
  try {
    await userEvent.click(control)
    await new Promise((settle) => setTimeout(settle, SETTLE_MS))
  } finally {
    window.removeEventListener('error', thrown)
    window.removeEventListener('unhandledrejection', rejected)
    logged.mockRestore()
    warned.mockRestore()
  }
  return { faults, warnings }
}

/** The confirmations a mounted copy control shows: a `copied` state, or words in a live region. */
export function confirmations(root: Element): string[] {
  const shown: string[] = []
  for (const element of root.querySelectorAll('[data-state="copied"]')) {
    shown.push(`<${element.localName}> is data-state="copied"`)
  }
  for (const region of root.querySelectorAll('[role="status"], [aria-live]')) {
    const words = region.textContent?.trim() ?? ''
    if (words !== '') shown.push(`a live region says "${words}"`)
  }
  return shown
}

export function copyLaw(shell: string, adapter: MountAdapter): void {
  describe(`a copy control where the clipboard is missing or refuses, in the ${shell} shell`, () => {
    let mounted: Mounted | null = null
    let restore: (() => void) | null = null

    afterEach(() => {
      mounted?.unmount()
      mounted = null
      restore?.()
      restore = null
    })

    async function press(member: string, state: string, clipboard: Clipboard) {
      mounted = await adapter.mount(member, { state })
      const control = mounted.root.querySelector('button')
      if (control === null) throw new Error(`${member}'s entry "${state}" drew no copy control`)
      restore = installClipboard(clipboard)
      const left = await pressQuietly(control)
      return { ...left, shown: confirmations(mounted.root) }
    }

    for (const [member, state] of COPY_CONTROLS) {
      for (const clipboard of ['missing', 'refusing', 'throwing'] as const) {
        it(`${member}: a press with a ${clipboard} clipboard throws nothing and confirms nothing`, async () => {
          const { faults, warnings, shown } = await press(member, state, clipboard)
          expect(faults).toEqual([])
          expect(shown).toEqual([])
          expect(
            warnings.filter((words) => words.includes(member) && words.includes('clipboard')),
            'one development warning names the member and the clipboard',
          ).toHaveLength(1)
        })
      }

      it(`${member}: the same press with a clipboard that writes confirms in the same wait`, async () => {
        const { faults, shown } = await press(member, state, 'writing')
        expect(faults).toEqual([])
        expect(shown.length).toBeGreaterThan(0)
      })
    }
  })
}
