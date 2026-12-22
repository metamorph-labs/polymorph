import {
  readDataKind,
  type DataKind,
  type DataPart,
  type DataUse,
  type PlainKind,
  type Project,
  type ProjectRegistry,
} from '@polymorph/project'
import { isActionType } from '@polymorph/spec/action-type'

import { propWords } from '../../screen/layers'
import { codeName, screenTitle } from '../../screen/names'

/**
 * A screen's data in a designer's words, and the names code has for the words a designer types.
 *
 * A piece of data has one name, `billingEmail`, which shows as "Billing email". An action's name
 * starts with `on` in code, as every handler's does, and shows without it: `onSignIn` is
 * "Sign in".
 */

/** The code name of a piece of data from the words typed: "Billing email" is `billingEmail`. */
export function dataName(words: string): string {
  const [first = '', ...rest] = words
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word !== '')
  // A run of capitals is one word (`URL` is `url`), and one written in code (`isOpen`) is kept.
  const head =
    first === first.toUpperCase()
      ? first.toLowerCase()
      : first.charAt(0).toLowerCase() + first.slice(1)
  return head + codeName(rest.join(' '))
}

/** The code name of an action from the words typed: "Sign in" is `onSignIn`. */
export const actionName = (words: string): string => {
  const code = codeName(words)
  return code === '' ? '' : `on${code.replace(/^On(?=[A-Z])/, '')}`
}

/** A piece of data's name in words, or an action's without its `on`. */
export const inputWords = (input: { name: string; type: string }): string =>
  isActionType(input.type) ? actionWords(input.name) : screenTitle(input.name)

export const actionWords = (name: string): string => screenTitle(name.replace(/^on(?=[A-Z])/, ''))

/** A path in words: `ticket.subject` is "Ticket › Subject". */
export const pathWords = (path: string): string => path.split('.').map(screenTitle).join(' › ')

/** What each kind is called, in the order they are offered. */
export const PLAIN_WORDS: Readonly<Record<PlainKind, string>> = {
  words: 'Words',
  number: 'Number',
  'yes-no': 'Yes or no',
  'one-of': 'One of a set',
  'words-list': 'List of words',
}

/** A vocabulary type in words: `TimelineEvent` is "Timeline event", its list "List of timeline events". */
export function memberTypeWords(type: string, list: boolean): string {
  if (type === 'ChartDatum') return 'Chart data'
  const one = screenTitle(type.replace(/Props$/, ''))
  if (!list) return one
  const small = one.charAt(0).toLowerCase() + one.slice(1)
  const many = /[^aeiou]y$/.test(small)
    ? `${small.slice(0, -1)}ies`
    : /axis$/.test(small)
      ? small.replace(/is$/, 'es')
      : small.endsWith('s')
        ? small
        : `${small}s`
  return `List of ${many}`
}

const partWords = (parts: readonly DataPart[]) =>
  parts.map((part) => screenTitle(part.name).toLowerCase()).join(', ')

/** A kind in a few words: "One of open, solved", "List: subject, status". */
export function kindWords(kind: DataKind | null): string {
  if (kind === null) return 'Shaped for an element'
  switch (kind.kind) {
    case 'list':
      return `List: ${partWords(kind.fields)}`
    case 'group':
      return `Group: ${partWords(kind.fields)}`
    case 'member':
      return memberTypeWords(kind.type, kind.list)
    case 'action':
      return kind.tells.length === 0 ? 'Action' : `Action, told ${partWords(kind.tells)}`
    case 'one-of':
      return `One of ${(kind.options ?? []).join(', ')}`
    default:
      return PLAIN_WORDS[kind.kind]
  }
}

/** A type in a few words. */
export const typeWords = (type: string, registry: ProjectRegistry): string =>
  kindWords(readDataKind(type, registry.dataTypes ?? []))

/** What uses a piece of data, in one line: "Input, Text and 2 more", or that nothing does. */
export function usesWords(uses: readonly DataUse[] | undefined, project: Project): string {
  const names = [
    ...new Set(
      (uses ?? []).map((use) =>
        use.block === undefined ? use.component : (project.blocks[use.block]?.name ?? 'A block'),
      ),
    ),
  ]
  if (names.length === 0) return 'Not used yet'
  if (names.length <= 2) return `Used by ${names.join(' and ')}`
  return `Used by ${names.slice(0, 2).join(', ')} and ${String(names.length - 2)} more`
}

/** When an event runs its action, where its prop's name says it in code's words. */
const EVENT_WORDS: Readonly<Record<string, string>> = {
  onClick: 'pressed',
  onPress: 'pressed',
  onSelect: 'chosen',
  onChange: 'changed',
  onCheckedChange: 'switched',
  onSubmit: 'sent',
  onSend: 'sent',
  onConfirm: 'confirmed',
  onClear: 'cleared',
  onRowClick: 'a row is pressed',
  onSortChange: 'the order changes',
  onOpenChange: 'opened or closed',
}

/** An event's name in words: `onClick` is "Runs when pressed", `onRetry` "Runs on retry". */
export function eventWords(prop: string): string {
  const known = EVENT_WORDS[prop]
  if (known !== undefined) return `Runs when ${known}`
  const words = propWords(prop)
  return `Runs ${words.charAt(0).toLowerCase()}${words.slice(1)}`
}

/** Why these words cannot name a piece of data or an action, or `null` when they can. */
export function dataNameFault(
  code: string,
  inputs: readonly { name: string }[],
  except?: string,
): string | null {
  if (code === '') return 'Give it a name, with letters from A to Z.'
  if (!/^[a-z]/.test(code)) return 'Start the name with a letter.'
  if (code !== except && inputs.some((input) => input.name === code)) {
    return 'This screen has something by this name already.'
  }
  return null
}
