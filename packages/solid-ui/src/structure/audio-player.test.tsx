import { createSignal } from 'solid-js'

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
    const [position, setPosition] = createSignal(props.position)
    await mount(() => <AudioPlayer {...props} position={position()} />)
    return {
      set(next) {
        if ('position' in next) setPosition(next.position)
      },
    }
  },
})
