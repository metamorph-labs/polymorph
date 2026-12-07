import { videoPlayerLaw } from '@polymorph/conformance/video-player'

import { render } from '../mount'
import VideoPlayer from './VideoPlayer.svelte'

/**
 * What a VideoPlayer does with a real video, in the Svelte shell
 * (`design/components/video-player.md`, Behaviour), as
 * `@polymorph/conformance/video-player` states it for every web shell.
 */
videoPlayerLaw({
  shell: 'Svelte',
  mount: (props) => render(VideoPlayer, props),
})
