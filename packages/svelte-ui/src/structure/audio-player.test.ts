import { tick } from 'svelte'

import { audioPlayerLaw } from '@polymorph/conformance/audio-player'

import { render } from '../mount'
import { live } from '../testing/live.svelte'
import AudioPlayer from './AudioPlayer.svelte'

/**
 * What an AudioPlayer does with a real recording, in the Svelte shell
 * (`design/components/audio-player.md`, Behaviour), as
 * `@polymorph/conformance/audio-player` states it for every web shell.
 */
audioPlayerLaw({
  shell: 'Svelte',
  async mount(props) {
    const held = live({ ...props, position: props.position })
    await render(AudioPlayer, held)
    return {
      set(next) {
        Object.assign(held, next)
        return tick()
      },
    }
  },
})
