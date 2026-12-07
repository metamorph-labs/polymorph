import { type ComponentStates } from '@polymorph/react'
import { Testimonial } from './Testimonial'

/** States fixture, from `design/components/testimonial.md`'s States table. */

const QUOTE =
  'We moved our whole product onto it in a week, and nobody has argued about a margin since.'

/** A picture that is part of the page, so the fixture never waits on the network. */
const PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"%3E%3Crect width="8" height="8" fill="%23b4c6d8"/%3E%3Ccircle cx="4" cy="3" r="1.6" fill="%23f4f6f8"/%3E%3Cpath d="M1 8a3 3 0 0 1 6 0z" fill="%23f4f6f8"/%3E%3C/svg%3E'

const LONG_QUOTE =
  'Before, every team had its own idea of what a button was, and every review turned into an argument about spacing. Now the argument is over before it starts, our designers spend their time on the problems our customers actually have, and the product finally looks like one product from the sign-in page to the last settings screen.'

export const states: ComponentStates = {
  component: 'Testimonial',

  entries: [
    {
      name: 'a quote with its author',
      render: () => (
        <Testimonial
          quote={QUOTE}
          name="Ada Okonkwo"
          role="Head of design, Relay"
          src={PICTURE}
        />
      ),
    },
    {
      name: 'with a rating',
      render: () => (
        <Testimonial
          quote={QUOTE}
          name="Ada Okonkwo"
          role="Head of design, Relay"
          src={PICTURE}
          rating={5}
        />
      ),
    },
    {
      name: 'linked to its source',
      render: () => (
        <Testimonial
          quote={QUOTE}
          name="Ada Okonkwo"
          role="Head of design, Relay"
          href="#case-study"
        />
      ),
    },
    {
      name: 'the name alone — no picture, role, rating or link',
      render: () => <Testimonial quote={QUOTE} name="Ada Okonkwo" />,
    },
    {
      name: 'long copy',
      render: () => (
        <Testimonial
          quote={LONG_QUOTE}
          name="Maximiliana Oyelaran-Featherstonehaugh"
          role="Vice president of product design and research, Northwind Logistics International"
          src={PICTURE}
          rating={4.5}
        />
      ),
    },
  ],

  // Every state is a prop's. The linked name's hover and focus are Link's own.
  requiredSelectors: [],
}
