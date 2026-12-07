import { videoPlayerLaw } from '@polymorph/conformance/video-player'

import { mountElement } from '../mount'
import './VideoPlayer'

/**
 * What a VideoPlayer does with a real video, as
 * `@polymorph/conformance/video-player` states it for every shell.
 * The element is made with the law's props, as a page's script makes one.
 */
videoPlayerLaw({
  shell: 'Elements',
  mount: (props) => mountElement('poly-video-player', props),
})
