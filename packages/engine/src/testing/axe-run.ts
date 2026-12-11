import axe from 'axe-core'

/**
 * The one module of the engine that imports `axe-core`, an optional peer. `accessibilityFaults`
 * imports this module only when a test calls it, so a project without `axe-core` installed loads
 * the rest of `@polymorph/engine/testing` and never this.
 */
export function runAxe(
  target: Element,
  rules: Record<string, { enabled: boolean }>,
): Promise<{ violations: { id: string; help: string; nodes: { html: string }[] }[] }> {
  return axe.run(target, { rules })
}
