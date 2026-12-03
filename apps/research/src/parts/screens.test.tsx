import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { PLAYBOOKS } from '../data/playbooks'
import type { Artifact, Version } from '../data/types'
import { revise } from '../logic/engine/revise'
import { CHAT } from '../words'

import { LiveScreen } from './ArtifactViews'

afterEach(cleanup)

const first = (text: string): Version => ({
  number: 1,
  text,
  meta: {},
  by: 'assistant',
  note: 'First version',
  at: '2026-11-30T09:00:00.000Z',
})

describe('the screens the scripted assistant writes', () => {
  for (const playbook of PLAYBOOKS) {
    it(`draws every part of "${playbook.screen.title}", and of each change to it`, async () => {
      let version = first(`${JSON.stringify(playbook.screen.spec, null, 2)}\n`)
      const artifact: Artifact = {
        id: 'art-test',
        projectId: playbook.projectId,
        conversationId: 'c-test',
        kind: 'screen',
        title: playbook.screen.title,
        versions: [version],
      }
      const texts = [version.text]
      for (const ask of CHAT.followUps.screen) {
        const next = revise(artifact, version, ask, playbook)
        expect(next, ask).not.toBeNull()
        if (next === null) continue
        version = { ...version, number: version.number + 1, text: next.text, meta: next.meta }
        texts.push(version.text)
      }
      for (const [index, text] of texts.entries()) {
        const { unmount } = render(
          <LiveScreen artifact={artifact} version={{ ...version, number: index + 1, text }} />,
        )
        expect(await screen.findAllByRole('button')).not.toHaveLength(0)
        expect(screen.queryByRole('alert')?.textContent ?? '').toBe('')
        unmount()
      }
    })
  }
})
