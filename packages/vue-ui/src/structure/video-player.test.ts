import { h } from 'vue'

import { videoPlayerLaw } from '@polymorph/conformance/video-player'

import { mount } from '../mount'
import VideoPlayer from './VideoPlayer.vue'

/**
 * What a VideoPlayer does with a real video, in the Vue shell
 * (`design/components/video-player.md`, Behaviour), as
 * `@polymorph/conformance/video-player` states it for every web shell.
 */
videoPlayerLaw({
  shell: 'Vue',
  mount: (props) => mount(() => h(VideoPlayer, props)),
})
