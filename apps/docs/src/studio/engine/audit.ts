import {
  auditCoherence,
  auditGlassPairings,
  auditGradientPairings,
  auditPairings,
  coherenceMessage,
  composeTheme,
  emitThemeCSS,
  GLASS_SURFACE_MIX,
  gradientPairingId,
  MODES,
  pairingId,
  pairingMeasure,
  resolveTheme,
  systemSchema,
  textPairingMeasure,
  type Palette,
  type ResolvedTheme,
  type System,
} from '@polymorph/engine'
import type { RegistryComponent } from '@polymorph/registry'
import { auditExceptions } from '@polymorph/registry/exceptions'

import type { Audit } from './protocol'

/**
 * The theme laws' verdict on a system and a palette: the checks the workbench's studio runs on
 * every change of a draft (`apps/workbench/src/studio/draft.ts`, `deriveDraft`), in the same
 * order and with the same wording.
 *
 *  - `resolveTheme`, which throws when the contrast law runs out of room, so a pair it refuses has
 *    no theme and no sheet.
 *  - `auditCoherence`, over the derived tokens: axes that are each valid and contradict each
 *    other.
 *  - The system's schema, whose refinements (a radius ladder that is not monotone) a save would
 *    refuse.
 *  - The exceptions law's registry half: a member that does not exist, or a class token it does
 *    not read.
 *  - Every contrast pairing, the gradient's text pairings and, on a glass system, the pane over
 *    its worst backdrops, in both modes, each stated in the measure its floor is.
 */
export function auditPair(
  system: System,
  palette: Palette,
  components: readonly RegistryComponent[],
): Audit {
  let theme: ResolvedTheme
  try {
    theme = resolveTheme(composeTheme(system, palette))
  } catch (error) {
    return {
      lawful: false,
      faults: [error instanceof Error ? error.message : String(error)],
      checked: 0,
      css: null,
    }
  }

  const faults = auditCoherence(theme.axes, theme.tokens).map(coherenceMessage)
  let checked = 0

  const parsed = systemSchema.safeParse(system)
  if (!parsed.success) {
    for (const issue of parsed.error.issues)
      faults.push(`${issue.path.join('.')}: ${issue.message}`)
  }

  faults.push(...auditExceptions(components, system.overrides?.exceptions ?? []))

  for (const mode of MODES) {
    for (const result of auditPairings(theme.color[mode])) {
      checked += 1
      if (result.passes) continue
      faults.push(
        `${theme.name} (${mode}): ${pairingId(result.pairing)} reached ` +
          `${pairingMeasure(result.pairing, result)}.`,
      )
    }

    for (const result of auditGradientPairings(theme.color[mode], theme.gradient[mode])) {
      checked += 1
      if (result.passes) continue
      faults.push(
        `${theme.name} (${mode}): ${gradientPairingId(result.pairing)} reached ` +
          `${textPairingMeasure(result.pairing, result, `at its '${result.worstStop}' stop`)}.`,
      )
    }

    if (theme.axes.depth === 'glass') {
      for (const result of auditGlassPairings(theme.color[mode], GLASS_SURFACE_MIX[mode])) {
        checked += 1
        if (result.passes) continue
        faults.push(
          `${theme.name} (${mode}, pane over ${result.extreme}): ` +
            `${pairingId(result.pairing)} reached ${textPairingMeasure(result.pairing, result)}.`,
        )
      }
    }
  }

  return { lawful: faults.length === 0, faults, checked, css: emitThemeCSS(theme) }
}
