/**
 * The two controls a page draws in its header and no application writes,
 * described once for every member that draws them: the way back above the
 * title (`design/components/page-header.md`, The way back) and the Refresh
 * control at the end of the actions (`design/archetypes/list-page.md`,
 * Refreshing).
 *
 * PageHeader draws the way back, and every archetype that holds a PageHeader
 * hands it the pair. DetailPage draws its own header, so it draws the same way
 * back above its picture. The archetypes that take `onRefresh` put the Refresh
 * control after the application's actions. The React members draw the same
 * parts from `packages/react-ui/src/structure/page-header-parts.tsx`.
 */

import {
  cond,
  el,
  lit,
  member,
  slot,
  type Expr,
  type IfNode,
  type MemberNode,
  type Node,
} from './dsl'

/**
 * The way back: Button's ghost, neutral, small form with the `back` icon,
 * named by `label`, emitting `event`.
 */
export function pageBack(label: Expr, event: string): MemberNode {
  return member(
    'Button',
    {
      variant: lit('ghost'),
      tone: lit('neutral'),
      size: lit('sm'),
      icon: lit('back'),
      label,
    },
    { on: { click: { emit: event } } },
  )
}

/**
 * The way back in its own box, drawn only with its name and its action: a
 * frame that draws its own takes neither. `hook` is the attribute the box
 * carries for the laws that find it.
 */
export function pageBackRow(hook: string): IfNode {
  return cond('backLabel !== undefined && listening.back', [
    el('div', { part: 'back', class: ['back'], attrs: { [hook]: lit('back') } }, [
      pageBack('backLabel', 'back'),
    ]),
  ])
}

/**
 * The Refresh control, drawn only while the caller handles `refresh`: an
 * icon-only, ghost, neutral Button with the `refresh` icon, named
 * `refreshLabel`, `loading` while `refreshing`. It is never solid, because the
 * page's one solid Button is the application's.
 */
export const pageRefresh: IfNode = cond('listening.refresh', [
  member(
    'Button',
    {
      variant: lit('ghost'),
      tone: lit('neutral'),
      iconOnly: 'true',
      icon: lit('refresh'),
      label: 'refreshLabel',
      loading: 'refreshing',
    },
    { on: { click: { emit: 'refresh' } } },
  ),
])

/** The defaults of an archetype that takes `onRefresh`. */
export const REFRESH_DEFAULTS: Readonly<Record<string, Expr>> = {
  refreshing: 'false',
  refreshLabel: lit('Refresh'),
}

/**
 * The PageHeader an archetype holds: its title and description, the way back
 * when the caller handles `backEvent` (`back`, or MasterDetailPage's
 * `pageBack`) and names it with `backProp`, the application's actions, and,
 * with `refresh`, the Refresh control after them.
 */
export function pageHeader(
  options: {
    backProp?: string
    backEvent?: string
    actions?: boolean
    refresh?: boolean
    titleEdit?: boolean
  } = {},
): MemberNode {
  const { backProp = 'backLabel', backEvent = 'back', actions = true, refresh = false } = options
  const slots: Record<string, readonly Node[]> = {}
  const slotWhen: Record<string, Expr> = {}
  if (actions || refresh) {
    slots['actions'] = [...(actions ? [slot('actions')] : []), ...(refresh ? [pageRefresh] : [])]
    slotWhen['actions'] = [
      ...(actions ? ['slots.actions'] : []),
      ...(refresh ? ['listening.refresh'] : []),
    ].join(' || ')
  }
  if (options.titleEdit === true) {
    // The InlineEdit takes `valueHidden` here as well as in PageHeader: Solid makes a member in
    // the slot it is read from, and the archetype reads its own to ask whether it is filled.
    slots['titleEdit'] = [slot('titleEdit', { pass: { valueHidden: 'true' } })]
    slotWhen['titleEdit'] = 'slots.titleEdit'
  }
  return member(
    'PageHeader',
    {
      title: 'title',
      description: 'description',
      backLabel: `listening.${backEvent} ? ${backProp} : undefined`,
    },
    { on: { back: { emit: backEvent } }, slots, slotWhen },
  )
}
