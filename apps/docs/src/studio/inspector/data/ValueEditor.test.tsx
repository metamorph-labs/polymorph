import { accessibilityFaults } from '@polymorph/engine/testing'
import type { Json } from '@polymorph/project'
import { readDataType } from '@polymorph/spec/validate'
import { DATA_ATTRS, setMode } from '@polymorph/theme'
import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'

import { REGISTRY } from '../../../registry'
import { installThemes } from '../../../themes'
import { STUDIO_PAIRING } from '../../StudioPage'
import { ValueEditor } from './ValueEditor'

/**
 * Each editor of sample data by itself, in a real browser: the field each kind of type takes and
 * the value each reports. A number in a number field, true or false on a switch, one of a closed
 * set of words in a select, words in a list, an object's fields and the ones it may add, and text
 * in JSON for a type Studio cannot read.
 */

const SKIP = ['region', 'page-has-heading-one']

let root: Root | null = null
let host: HTMLElement | null = null

beforeAll(async () => {
  await page.viewport(1000, 900)
  installThemes()
  setMode('light')
})

afterEach(() => {
  root?.unmount()
  host?.remove()
  root = null
  host = null
})

/** Draws an editor for `type`, holding its value as a page would; returns what it reported. */
function edit(type: string, initial: Json | undefined, label = 'value'): { values: unknown[] } {
  const values: unknown[] = []
  function Held() {
    const [value, setValue] = useState<Json | undefined>(initial)
    return (
      <ValueEditor
        label={label}
        shape={readDataType(type, REGISTRY.dataTypes)}
        value={value}
        optional
        onChange={(next) => {
          values.push(next)
          setValue(next)
        }}
      />
    )
  }
  host = document.createElement('main')
  host.setAttribute(DATA_ATTRS.system, STUDIO_PAIRING.system)
  host.setAttribute(DATA_ATTRS.palette, STUDIO_PAIRING.palette)
  document.body.append(host)
  const drawn = createRoot(host)
  root = drawn
  flushSync(() => drawn.render(<Held />))
  return { values }
}

