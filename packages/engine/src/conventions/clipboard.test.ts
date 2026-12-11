import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { copyText } from './clipboard'

/**
 * The one way a member writes the clipboard (`clipboard.ts`). A page with no clipboard, a refused
 * write and a write that throws all resolve `false`, with one development warning and no error.
 * The copy law (`@polymorph/conformance/copy`) presses CopyButton and CodeBlock in every renderer
 * against the same clipboards.
 */

const original = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

function install(clipboard: unknown): void {
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
}

let warn: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
})

afterEach(() => {
  warn.mockRestore()
  if (original) Object.defineProperty(navigator, 'clipboard', original)
  else Reflect.deleteProperty(navigator, 'clipboard')
})

describe('copyText', () => {
  it('resolves true once the clipboard has the text, and warns of nothing', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    install({ writeText })
    await expect(copyText('npm i', 'CopyButton')).resolves.toBe(true)
    expect(writeText).toHaveBeenCalledExactlyOnceWith('npm i')
    expect(warn).not.toHaveBeenCalled()
  })

  it('resolves false on a page with no clipboard, which is not a secure context', async () => {
    install(undefined)
    await expect(copyText('npm i', 'CopyButton')).resolves.toBe(false)
    expect(warn).toHaveBeenCalledOnce()
    expect(String(warn.mock.calls[0]?.[0])).toContain('CopyButton')
  })

  it('resolves false when the browser refuses the write', async () => {
    install({
      writeText: () =>
        Promise.reject(new DOMException('Write permission denied.', 'NotAllowedError')),
    })
    await expect(copyText('npm i', 'CodeBlock')).resolves.toBe(false)
    expect(warn).toHaveBeenCalledOnce()
    expect(String(warn.mock.calls[0]?.[0])).toContain('CodeBlock')
    expect(String(warn.mock.calls[0]?.[0])).toContain('NotAllowedError')
  })

  it('resolves false when the write throws before it returns a promise', async () => {
    install({
      writeText: () => {
        throw new TypeError('Illegal invocation')
      },
    })
    await expect(copyText('npm i', 'CopyButton')).resolves.toBe(false)
    expect(warn).toHaveBeenCalledOnce()
  })
})
