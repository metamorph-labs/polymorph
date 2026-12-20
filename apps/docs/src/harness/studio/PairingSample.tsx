import type { ReactNode } from 'react'

import styles from './pairing-sample.module.css'

/**
 * A sample of a pairing that is not Studio's own: a few members drawn in a system and a palette
 * the designer is making, beside the controls that change them. Harness, because the sample is a
 * theme scope and paints its pairing's page, and no member does either.
 *
 * The sample is a picture. It is inert, so its controls take no focus and no press, and it is
 * hidden from assistive technology. The panel says in words what each sample shows.
 */
export interface PairingSampleProps {
  /** The attributes that name the pairing (`data-system`, `data-palette`), whose stylesheet is installed. */
  attributes: Readonly<Record<string, string>>
  mode: 'light' | 'dark'
  children: ReactNode
}

export function PairingSample({ attributes, mode, children }: PairingSampleProps) {
  return (
    <div className={styles.sample} {...attributes} data-mode={mode} inert aria-hidden="true">
      {children}
    </div>
  )
}
