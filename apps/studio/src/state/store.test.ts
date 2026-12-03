import { describe, expect, it } from 'vitest'

import { CHECKLIST } from '../data/types'
import { currentOf } from '../logic/library'
import { NOW, seed } from '../test/fixtures'
import {
  blobIdsOf,
  fromSeed,
  livePictures,
  picturesIn,
  preferencesOf,
  reduce,
  snapshotOf,
  storedBytes,
  type StudioState,
} from './store'

const start = (): StudioState => reduce(fromSeed(seed()), { type: 'signIn', personId: 'mara' })

describe('the seed', () => {
  const state = start()

  it('holds a team of five, a dozen albums, a dozen episodes and forty pictures or more', () => {
    expect(state.people).toHaveLength(5)
    expect(state.albums).toHaveLength(12)
    expect(state.episodes).toHaveLength(12)
    expect(state.pictures.length).toBeGreaterThanOrEqual(40)
    expect(new Set(state.episodes.map((episode) => episode.state))).toEqual(
      new Set(['draft', 'scheduled', 'published']),
    )
  })

  it('points every album, cover, host and author at something that exists', () => {
    const people = new Set(state.people.map((person) => person.id))
    const albums = new Set(state.albums.map((album) => album.id))
    const pictures = new Set(state.pictures.map((picture) => picture.id))
    for (const picture of state.pictures) {
      expect(picture.albumId === null || albums.has(picture.albumId), picture.id).toBe(true)
      expect(people.has(picture.addedBy), picture.id).toBe(true)
      expect(picture.versions.length).toBeGreaterThan(0)
    }
    for (const album of state.albums) {
      expect(album.coverId === null || pictures.has(album.coverId), album.id).toBe(true)
    }
    for (const episode of state.episodes) {
      expect(people.has(episode.hostId), episode.id).toBe(true)
      expect(episode.coverId === null || pictures.has(episode.coverId), episode.id).toBe(true)
      expect(episode.done.every((step) => CHECKLIST.includes(step))).toBe(true)
      if (episode.state === 'scheduled') expect((episode.publishAt ?? '') > NOW).toBe(true)
      if (episode.state === 'published') expect((episode.publishedAt ?? 'z') <= NOW).toBe(true)
    }
  })

  it('has an album with no pictures, and keeps no added files', () => {
    expect(state.albums.some((album) => picturesIn(state, album.id).length === 0)).toBe(true)
    expect(storedBytes(state)).toBe(0)
    expect(blobIdsOf(state.pictures)).toEqual([])
  })
})

