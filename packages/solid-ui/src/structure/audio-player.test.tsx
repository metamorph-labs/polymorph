import { createStore } from 'solid-js/store'

import { audioPlayerLaw } from '@polymorph/conformance/audio-player'

import { mount } from '../mount'
import AudioPlayer from './AudioPlayer'

/**
 * What an AudioPlayer does with a real recording, in the Solid shell
 * (`design/components/audio-player.md`, Behaviour), as
 * `@polymorph/conformance/audio-player` states it for every web shell.
 */
audioPlayerLaw({
  shell: 'Solid',
  async mount(props) {
    // A store, so every prop the law sets again reaches the player in one update.
    const [held, setHeld] = createStore({ ...props })
    await mount(() => <AudioPlayer {...held} />)
    return {
      set(next) {
        setHeld(next)
      },
    }
  },
})
