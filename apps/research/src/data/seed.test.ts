import { describe, expect, it } from 'vitest'

import { thread } from '../logic/tree'
import { wordCount } from '../logic/text'
import { seed } from '../test/fixtures'

describe('the seed', () => {
  const held = seed()

  it('has three projects, twenty sources and twelve conversations', () => {
    expect(held.projects).toHaveLength(3)
    expect(held.sources).toHaveLength(20)
    expect(held.conversations).toHaveLength(12)
    for (const project of held.projects) {
      expect(
        held.sources.filter(({ projectId }) => projectId === project.id).length,
      ).toBeGreaterThan(5)
      expect(
        held.conversations.filter(({ projectId }) => projectId === project.id).length,
      ).toBeGreaterThan(1)
    }
  })

  it('gives every source text worth reading', () => {
    for (const source of held.sources) {
      expect(source.paragraphs.length, source.id).toBeGreaterThanOrEqual(4)
      expect(wordCount(source.paragraphs.join(' ')), source.id).toBeGreaterThan(150)
    }
  })

  it('has conversations of varied length, one of them long', () => {
    const lengths = held.conversations.map((conversation) => thread(conversation).length)
    expect(Math.min(...lengths)).toBeLessThanOrEqual(2)
    expect(Math.max(...lengths)).toBeGreaterThanOrEqual(40)
  })

  it('has an artifact of every kind, and several with more than one version', () => {
    for (const kind of ['document', 'code', 'table', 'chart', 'screen']) {
      expect(
        held.artifacts.some((artifact) => artifact.kind === kind),
        kind,
      ).toBe(true)
    }
    expect(
      held.artifacts.filter(({ versions }) => versions.length > 1).length,
    ).toBeGreaterThanOrEqual(5)
    expect(held.artifacts.some(({ versions }) => versions.length >= 3)).toBe(true)
  })

  it('cites only passages that exist, and numbers no mark past its sources', () => {
    for (const conversation of held.conversations) {
      for (const message of conversation.messages) {
        for (const cite of message.cites) {
          const source = held.sources.find(({ id }) => id === cite.sourceId)
          expect(source?.paragraphs[cite.paragraph], `${message.id} ${cite.sourceId}`).toBeDefined()
        }
        for (const part of message.parts) {
          if (part.type !== 'text') continue
          for (const mark of part.text.matchAll(/\[(\d+)\]/g)) {
            expect(Number(mark[1]), message.id).toBeLessThanOrEqual(message.cites.length)
          }
        }
      }
    }
  })

  it('leaves nothing streaming, one reply failed and one approval refused', () => {
    const all = held.conversations.flatMap(({ messages }) => messages)
    expect(all.some(({ status }) => status === 'streaming' || status === 'waiting')).toBe(false)
    expect(all.filter(({ status }) => status === 'error')).toHaveLength(1)
    const approvals = all.flatMap(({ parts }) => parts).filter((part) => part.type === 'approval')
    expect(approvals.some((part) => part.type === 'approval' && part.decision === 'denied')).toBe(
      true,
    )
    expect(approvals.some((part) => part.type === 'approval' && part.decision === 'approved')).toBe(
      true,
    )
    expect(held.artifacts.some(({ versions }) => versions.some(({ streaming }) => streaming))).toBe(
      false,
    )
  })

  it('every artifact a reply names exists at that version', () => {
    for (const conversation of held.conversations) {
      for (const message of conversation.messages) {
        for (const part of message.parts) {
          if (part.type !== 'artifact') continue
          const artifact = held.artifacts.find(({ id }) => id === part.artifactId)
          expect(
            artifact?.versions.some(({ number }) => number === part.version),
            message.id,
          ).toBe(true)
        }
      }
    }
  })
})
