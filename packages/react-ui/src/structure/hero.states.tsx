import { type ComponentStates } from '@polymorph/react'
import { Button } from '../controls/Button'
import { Hero } from './Hero'
import { Image } from './Image'

/** States fixture, from `design/components/hero.md`'s States table. */

const LEDE =
  'Every design decision is made exactly once, referenced everywhere, verified by law, and safely changeable — by people and by agents.'

/** The picture the media entries draw: a data URI, as Card's fixture's pictures are. */
const PICTURE =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">' +
      '<rect width="320" height="240" fill="#2f4a6b"/>' +
      '<circle cx="236" cy="84" r="30" fill="#f2c879"/>' +
      '<path d="M0 240V168l80-52 70 64 64-46 106 66v40z" fill="#1c2f47"/>' +
      '</svg>',
  )

const ALT = 'A harbour at dusk, seen from the hill above it'

export const states: ComponentStates = {
  component: 'Hero',

  entries: [
    {
      name: 'opening moment',
      render: () => (
        <Hero
          title="One vocabulary. Any number of faces."
          lede={LEDE}
          actions={<Button variant="solid" tone="accent" label="Browse components" />}
        />
      ),
      expect: { 'data-align': 'start' },
    },
    {
      name: 'centered',
      render: () => (
        <Hero
          align="center"
          title="One vocabulary. Any number of faces."
          lede={LEDE}
          actions={
            <>
              <Button variant="solid" tone="accent" label="Browse components" />
              <Button variant="ghost" tone="neutral" label="Read the brief" />
            </>
          }
        />
      ),
      expect: { 'data-align': 'center' },
    },
    {
      name: 'title alone',
      render: () => <Hero title="One vocabulary. Any number of faces." />,
      expect: { 'data-align': 'start' },
    },
    {
      name: 'with media — the picture beside the text, under it where the Hero is narrow',
      render: () => (
        <Hero
          title="One vocabulary. Any number of faces."
          lede={LEDE}
          actions={<Button variant="solid" tone="accent" label="Browse components" />}
          media={<Image src={PICTURE} alt={ALT} aspectRatio={4 / 3} fit="cover" />}
        />
      ),
      expect: { 'data-align': 'start', 'data-media': '' },
    },
    {
      name: 'centered, with media — the picture under the text at every width',
      render: () => (
        <Hero
          align="center"
          title="One vocabulary. Any number of faces."
          lede={LEDE}
          actions={<Button variant="solid" tone="accent" label="Browse components" />}
          media={<Image src={PICTURE} alt={ALT} aspectRatio={16 / 9} fit="cover" />}
        />
      ),
      expect: { 'data-align': 'center', 'data-media': '' },
    },
  ],

  requiredSelectors: [],
}
