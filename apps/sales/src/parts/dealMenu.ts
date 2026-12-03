import type { MenuEntry } from '@polymorph/react-ui'

import { isOpen, OPEN_STAGES, type Deal } from '../data/types'
import { DEAL, PIPELINE, STAGE_LABEL } from '../words'
import type { DealActions } from './DealActions'

/**
 * What a deal's menu offers, the same on a board card, a table row and the deal's own page. An
 * open deal moves, wins or loses. A closed one reopens.
 */
export function dealEntries(
  deal: Deal,
  actions: DealActions,
  options: { open?: () => void; afterDelete?: () => void; brief?: boolean } = {},
): MenuEntry[] {
  const lead: MenuEntry[] =
    options.open === undefined
      ? []
      : [{ label: PIPELINE.open, icon: 'forward', onSelect: options.open }]
  const edit: MenuEntry = {
    label: PIPELINE.edit,
    icon: 'edit',
    onSelect: () => actions.edit(deal.id),
  }
  const remove: MenuEntry[] = [
    { kind: 'separator' },
    {
      label: PIPELINE.delete,
      icon: 'delete',
      tone: 'danger',
      onSelect: () => actions.remove([deal.id], options.afterDelete),
    },
  ]
  // A page that draws win, lose and reopen as buttons keeps them out of its menu.
  if (options.brief === true) return [...lead, edit, ...remove]
  if (!isOpen(deal)) {
    return [
      ...lead,
      edit,
      { label: DEAL.reopen, icon: 'undo', onSelect: () => actions.move([deal.id], 'negotiation') },
      ...remove,
    ]
  }
  return [
    ...lead,
    edit,
    {
      kind: 'submenu',
      label: PIPELINE.move,
      icon: 'next',
      items: OPEN_STAGES.filter((stage) => stage !== deal.stage).map((stage) => ({
        label: STAGE_LABEL[stage],
        onSelect: () => actions.move([deal.id], stage),
      })),
    },
    { kind: 'separator' },
    { label: PIPELINE.win, icon: 'confirm', onSelect: () => actions.win(deal.id) },
    { label: PIPELINE.lose, icon: 'close', onSelect: () => actions.lose(deal.id) },
    ...remove,
  ]
}
