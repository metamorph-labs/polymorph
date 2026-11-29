import { describe, expect, it } from 'vitest'

import raw from '../data/data.json'
import index from './index.json'

/**
 * The picture set and the data file come from the same place and must agree: a scene with no
 * picture would draw an empty slide.
 */
describe('the picture set', () => {
  it('has one picture for each scene of each stay, in the data file’s order', () => {
    for (const stay of raw.stays) {
      const subjects = index.pictures
        .filter((picture) => picture.stayId === stay.id)
        .sort((a, b) => a.index - b.index)
        .map((picture) => picture.subject)
      expect(subjects, stay.id).toEqual(stay.scenes.map((scene) => scene.subject))
    }
  })

  it('says what each picture shows', () => {
    for (const picture of index.pictures) expect(picture.alt.length).toBeGreaterThan(10)
  })
})
