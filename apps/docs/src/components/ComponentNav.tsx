import { AppShell, Stack } from '@polymorph/react-ui'

import { componentSlug, TIERS } from '../registry'
import { orderedTier } from './groups'
import { TIER_COPY } from './tiers'

/**
 * Every component, by tier, for the start of the components' pages. The entries are the
 * shell's own NavItems and NavGroups, the parts an application's rail is made of, so the list
 * looks and reads like one. `current` is the name of the component whose page is open.
 */
export function ComponentNav({ current }: { current?: string }) {
  return (
    <Stack gap={4}>
      {TIERS.map((tier) => (
        <AppShell.NavGroup key={tier} label={TIER_COPY[tier].title}>
          {orderedTier(tier).map((component) => (
            <AppShell.NavItem
              key={component.name}
              label={component.name}
              href={`/components/${componentSlug(component.name)}`}
              current={component.name === current}
            />
          ))}
        </AppShell.NavGroup>
      ))}
    </Stack>
  )
}
