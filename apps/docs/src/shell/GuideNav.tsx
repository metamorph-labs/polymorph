import { AppShell, Stack } from '@polymorph/react-ui'

import { GUIDE_GROUPS, guidePath, guidesInGroup } from '../guides'

/**
 * The Get started page, the first of the guides: an agent app, a prompt and a running app, for a
 * reader who is not a developer. The top bar does not list it on its own.
 */
export const START_PAGE = {
  path: '/start',
  title: 'Get started',
  description:
    'Build your first app with your AI agent: open your agent app, paste a prompt, and watch it build.',
} as const

/** The install reference, the second of the guides: every way to install, for a developer. */
export const INSTALL_PAGE = {
  path: '/install',
  title: 'Install reference',
  description:
    'Every way to install Polymorph: each web framework, a plain HTML page, iOS, Android and the tools for agents.',
} as const

/** The two pages the first group of guides starts with. */
export const ENTRY_PAGES = [START_PAGE, INSTALL_PAGE] as const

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
 * Every guide, by group, with the Get started page and the install reference first in the first group, then the pages that
 * show the system live, for the start of the guides' pages. The entries are the shell's own NavItems and NavGroups, as in the components' list.
 * `current` is the path of the page that is open.
 */
export function GuideNav({ current }: { current?: string }) {
  return (
    <Stack gap={4}>
      {GUIDE_GROUPS.map((group) => (
        <AppShell.NavGroup key={group.id} label={group.title}>
          {group.id === GUIDE_GROUPS[0]?.id
            ? ENTRY_PAGES.map((page) => (
                <AppShell.NavItem
                  key={page.path}
                  label={page.title}
                  href={page.path}
                  current={page.path === current}
                />
              ))
            : null}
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
