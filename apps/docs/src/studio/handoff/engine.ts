import { REGISTRY } from '../../registry'
import { startStudioEngine, type StudioEngine } from '../engine/client'

/**
 * The engine the handoff emits code in: one worker for the page, started the first time the
 * Handoff panel shows code and kept while the page is open, so the code writers it loads are
 * loaded once.
 */
let shared: StudioEngine | null = null

export function handoffEngine(): StudioEngine {
  shared ??= startStudioEngine(REGISTRY)
  return shared
}
