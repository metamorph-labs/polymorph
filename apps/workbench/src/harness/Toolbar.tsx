import {
  DENSITIES,
  MODE_PREFERENCES,
  MOTION_TEMPERAMENTS,
  setDensityDefault,
  setMode,
  setMotionTemperament,
  useMode,
  type Density,
  type ModePreference,
  type MotionTemperament,
} from '@polymorph/react'
import type { ReactNode } from 'react'

import { PALETTES, selectPalette, selectSystem, SYSTEMS } from '../themes'
import { navigate, useRoute } from './router'
import styles from './Toolbar.module.css'
import { useThemeAttributes } from './useThemeAttributes'

/**
 * The persistent scope switcher: system x palette x mode x density x motion temperament. The
 * theme runtime persists each to localStorage. Every control writes an attribute on `<html>` and
 * nothing else.
 *
 * There are two theme selects because a pairing is two decisions. The palette list shows every
 * palette, not only this system's, because cross-pairings are supported and the law suite
 * resolves the whole product. `selectSystem` in `../themes` decides which palette a system change
 * selects.
 */

/**
 * Every area of the workbench, the overview first. Every item here is an existing route, so no
 * nav item leads to a 404. Studio, where a designer makes a system, and the members' galleries
 * are on the docs site (`apps/docs`).
 */
const ROUTES = [
  { path: '/', label: 'Overview' },
  { path: '/composer', label: 'Composer' },
  { path: '/pages', label: 'Pages' },
  { path: '/moodboard', label: 'Mood board' },
  { path: '/tokens', label: 'Tokens' },
]

export function Toolbar() {
  const attributes = useThemeAttributes()
  // The mode preference (which may be `system`) is not an attribute, so the toolbar reads it from
  // the runtime, which also reports a choice made in a ModeSwitch or a Relay menu. The resolved
  // mode comes from the attribute subscription.
  const { preference: modePreference } = useMode()
  const route = useRoute()

  return (
    <header className={styles.toolbar}>
      <nav className={styles.nav} aria-label="Workbench sections">
        {ROUTES.map(({ path, label }) => (
          <button
            key={path}
            type="button"
            className={styles.navLink}
            aria-current={path === route ? 'page' : undefined}
            onClick={() => navigate(path)}
          >
            {label}
          </button>
        ))}
      </nav>

      <div className={styles.controls}>
        <Field label="System">
          <select
            className={styles.select}
            value={attributes.system}
            onChange={(event) => selectSystem(event.target.value)}
          >
            {SYSTEMS.map((system) => (
              <option key={system.name} value={system.name}>
                {system.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Palette">
          <select
            className={styles.select}
            value={attributes.palette}
            onChange={(event) => selectPalette(attributes.system, event.target.value)}
          >
            {PALETTES.map((palette) => (
              <option key={palette.name} value={palette.name}>
                {palette.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Mode">
          <select
            className={styles.select}
            value={modePreference}
            onChange={(event) => setMode(event.target.value as ModePreference)}
          >
            {MODE_PREFERENCES.map((preference) => (
              <option key={preference} value={preference}>
                {preference === 'system' ? `system (${attributes.mode})` : preference}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Density">
          <select
            className={styles.select}
            value={attributes.density ?? ''}
            onChange={(event) => setDensityDefault((event.target.value || null) as Density | null)}
          >
            <option value="">theme default</option>
            {DENSITIES.map((density) => (
              <option key={density} value={density}>
                {density}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Motion">
          <select
            className={styles.select}
            value={attributes.motion ?? ''}
            onChange={(event) =>
              setMotionTemperament((event.target.value || null) as MotionTemperament | null)
            }
          >
            <option value="">theme default</option>
            {MOTION_TEMPERAMENTS.map((temperament) => (
              <option key={temperament} value={temperament}>
                {temperament}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </header>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      {children}
    </label>
  )
}
