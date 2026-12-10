import { type ComponentStates } from '@polymorph/react'
import { FormField } from '../controls/FormField'
import { Input } from '../controls/Input'
import { Text } from '../structure/Text'
import { AutoHeight } from './AutoHeight'

/**
 * States fixture, from `design/components/auto-height.md`'s States table. AutoHeight draws
 * nothing, so each entry shows its content at its natural height: the height moves only between
 * two updates, which the member's test and `@polymorph/conformance/auto-height` play.
 */

export const states: ComponentStates = {
  component: 'AutoHeight',

  entries: [
    {
      name: 'at rest — the content at its natural height',
      render: () => (
        <AutoHeight when="summary">
          <Text>
            Three tickets are waiting for a reply. The oldest arrived yesterday afternoon.
          </Text>
        </AutoHeight>
      ),
    },
    {
      name: 'a field and its error — the error is the reason',
      render: () => (
        <AutoHeight when="invalid">
          <FormField label="Work email" error="Enter a work email address.">
            <Input defaultValue="marta@" />
          </FormField>
        </AutoHeight>
      ),
    },
  ],

  // Every state is a prop's: the motion runs between two updates and leaves nothing to style.
  requiredSelectors: [],
}
