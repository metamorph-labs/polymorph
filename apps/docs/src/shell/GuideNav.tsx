import { AppShell, Stack } from '@polymorph/react-ui'

import { GUIDE_GROUPS, guidePath, guidesInGroup } from '../guides'

/**
 * The site's own pages that show the system live, which the top bar does not list. They sit
 * with the guides because a reader looks for them in the same place.
 */
export const LIVE_PAGES = [
  {
    path: '/systems',
    title: 'Systems',
    description:
      'Every ready-made look, with its palettes, on real components. Switch and compare.',
  },
  {
    path: '/tokens',
    title: 'Tokens',
    description: 'The colours, type, spacing and other values a look is made of.',
  },
  {
    path: '/motion',
    title: 'Motion',
    description: 'How things move in each look, and what a person who wants less motion gets.',
  },
  {
    path: '/principles',
    title: 'Principles',
    description: 'The ideas behind the rules, and the ways to make an exception.',
  },
]
/**
 * Every guide, by group, then the pages that show the system live, for the start of the guides'
 * pages. The entries are the shell's own NavItems and NavGroups, as in the components' list.
 * `current` is the path of the page that is open.
 */
export function GuideNav({ current }: { current?: string }) {
  return (
    <Stack gap={4}>
      {GUIDE_GROUPS.map((group) => (
        <AppShell.NavGroup key={group.id} label={group.title}>
          {guidesInGroup(group.id).map((guide) => (
            <AppShell.NavItem
              key={guide.slug}
              label={guide.title}
              href={guidePath(guide.slug)}
              current={guidePath(guide.slug) === current}
            />
          ))}
        </AppShell.NavGroup>
      ))}
      <AppShell.NavGroup label="See it live">
        {LIVE_PAGES.map((page) => (
          <AppShell.NavItem
            key={page.path}
            label={page.title}
            href={page.path}
            current={page.path === current}
          />
        ))}
      </AppShell.NavGroup>
    </Stack>
  )
}
