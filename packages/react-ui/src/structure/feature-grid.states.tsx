import { type ComponentStates } from '@polymorph/react'
import { FeatureGrid, type FeatureGridItem } from './FeatureGrid'

/** States fixture, from `design/components/feature-grid.md`'s States table. */

const FEATURES: FeatureGridItem[] = [
  {
    id: 'accessible',
    title: 'Accessible',
    description: 'Every component works from the keyboard and a screen reader.',
    icon: 'visible',
  },
  {
    id: 'languages',
    title: 'Any language',
    description: 'Every word can be replaced, and layouts flip for right-to-left languages.',
    icon: 'comment',
  },
  {
    id: 'responsive',
    title: 'Responsive',
    description: 'Components fit the space they are given, from a phone to a wide screen.',
    icon: 'device',
  },
  {
    id: 'themes',
    title: 'Light and dark',
    description: 'Every look comes in light and dark, and can follow the device.',
    icon: 'mode-dark',
  },
  {
    id: 'no-build',
    title: 'No build needed',
    description: 'A plain HTML page can use the components from a script tag.',
    icon: 'code',
  },
  {
    id: 'bundles',
    title: 'Small bundles',
    description: 'What a product ships is measured against budgets.',
    icon: 'download',
  },
]

/** The same features with no icon roles. */
const PLAIN: FeatureGridItem[] = FEATURES.map(({ id, title, description }) => ({
  id,
  title,
  description,
}))

/** The first three features, two of them with a page of their own. */
const LINKED: FeatureGridItem[] = FEATURES.slice(0, 3).map((feature, at) =>
  at === 1 ? feature : { ...feature, href: `#${feature.id}` },
)

/** A long title, an unbroken word and a long description beside short ones, and one mark missing. */
const LONG: FeatureGridItem[] = [
  {
    id: 'long',
    title: 'Internationalisation, localisation and right-to-left layouts in every component',
    description:
      'Every word a component shows can be replaced with yours, every number and date is written in the reader’s own convention, and every layout flips for Arabic, Hebrew and Persian without a line of code from you.',
    icon: 'comment',
  },
  {
    id: 'unbroken',
    title: 'Supercalifragilisticexpialidociously',
    description: 'A word longer than its column breaks rather than widening it.',
  },
  {
    id: 'short',
    title: 'Typed',
    description: 'A wrong value shows as you write it.',
    icon: 'code-block',
  },
]

export const states: ComponentStates = {
  component: 'FeatureGrid',

  entries: [
    {
      name: 'three across — six features with marks',
      render: () => <FeatureGrid features={FEATURES} />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'two across',
      render: () => <FeatureGrid features={FEATURES.slice(0, 4)} columns={2} />,
      expect: { 'data-columns': '2' },
    },
    {
      name: 'four across',
      render: () => <FeatureGrid features={FEATURES} columns={4} />,
      expect: { 'data-columns': '4' },
    },
    {
      name: 'no marks — no row is drawn for them',
      render: () => <FeatureGrid features={PLAIN} />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'features that link — a read one between them',
      render: () => <FeatureGrid features={LINKED} />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'long copy and a missing mark',
      render: () => <FeatureGrid features={LONG} />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'titles at level 3',
      render: () => <FeatureGrid features={FEATURES.slice(0, 3)} headingLevel={3} />,
      expect: { 'data-columns': '3' },
    },
    {
      name: 'empty — the page leaves the section out',
      render: () => <FeatureGrid features={[]} />,
      rendersNothing: true,
    },
  ],

  // A linked title's hover and focus: no prop reaches either.
  requiredSelectors: [':hover', ':focus-visible'],
}
