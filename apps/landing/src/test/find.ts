import { screen, within } from '@testing-library/react'

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The input or textarea a label names. A required field's label ends with a mark, so the label is
 * matched from its start.
 */
export function field(label: string, inside?: HTMLElement): HTMLElement {
  const scope = inside === undefined ? screen : within(inside)
  return scope.getByLabelText(new RegExp(`^${escaped(label)}`), { selector: 'input, textarea' })
}
