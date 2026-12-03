import { describe, expect, it } from 'vitest'

import { NOW, seed } from '../test/fixtures'
import {
  cleanTag,
  currentOf,
  EVERYTHING,
  find,
  freeName,
  isNarrowed,
  matchesText,
  nameFromFile,
  neighbours,
  pageOf,
  tagsOf,
  UNSORTED,
} from './library'

const pictures = seed().pictures

describe('the library', () => {
  it('shows live pictures newest first and keeps deleted ones apart', () => {
    const live = find(pictures, EVERYTHING)
    const deleted = find(pictures, { ...EVERYTHING, view: 'deleted' })
    expect(live.length + deleted.length).toBe(pictures.length)
    expect(deleted.length).toBeGreaterThan(0)
    expect(live.every((picture) => picture.deletedAt === null)).toBe(true)
    const times = live.map((picture) => picture.addedAt)
    expect(times).toEqual([...times].sort().reverse())
    expect(times.every((time) => time <= NOW)).toBe(true)
  })

  it('searches names, descriptions and tags, whatever the case or accent', () => {
    const lighthouse = pictures.find((picture) => picture.id === 'lighthouse-gull-point')
    expect(lighthouse).toBeDefined()
    if (lighthouse === undefined) return
    expect(matchesText(lighthouse, 'LIGHTHOUSE gull')).toBe(true)
    expect(matchesText(lighthouse, 'lighthouse zebra')).toBe(false)
    expect(matchesText({ ...lighthouse, name: 'Café floor' }, 'cafe')).toBe(true)
    expect(matchesText(lighthouse, '   ')).toBe(true)
  })

  it('narrows by starred, by album, by no album and by every tag asked for', () => {
    const starred = find(pictures, { ...EVERYTHING, view: 'starred' })
    expect(starred.length).toBeGreaterThan(0)
    expect(starred.every((picture) => picture.starred)).toBe(true)
    const loose = find(pictures, { ...EVERYTHING, album: UNSORTED })
    expect(loose.every((picture) => picture.albumId === null)).toBe(true)
    const album = pictures[0]?.albumId ?? null
    expect(find(pictures, { ...EVERYTHING, album }).every((held) => held.albumId === album)).toBe(
      true,
    )
    const tag = tagsOf(pictures)[0]?.tag ?? ''
    const tagged = find(pictures, { ...EVERYTHING, tags: [tag] })
    expect(tagged.length).toBe(tagsOf(pictures)[0]?.count)
    expect(isNarrowed({ ...EVERYTHING, tags: [tag] })).toBe(true)
    expect(isNarrowed(EVERYTHING)).toBe(false)
  })

  it('sorts by name and by size', () => {
    const names = find(pictures, { ...EVERYTHING, sort: 'name' }).map((picture) => picture.name)
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'en')))
    const sizes = find(pictures, { ...EVERYTHING, sort: 'largest' }).map(
      (picture) => currentOf(picture).bytes,
    )
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a))
  })

  it('cuts a list into pages and holds the page inside them', () => {
    const list = Array.from({ length: 50 }, (_, index) => index)
    expect(pageOf(list, 1, 24).items).toHaveLength(24)
    expect(pageOf(list, 3, 24)).toEqual({ items: [48, 49], page: 3, pageCount: 3 })
    expect(pageOf(list, 9, 24).page).toBe(3)
    expect(pageOf(list, Number.NaN, 24).page).toBe(1)
    expect(pageOf([], 1, 24)).toEqual({ items: [], page: 1, pageCount: 1 })
  })

  it('finds the pictures on each side of one', () => {
    const list = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
    expect(neighbours(list, 'a')).toEqual({ previous: null, next: { id: 'b' }, index: 0 })
    expect(neighbours(list, 'c').next).toBeNull()
    expect(neighbours(list, 'z').index).toBe(-1)
  })

  it('cleans a tag, frees a taken name and names a picture after its file', () => {
    expect(cleanTag('  #Low  Tide ')).toBe('low tide')
    expect(freeName('Quay', ['Quay', 'Quay (2)'])).toBe('Quay (3)')
    expect(freeName('Quay', [])).toBe('Quay')
    expect(nameFromFile('harbour_wall-02.jpeg')).toBe('harbour wall 02')
    expect(nameFromFile('.png')).toBe('.png')
  })
})
