import { type ComponentStates } from '@polymorph/react'
import { Button } from '../controls/Button'
import { Inline } from '../layout/Inline'
import { Stack } from '../layout/Stack'
import { Avatar } from './Avatar'
import { Badge } from './Badge'
import { Card } from './Card'
import { Carousel } from './Carousel'
import { Image } from './Image'
import { Meter } from './Meter'

/** States fixture, from `design/components/card.md`'s States table. */

/**
 * The media's pictures are data URIs, as Image's fixture's are, so an entry
 * draws the same with no network. Each has its own size and the frame's ratio.
 */
const svg = (fill: string, sun: string) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180" viewBox="0 0 320 180">' +
      `<rect width="320" height="180" fill="${fill}"/>` +
      `<circle cx="236" cy="64" r="26" fill="${sun}"/>` +
      '<path d="M0 180V126l80-40 70 50 64-36 106 52v28z" fill="#1c2f47"/>' +
      '</svg>',
  )

const PICTURES = [
  { id: 'harbour', label: 'Harbour', src: svg('#2f4a6b', '#f2c879'), alt: 'A harbour at dusk' },
  { id: 'ridge', label: 'Ridge', src: svg('#3d5a3a', '#e9e2c4'), alt: 'A pine ridge at noon' },
  { id: 'cliffs', label: 'Cliffs', src: svg('#6b3a2f', '#f6d6a8'), alt: 'Red cliffs at sunset' },
] as const

const RATIO = 16 / 9

/** A name and a line with no break in them, to show that the header never widens the card. */
const LONG_NAME = 'quarterly-reconciliation-of-the-eu-west-production-ledgers-and-their-archives'
const LONG_LINE = `Owned by the finance platform team; ${LONG_NAME}-0001-of-0042`

function Content() {
  return (
    <Stack gap={3}>
      <Inline gap={2}>
        <Badge tone="accent">Open</Badge>
        <Badge>Billing</Badge>
      </Inline>
      <p>A card is a bounded surface. What goes in it composes freely.</p>
    </Stack>
  )
}

export const states: ComponentStates = {
  component: 'Card',

  entries: [
    {
      name: 'default',
      render: () => (
        <Card>
          <Content />
        </Card>
      ),
    },
    {
      name: 'patched padding — rung 3',
      render: () => (
        <Card patch={{ p: 4 }}>
          <Content />
        </Card>
      ),
      expect: { 'data-p': '4' },
    },
    {
      name: 'patched radius — rung 3',
      render: () => (
        <Card patch={{ radius: 'sm' }}>
          <Content />
        </Card>
      ),
      expect: { 'data-radius': 'sm' },
    },
    {
      name: 'as section',
      render: () => (
        <Card as="section">
          <Content />
        </Card>
      ),
    },
    {
      name: 'titled — one heading, drawn as Dashboard.Panel draws its own',
      render: () => (
        <Card title="Billing">
          <Content />
        </Card>
      ),
    },
    {
      name: 'titled section, level 3 — named by its title',
      render: () => (
        <Card as="section" title="Billing" headingLevel={3}>
          <Content />
        </Card>
      ),
    },
    {
      name: 'a row of them, so the surface reads as one plane',
      render: () => (
        <Inline gap={4} align="stretch">
          <Card>
            <Content />
          </Card>
          <Card>
            <Content />
          </Card>
        </Inline>
      ),
    },
    {
      name: 'linked — one large target, named by its label, without becoming a button',
      render: () => (
        <Card href="#ticket-4182" label="Open ticket 4182">
          <Content />
        </Card>
      ),
      expect: { 'data-interactive': '' },
    },
    {
      name: 'with media — a picture edge to edge at the top, clipped to the corners',
      render: () => (
        <Card
          title="Billing"
          media={
            <Image src={PICTURES[0].src} alt={PICTURES[0].alt} aspectRatio={RATIO} fit="cover" />
          }
        >
          <Content />
        </Card>
      ),
      expect: { 'data-media': '' },
    },
    {
      name: 'a Carousel in a linked card’s media — its controls stay operable',
      render: () => (
        <Card
          href="#ticket-4182"
          label="Open ticket 4182"
          media={
            <Carousel
              label="Photographs"
              previousLabel="Previous photograph"
              nextLabel="Next photograph"
              slides={PICTURES.map((picture) => ({
                id: picture.id,
                label: picture.label,
                content: (
                  <Image src={picture.src} alt={picture.alt} aspectRatio={RATIO} fit="cover" />
                ),
              }))}
            />
          }
        >
          <Content />
        </Card>
      ),
      expect: { 'data-interactive': '', 'data-media': '' },
    },
    {
      name: 'small — the pane inset, for a card that is one of many',
      render: () => (
        <Card size="sm">
          <Content />
        </Card>
      ),
      expect: { 'data-size': 'sm' },
    },
    {
      name: 'a record — a mark, a name, a line under it and a status, then the measure',
      render: () => (
        <Card
          title="Priya Raman"
          description="Design lead, Platform"
          leading={<Avatar name="Priya Raman" />}
          trailing={<Badge tone="success">Available</Badge>}
        >
          <Meter label="Load" value={6} max={8} valueText="6 of 8 issues" />
        </Card>
      ),
    },
    {
      name: 'a linked record under a picture — the link covers the name and the status',
      render: () => (
        <Card
          size="sm"
          href="#album-harbour"
          label="Open the album Harbour"
          title="Harbour"
          description="24 photographs"
          trailing={<Badge>Shared</Badge>}
          media={
            <Image src={PICTURES[0].src} alt={PICTURES[0].alt} aspectRatio={RATIO} fit="cover" />
          }
        />
      ),
      expect: { 'data-interactive': '', 'data-media': '', 'data-size': 'sm' },
    },
    {
      name: 'a record whose name and line are long — they wrap inside the card',
      render: () => (
        <Card
          size="sm"
          title={LONG_NAME}
          description={LONG_LINE}
          leading={<Avatar name="Finance Platform" />}
          trailing={<Badge tone="warning">Overdue</Badge>}
        />
      ),
    },
    {
      name: 'a record with a control at its end — in a card with no link it takes its own press',
      render: () => (
        <Card
          title="Priya Raman"
          description="Design lead, Platform"
          leading={<Avatar name="Priya Raman" />}
          trailing={
            <Button
              variant="ghost"
              tone="neutral"
              size="sm"
              iconOnly
              icon="overflow"
              label="More for Priya Raman"
            />
          }
        >
          <Meter label="Load" value={6} max={8} valueText="6 of 8 issues" />
        </Card>
      ),
    },
  ],

  // Hover and focus on the linked card. The plain card is static and has
  // neither.
  requiredSelectors: ['[data-interactive]:hover', '[data-interactive]:has(.cover:focus-visible)'],
}
