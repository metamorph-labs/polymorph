import { chartBoxLaw } from '@polymorph/conformance/chart-box'
import { radarChartReadingLaw } from '@polymorph/conformance/chart-reading'

import { mountElement } from '../mount'
import './RadarChart'
import { elementsAdapter } from '../conformance/elements'
import { states } from './radar-chart.states'

/**
 * RadarChart as an element: its reading position and the keys that move it,
 * as `@polymorph/conformance/chart-reading` states them for every web shell.
 * The element is made with the law's props, as a page's script makes one.
 */
radarChartReadingLaw({
  shell: 'Elements',
  mount: (props) => mountElement('poly-radar-chart', props),
})

/*
 * No part of a state is drawn past the chart's inline edges, and every axis name is inside the
 * plot on both axes (`@polymorph/conformance/chart-box`).
 */
chartBoxLaw({
  shell: 'Elements',
  member: 'RadarChart',
  entries: states.entries,
  adapter: elementsAdapter,
  textInPlot: true,
})
