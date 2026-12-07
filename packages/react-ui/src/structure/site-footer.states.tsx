import { type ReactNode } from 'react'

import { Icon, type ComponentStates } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/site-footer.module.css'
import { ModeSwitch } from '../controls/ModeSwitch'
import { SiteFooter, type SiteFooterColumn, type SiteFooterLink } from './SiteFooter'

/** States fixture, from `design/components/site-footer.md`'s States table. */

const COLUMNS: SiteFooterColumn[] = [
  {
    id: 'product',
    title: 'Product',
    links: [
      { id: 'analytics', label: 'Analytics', href: '#analytics' },
      { id: 'automation', label: 'Automation', href: '#automation' },
      { id: 'pricing', label: 'Pricing', href: '#pricing' },
    ],
  },
  {
    id: 'resources',
    title: 'Resources',
    links: [
      { id: 'docs', label: 'Docs', href: '#docs' },
      { id: 'guides', label: 'Guides', href: '#guides' },
      { id: 'changelog', label: 'Changelog', href: '#changelog' },
    ],
  },
  {
    id: 'company',
    title: 'Company',
    links: [
      { id: 'about', label: 'About', href: '#about' },
      { id: 'careers', label: 'Careers', href: '#careers' },
      { id: 'blog', label: 'Blog', href: '#blog' },
    ],
  },
  {
    id: 'help',
    title: 'Help',
    links: [
      { id: 'support', label: 'Support', href: '#support' },
      { id: 'status', label: 'Status', href: '#status' },
    ],
  },
]

const LEGAL: SiteFooterLink[] = [
  { id: 'privacy', label: 'Privacy', href: '#privacy' },
  { id: 'terms', label: 'Terms', href: '#terms' },
]

const LONG: SiteFooterColumn[] = [
  {
    id: 'integrations',
    title: 'Integrations and data sources for every team',
    links: [
      { id: 'warehouses', label: 'Warehouses, lakes and the pipelines between them', href: '#w' },
      { id: 'crm', label: 'Customer relationship tools', href: '#crm' },
    ],
  },
  ...COLUMNS.slice(1, 3),
]

const MARK = <Icon name="droplet" size="lg" />
const NOTE = '© 2026 Lumen Labs. All rights reserved.'
const TAGLINE = 'Analytics that tell a team what changed and why.'

/** A box narrower than the footer's widths, as a phone's or a tablet's column is. */
function Boxed({ children, width }: { children: ReactNode; width: 'phone' | 'tablet' }) {
  return (
    <div className={width === 'phone' ? styles.harnessPhone : styles.harnessTablet}>{children}</div>
  )
}

export const states: ComponentStates = {
  component: 'SiteFooter',

  entries: [
    {
      name: 'default — the brand and its line, four columns, the closing row',
      render: () => (
        <SiteFooter
          name="Lumen"
          mark={MARK}
          tagline={TAGLINE}
          columns={COLUMNS}
          note={NOTE}
          legal={LEGAL}
        />
      ),
    },
    {
      name: 'a control at the end — a ModeSwitch in the closing row',
      render: () => (
        <SiteFooter
          name="Lumen"
          mark={MARK}
          tagline={TAGLINE}
          columns={COLUMNS}
          note={NOTE}
          legal={LEGAL}
          end={<ModeSwitch label="Colour mode" size="sm" />}
        />
      ),
    },
    {
      name: 'heading level 3 — under a page whose outline is deeper',
      render: () => <SiteFooter columns={COLUMNS} headingLevel={3} note={NOTE} />,
    },
    {
      name: 'columns only — no brand',
      render: () => <SiteFooter columns={COLUMNS} note={NOTE} legal={LEGAL} />,
    },
    {
      name: 'the closing row alone — a line and its links',
      render: () => (
        <SiteFooter note="Lumen is free and open source, under the MIT licence." legal={LEGAL} />
      ),
    },
    {
      name: 'long labels — they wrap inside their column',
      render: () => <SiteFooter name="Lumen" columns={LONG} note={NOTE} />,
    },
    {
      name: 'a tablet’s width — the brand above two columns',
      render: () => (
        <Boxed width="tablet">
          <SiteFooter
            name="Lumen"
            mark={MARK}
            tagline={TAGLINE}
            columns={COLUMNS}
            note={NOTE}
            legal={LEGAL}
          />
        </Boxed>
      ),
    },
    {
      name: 'a phone’s width — one column, the closing row wrapped',
      render: () => (
        <Boxed width="phone">
          <SiteFooter
            name="Lumen"
            mark={MARK}
            tagline={TAGLINE}
            columns={COLUMNS}
            note={NOTE}
            legal={LEGAL}
            end={<ModeSwitch label="Colour mode" size="sm" />}
          />
        </Boxed>
      ),
    },
  ],

  /* Hover and keyboard focus no prop reaches. Every other state is a prop's. */
  requiredSelectors: [':hover', ':focus-visible'],
}
