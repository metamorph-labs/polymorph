import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'

import { faults } from '../test/axe'
import { open } from '../test/open'
import { ARTICLES, HELP_CATEGORIES as CATEGORIES } from '../content/help'
import { HELP } from '../words/pages'

describe('Help centre', () => {
  it('draws the categories and the most read articles, with no fault', async () => {
    const { container } = open('/help')
    expect(screen.getByRole('heading', { level: 1, name: HELP.title })).toBeTruthy()
    const nav = screen.getByRole('navigation', { name: HELP.categories.label })
    for (const category of CATEGORIES) {
      expect(within(nav).getByRole('link', { name: category.name })).toBeTruthy()
    }
    expect(await faults(container)).toEqual([])
  })

  it('finds articles by a word and marks the word', async () => {
    open('/help')
    await userEvent.fill(screen.getByRole('searchbox', { name: HELP.search.label }), 'reminder')
    await vi.waitFor(() => expect(window.location.search).toContain('q=reminder'))
    await vi.waitFor(() => expect(document.querySelectorAll('mark').length).toBeGreaterThan(0))
  })

  it('says so when nothing matches, and offers a way on', async () => {
    open('/help?q=zzz')
    expect(await screen.findByRole('heading', { name: HELP.empty.title })).toBeTruthy()
    await userEvent.click(screen.getAllByRole('button', { name: HELP.empty.action }).at(-1)!)
    await vi.waitFor(() =>
      expect(screen.queryByRole('heading', { name: HELP.empty.title })).toBeNull(),
    )
  })

  it('shows one category', async () => {
    open('/help')
    const category = CATEGORIES[1]!
    const nav = screen.getByRole('navigation', { name: HELP.categories.label })
    await userEvent.click(within(nav).getByRole('link', { name: category.name }))
    await vi.waitFor(() => expect(window.location.search).toContain(category.id))
    const inIt = ARTICLES.filter((article) => article.category === category.id)
    const list = await screen.findByRole('list', { name: HELP.list(category.name) })
    expect(within(list).getAllByRole('listitem').length).toBe(inIt.length)
  })
})

describe('Help article', () => {
  it('loads an article, with its table of contents and no fault', async () => {
    const article = ARTICLES.find((each) => each.flaky !== true)!
    const { container } = open(`/help/${article.slug}`)
    expect(await screen.findByRole('heading', { level: 1, name: article.title })).toBeTruthy()
    expect(await screen.findByRole('navigation', { name: HELP.article.toc })).toBeTruthy()
    expect(await faults(container)).toEqual([])
  })

  it('records whether the article helped', async () => {
    const article = ARTICLES.find((each) => each.flaky !== true)!
    open(`/help/${article.slug}`)
    await userEvent.click(await screen.findByRole('button', { name: HELP.article.helpful.yes }))
    expect(await screen.findByText(HELP.article.helpful.thanksYes)).toBeTruthy()
  })

  it('fails once, then loads on a retry', async () => {
    const article = ARTICLES.find((each) => each.flaky === true)!
    open(`/help/${article.slug}`)
    expect(await screen.findByText(HELP.article.failed.title)).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: HELP.article.failed.retry }))
    expect(await screen.findByRole('navigation', { name: HELP.article.toc })).toBeTruthy()
  })

  it('says so when the address names no article', async () => {
    open('/help/nothing-here')
    expect(
      (await screen.findAllByRole('heading', { name: HELP.article.missing.title })).length,
    ).toBeGreaterThan(0)
  })
})
