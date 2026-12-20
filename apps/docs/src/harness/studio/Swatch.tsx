import styles from './swatch.module.css'

/**
 * A patch of a colour a project's pairing resolves, drawn beside the value's text, which says the
 * colour to a screen reader. Harness, because no member draws a colour it is given.
 */
export function Swatch({ color }: { color: string }) {
  return <span className={styles.swatch} style={{ background: color }} aria-hidden="true" />
}
