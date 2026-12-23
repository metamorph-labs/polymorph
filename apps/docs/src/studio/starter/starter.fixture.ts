import { toFiles, type Canvas, type Project } from '@polymorph/project'

import canvas from './canvas.fixture.json'
import { loadStarter } from './starter'

/**
 * The starter's screens on a canvas of the tests' own: every frame at a place the tests know, and
 * one arrow. The starter's own canvas is laid out for a person who opens it, and it may change
 * without moving what the canvas and flow tests measure.
 */
export async function loadTestStarter(): Promise<Project> {
  return { ...(await loadStarter()), canvas: canvas as Canvas }
}

/** The same project as the files a session's `loadStarter` hands it. */
export const loadTestStarterFiles = async () => toFiles(await loadTestStarter())