describe('a value’s editor', () => {
  it('takes a number in a number field', async () => {
    const { values } = edit('number', 3, 'count')
    const field = page.getByRole('textbox', { name: 'count' })
    await userEvent.fill(field, '12')
    await userEvent.keyboard('{Tab}')
    await vi.waitFor(() => expect(values.at(-1)).toBe(12))
  })

  it('takes true or false on a switch', async () => {
    const { values } = edit('boolean', false, 'isEmpty')
    await userEvent.click(page.getByRole('switch', { name: 'isEmpty' }))
    expect(values).toEqual([true])
  })

  it('takes one of a closed set of words in a select, and clears one that may be left out', async () => {
    const { values } = edit('"asc" | "desc"', 'asc', 'direction')
    await userEvent.click(page.getByRole('combobox', { name: 'direction' }))
    await userEvent.click(page.getByRole('option', { name: 'desc' }))
    expect(values.at(-1)).toBe('desc')
    await userEvent.click(page.getByRole('combobox', { name: 'direction' }))
    await userEvent.click(page.getByRole('option', { name: 'Not set' }))
    expect(values.at(-1)).toBeUndefined()
  })

  it('takes words in a list, each added, changed, moved and removed', async () => {
    const { values } = edit('string[]', ['Urgent'], 'tags')
    await userEvent.click(page.getByRole('button', { name: 'Add an item to tags' }))
    expect(values.at(-1)).toEqual(['Urgent', 'Second'])
    await userEvent.fill(page.getByRole('textbox', { name: 'tags, item 2' }), 'Billing')
    expect(values.at(-1)).toEqual(['Urgent', 'Billing'])
    await userEvent.click(page.getByRole('button', { name: 'Actions for item 2 of tags' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Move up' }))
    expect(values.at(-1)).toEqual(['Billing', 'Urgent'])
    await userEvent.click(page.getByRole('button', { name: 'Actions for item 1 of tags' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'Remove' }))
    expect(values.at(-1)).toEqual(['Urgent'])
  })

  it('shows an object’s fields behind a disclosure, and adds a field it may leave out', async () => {
    const { values } = edit('StatProps', { label: 'Open', value: '18' }, 'open')
    await expect.element(page.getByRole('textbox', { name: 'label' })).not.toBeInTheDocument()
    await userEvent.click(page.getByRole('button', { name: 'open', exact: true }))
    await expect.element(page.getByRole('textbox', { name: 'label' })).toHaveValue('Open')
    await userEvent.click(page.getByRole('button', { name: 'Add a field to open' }))
    const fields = page.getByRole('menuitem')
    await expect.element(fields.first()).toBeVisible()
    await userEvent.click(fields.first())
    await vi.waitFor(() => expect(Object.keys(values.at(-1) as object).length).toBe(3))
    expect(await accessibilityFaults(host!, { skip: SKIP })).toEqual([])
  }, 60_000)

  it('takes a list of objects as rows in a grid, added from a sample of their type', async () => {
    const { values } = edit('SelectOption[]', [{ label: 'Open', value: 'open' }], 'options')
    await expect.element(page.getByText('1 row', { exact: false })).toBeVisible()
    await userEvent.click(page.getByRole('button', { name: 'Edit the rows of options' }))
    const dialog = page.getByRole('dialog', { name: 'Rows of options' })
    await expect.element(dialog.getByText('Each row is one SelectOption.')).toBeVisible()
    await userEvent.click(dialog.getByRole('button', { name: 'Add a row' }))
    expect(values.at(-1)).toEqual([
      { label: 'Open', value: 'open' },
      { label: 'Second', value: 'second' },
    ])
  })

  it('adds a column no row holds yet, a field each row may leave out', async () => {
    const { values } = edit('Step[]', [{ label: 'Workspace' }], 'steps')
    await userEvent.click(page.getByRole('button', { name: 'Edit the rows of steps' }))
    const dialog = page.getByRole('dialog', { name: 'Rows of steps' })
    await expect.element(dialog.getByRole('textbox', { name: 'label, row 1' })).toBeVisible()
    expect(dialog.getByRole('textbox', { name: 'description, row 1' }).query()).toBeNull()
    await userEvent.click(dialog.getByRole('button', { name: 'Add a column to steps' }))
    await userEvent.click(page.getByRole('menuitem', { name: 'description', exact: true }))
    const description = dialog.getByRole('textbox', { name: 'description, row 1' })
    await expect.element(description).toBeVisible()
    // The column shows empty, and nothing is written until a cell is filled.
    expect(values).toEqual([])
    await userEvent.fill(description, 'What to call it')
    expect(values.at(-1)).toEqual([{ label: 'Workspace', description: 'What to call it' }])
  })

  it('takes a list of items it cannot read as JSON until it holds one', async () => {
    const { values } = edit('Mystery[]', undefined, 'days')
    const field = page.getByRole('textbox', { name: 'days' })
    await userEvent.fill(field, '[{ "day": "Mon", "signups": 3 }]')
    await userEvent.keyboard('{Tab}')
    expect(values.at(-1)).toEqual([{ day: 'Mon', signups: 3 }])
    await expect.element(page.getByRole('button', { name: 'Edit the rows of days' })).toBeVisible()
  })

  it('takes a type it cannot read as JSON, and says when the text is not JSON', async () => {
    const { values } = edit('Map<string, number>', { a: 1 }, 'weights')
    const field = page.getByRole('textbox', { name: 'weights' })
    await userEvent.fill(field, '{ "a": 2 ')
    await userEvent.keyboard('{Tab}')
    await expect.element(page.getByText('Studio cannot read this.', { exact: false })).toBeVisible()
    await userEvent.fill(field, '{ "a": 2 }')
    await userEvent.keyboard('{Tab}')
    expect(values.at(-1)).toEqual({ a: 2 })
  })
})
