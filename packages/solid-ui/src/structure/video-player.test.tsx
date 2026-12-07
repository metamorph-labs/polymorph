import { videoPlayerLaw } from '@polymorph/conformance/video-player'

import { mount } from '../mount'
import VideoPlayer from './VideoPlayer'

/**
 * What a VideoPlayer does with a real video, in the Solid shell
 * (`design/components/video-player.md`, Behaviour), as
 * `@polymorph/conformance/video-player` states it for every web shell.
 */
videoPlayerLaw({
  shell: 'Solid',
  mount: (props) => mount(() => <VideoPlayer {...props} />),
})
