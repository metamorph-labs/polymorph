import styles from './announcer.module.css'

/**
 * A live region a screen reader reads and nobody sees: what Studio says as a designer picks up,
 * moves and drops an element by keyboard. Each saying has a key, and the words are drawn as a new
 * element for a new key, so the same words said twice are said twice.
 *
 * Harness, because hiding the region takes a stylesheet, as the site's `RouteAnnouncer` does.
 */
export interface AnnouncerProps {
  saying: { key: number; words: string }
}

export function Announcer({ saying }: AnnouncerProps) {
  return (
    <div className={styles.region} role="status" aria-live="polite" aria-atomic="true">
      {saying.words === '' ? null : <span key={saying.key}>{saying.words}</span>}
    </div>
  )
}
