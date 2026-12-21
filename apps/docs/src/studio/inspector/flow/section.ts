import { REGISTRY } from '../../../registry'
import { canLead } from '../../flows/flows'
import type { InspectorSection } from '../sections'
import { selectedElement } from '../target'
import { FlowSection } from './FlowSection'

/**
 * The flow section's entry in the inspector: for the screen itself, and for one element whose
 * member can lead somewhere (`canLead`), such as a Button, a Link, a nav item or a table whose
 * rows are pressed.
 */
export const FLOW_SECTION: InspectorSection = {
  id: 'flow',
  when: (selection) => {
    if (selection.ids.length === 0) return true
    const selected = selectedElement(selection)
    return selected !== undefined && canLead(REGISTRY, selected.element.component)
  },
  Section: FlowSection,
}