describe('the studio', () => {
  it('stars, tags and moves pictures together', () => {
    const [a, b] = livePictures(start())
    if (a === undefined || b === undefined) throw new Error('the seed has no pictures')
    let state = reduce(start(), { type: 'star', ids: [a.id, b.id], starred: true })
    state = reduce(state, { type: 'tag', ids: [a.id, b.id], add: ['proof'], remove: [] })
    state = reduce(state, { type: 'tag', ids: [a.id], add: ['proof'], remove: [] })
    state = reduce(state, { type: 'move', ids: [a.id, b.id], albumId: null, at: NOW })
    for (const id of [a.id, b.id]) {
      const held = state.pictures.find((picture) => picture.id === id)
      expect(held?.starred).toBe(true)
      expect(held?.tags.filter((tag) => tag === 'proof')).toHaveLength(1)
      expect(held?.albumId).toBeNull()
    }
    expect(state.activity[0]?.verb).toBe('moved')
    expect(state.activity[0]?.subject).toBe('2 pictures')
  })

  it('deletes to Recently deleted, takes the picture off its album’s cover, and puts it all back', () => {
    const before = start()
    const album = before.albums.find((held) => held.coverId !== null)
    if (album?.coverId == null) throw new Error('the seed has no cover')
    const snapshot = snapshotOf(before)
    const after = reduce(before, { type: 'trash', ids: [album.coverId], at: NOW })
    expect(livePictures(after)).toHaveLength(livePictures(before).length - 1)
    expect(after.albums.find((held) => held.id === album.id)?.coverId).toBeNull()
    const undone = reduce(after, { type: 'put', snapshot })
    expect(undone.pictures).toBe(before.pictures)
    expect(undone.albums).toBe(before.albums)
    const restored = reduce(after, { type: 'restore', ids: [album.coverId], at: NOW })
    expect(livePictures(restored)).toHaveLength(livePictures(before).length)
  })

  it('deletes for good and takes the picture off an episode’s cover', () => {
    const before = start()
    const cover = before.episodes.find((episode) => episode.coverId !== null)?.coverId
    if (cover == null) throw new Error('the seed has no episode cover')
    const after = reduce(before, { type: 'purge', ids: [cover] })
    expect(after.pictures.some((picture) => picture.id === cover)).toBe(false)
    expect(after.episodes.some((episode) => episode.coverId === cover)).toBe(false)
  })

  it('adds a version, and restores an older one as a new version', () => {
    const before = start()
    const picture = livePictures(before)[0]
    if (picture === undefined) throw new Error('the seed has no pictures')
    const first = currentOf(picture)
    const edited = reduce(before, {
      type: 'addVersion',
      id: picture.id,
      version: { ...first, id: 'v-new', width: 10, height: 10, at: NOW, note: 'Cropped' },
    })
    const held = edited.pictures.find((each) => each.id === picture.id)
    expect(held === undefined ? '' : currentOf(held).id).toBe('v-new')
    const restored = reduce(edited, {
      type: 'restoreVersion',
      id: picture.id,
      versionId: first.id,
      newId: 'v-back',
      at: NOW,
    })
    const back = restored.pictures.find((each) => each.id === picture.id)
    expect(back?.versions).toHaveLength(picture.versions.length + 2)
    expect(back === undefined ? 0 : currentOf(back).width).toBe(first.width)
    expect(back === undefined ? '' : currentOf(back).id).toBe('v-back')
  })

  it('deleting an album leaves its pictures in the library', () => {
    const before = start()
    const album = before.albums.find((held) => picturesIn(before, held.id).length > 0)
    if (album === undefined) throw new Error('the seed has no filled album')
    const count = picturesIn(before, album.id).length
    const after = reduce(before, { type: 'deleteAlbum', id: album.id })
    expect(after.albums).toHaveLength(before.albums.length - 1)
    expect(livePictures(after)).toHaveLength(livePictures(before).length)
    expect(livePictures(after).filter((picture) => picture.albumId === null).length).toBe(
      livePictures(before).filter((picture) => picture.albumId === null).length + count,
    )
  })

  it('changes an episode, stamps it and logs the act', () => {
    const before = start()
    const after = reduce(before, {
      type: 'patchEpisode',
      id: 'low-tide-treasures',
      patch: { state: 'scheduled', publishAt: '2026-03-06T07:00:00.000Z' },
      at: NOW,
      log: 'scheduled',
    })
    const episode = after.episodes.find((held) => held.id === 'low-tide-treasures')
    expect(episode?.state).toBe('scheduled')
    expect(episode?.updatedAt).toBe(NOW)
    expect(after.activity[0]).toMatchObject({ verb: 'scheduled', by: 'mara' })
    expect(reduce(before, { type: 'patchEpisode', id: 'nope', patch: {}, at: NOW })).toBe(before)
  })

  it('keeps each person’s preferences apart, and a reset keeps who is signed in', () => {
    let state = reduce(start(), { type: 'preferences', patch: { pageSize: 12 } })
    expect(preferencesOf(state).pageSize).toBe(12)
    state = reduce(state, { type: 'signIn', personId: 'jun' })
    expect(preferencesOf(state).pageSize).toBe(24)
    state = reduce(state, { type: 'trash', ids: [livePictures(state)[0]?.id ?? ''], at: NOW })
    const reset = reduce(state, { type: 'reset', seed: seed() })
    expect(reset.me).toBe('jun')
    expect(reset.pictures).toBe(seed().pictures)
    expect(reset.loaded).toBe(true)
  })

  it('remembers a seeded failure once it has been retried', () => {
    const state = reduce(reduce(start(), { type: 'retried', id: 'fog-signal' }), {
      type: 'retried',
      id: 'fog-signal',
    })
    expect(state.retried).toEqual(['fog-signal'])
  })
})
