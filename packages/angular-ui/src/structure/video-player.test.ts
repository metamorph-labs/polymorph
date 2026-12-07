import type { OutputEmitterRef } from '@angular/core'

import { videoPlayerLaw } from '@polymorph/conformance/video-player'

import { mountComponent } from '../mount'
import { VideoPlayer } from './VideoPlayer'

/**
 * What a VideoPlayer does with a real video, in the Angular shell
 * (`design/components/video-player.md`, Behaviour), as
 * `@polymorph/conformance/video-player` states it for every web shell. The
 * law's handlers are the component's outputs, so the test subscribes to them.
 */
videoPlayerLaw({
  shell: 'Angular',
  async mount({ onPlay, onEnded, onPositionChange, ...inputs }) {
    const { ref } = await mountComponent(VideoPlayer, { ...inputs })
    const player = ref.instance as {
      onPlay: OutputEmitterRef<void>
      onEnded: OutputEmitterRef<void>
      onPositionChange: OutputEmitterRef<number>
    }
    if (onPlay !== undefined) player.onPlay.subscribe(onPlay)
    if (onEnded !== undefined) player.onEnded.subscribe(onEnded)
    if (onPositionChange !== undefined) player.onPositionChange.subscribe(onPositionChange)
  },
})
