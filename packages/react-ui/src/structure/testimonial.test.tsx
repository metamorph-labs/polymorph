import { fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'

import { assertGoverned } from '@polymorph/react'
import { fixedWidthHost, installTestTheme } from '@polymorph/engine/testing'
import { tokenColor } from '../controls/token-probe'
import { Testimonial, type TestimonialProps } from './Testimonial'

/**
 * Testimonial: a figure of one quotation and who said it.
 *
 * What needs a browser: the roles the elements carry, the quotation marks the
 * page's language draws, the rating's sentence through Rating's shown form,
 * and a long quote and a long role at a phone's width.
 */

beforeAll(installTestTheme)

const hosts: HTMLElement[] = []
afterEach(() => {
  for (const host of hosts.splice(0)) host.remove()
})

const QUOTE = 'We moved our whole product onto it in a week.'
const PICTURE =
  'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"%3E%3Crect width="8" height="8" fill="%23999"/%3E%3C/svg%3E'

describe('the closed surface', () => {
  it('has no style escape hatch', () => {
    assertGoverned<TestimonialProps>(true)
  })
})

describe('Testimonial', () => {
  it('is a figure: the quote in a blockquote, who said it in the caption', () => {
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" role="Head of design, Relay" />)
    const figure = screen.getByRole('figure')
    expect(figure.tagName).toBe('FIGURE')
    expect(within(figure).getByText(QUOTE).closest('blockquote')).not.toBeNull()
    const caption = figure.querySelector('figcaption') as HTMLElement
    expect(within(caption).getByText('Ada Okonkwo')).toBeTruthy()
    expect(within(caption).getByText('Head of design, Relay')).toBeTruthy()
    // The figure is named by its caption, so a screen reader says who before what.
    expect(figure.getAttribute('aria-label')).toBeNull()
  })

  it('draws the quotation marks of the page’s language, and writes none itself', () => {
    const host = fixedWidthHost(400)
    hosts.push(host)
    host.lang = 'fr'
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" />, { container: host })
    const words = screen.getByText(QUOTE)
    expect(words.textContent).toBe(QUOTE)
    expect(getComputedStyle(words, '::before').content).toBe('open-quote')
    expect(getComputedStyle(words).quotes).toBe('auto')
  })

  it('draws the quote at the lede’s size, in the primary colour', () => {
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" />)
    const style = getComputedStyle(screen.getByText(QUOTE))
    const probe = document.createElement('div')
    probe.style.fontSize = 'var(--pm-text-lg-size)'
    document.body.append(probe)
    expect(style.fontSize).toBe(getComputedStyle(probe).fontSize)
    probe.remove()
    expect(style.color).toBe(tokenColor('--pm-text-primary'))
  })

  it('draws a picture only when given one, hidden beside the name that names it', () => {
    const { unmount } = render(<Testimonial quote={QUOTE} name="Ada Okonkwo" />)
    expect(document.querySelector('[data-member="avatar"]')).toBeNull()
    unmount()

    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" src={PICTURE} />)
    const avatar = document.querySelector('[data-member="avatar"]') as HTMLElement
    expect(avatar).not.toBeNull()
    expect(avatar.getAttribute('aria-hidden')).toBe('true')
  })

  it('leaves out the role, the rating and the link when they are not given', () => {
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" />)
    const figure = screen.getByRole('figure')
    // The quote and the caption, and nothing for a rating.
    expect(figure.children).toHaveLength(2)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.queryByRole('img')).toBeNull()
  })
})

describe('the rating', () => {
  it('is Rating’s shown form: one image named by a sentence', () => {
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" rating={5} />)
    const rating = screen.getByRole('img', { name: 'Rating: 5 out of 5' })
    expect(rating.hasAttribute('data-readonly')).toBe(true)
    // It comes before the quote, as it is drawn.
    expect(rating.compareDocumentPosition(screen.getByText(QUOTE))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('takes the product’s sentence', () => {
    render(
      <Testimonial
        quote={QUOTE}
        name="Ada Okonkwo"
        rating={4}
        ratingLabel={(value, max) => `Note : ${value} sur ${max}`}
      />,
    )
    expect(screen.getByRole('img', { name: 'Note : 4 sur 5' })).toBeTruthy()
  })
})

describe('the source', () => {
  it('makes the name a link to where it was said', () => {
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" href="/customers/relay" />)
    const link = screen.getByRole('link', { name: 'Ada Okonkwo' })
    expect(link.getAttribute('href')).toBe('/customers/relay')
    expect(link.closest('figcaption')).not.toBeNull()
  })

  it('hands a click that would navigate this tab to `onNavigate`', () => {
    const navigate = vi.fn()
    render(
      <Testimonial
        quote={QUOTE}
        name="Ada Okonkwo"
        href="/customers/relay"
        onNavigate={navigate}
      />,
    )
    expect(fireEvent.click(screen.getByRole('link'))).toBe(false)
    expect(navigate).toHaveBeenCalledWith('/customers/relay')
  })

  it('draws a linked name the size of a name without a link', () => {
    const { unmount } = render(<Testimonial quote={QUOTE} name="Ada Okonkwo" />)
    const plain = getComputedStyle(screen.getByText('Ada Okonkwo')).fontSize
    unmount()
    render(<Testimonial quote={QUOTE} name="Ada Okonkwo" href="/customers/relay" />)
    expect(getComputedStyle(screen.getByRole('link')).fontSize).toBe(plain)
  })
})

describe('long copy', () => {
  it('wraps a long quote, name and role at a phone’s width and widens nothing', () => {
    const host = fixedWidthHost(320)
    hosts.push(host)
    render(
      <Testimonial
        quote={`${QUOTE} ${'Supercalifragilisticexpialidociously'.repeat(2)}`}
        name="Maximiliana Oyelaran-Featherstonehaugh-Montgomery"
        role="Vice president of product design and research, Northwind Logistics International"
        src={PICTURE}
        rating={4.5}
      />,
      { container: host },
    )
    const figure = screen.getByRole('figure')
    expect(figure.getBoundingClientRect().width).toBeLessThanOrEqual(320)
    for (const element of Array.from(figure.querySelectorAll<HTMLElement>('*'))) {
      expect(element.getBoundingClientRect().right).toBeLessThanOrEqual(
        host.getBoundingClientRect().right + 0.5,
      )
    }
  })
})
