import type { ComponentStates } from '@polymorph/react'
import { Heading } from '@polymorph/react-ui'

import styles from './gallery.module.css'

/**
 * One member's states fixture drawn whole: every entry in declaration order, each under its name.
 * The specimen document draws it for an address that names a gallery and no entry
 * (`/frame.html?component=<member>`), and the layout scan (`scripts/layout.mjs`) measures every
 * member's states this way, at a phone's width and a desktop's. Studio's system sheet draws it
 * too, under a design project's look, with some of the entries and no title of its own, because
 * the sheet names the member beside the frame.
 *
 * Harness, because the page around the entries is a frame for measuring them and no screen: its
 * width is capped as a wide page caps its content, each entry sits in a bordered section, and a
 * fixture whose root is a row of controls side by side wraps at a phone's width (`.entry`). A
 * fixture copies its spec's States table exactly and may not change, so the wrap belongs here.
 */
export function Gallery({
  states,
  only,
  untitled = false,
}: {
  states: ComponentStates
  /** The entries to draw, by their place in the fixture. Every entry when absent. */
  only?: readonly number[]
  /** Leaves out the member's name over the entries. */
  untitled?: boolean
}) {
  const entries = states.entries
    .map((entry, index) => ({ entry, index }))
    .filter(({ index }) => only === undefined || only.includes(index))
  return (
    <div className={styles.page}>
      {untitled ? null : <h1 className={styles.title}>{states.component}</h1>}
      {entries.map(({ entry, index }) => (
        <section key={`${String(index)}:${entry.name}`} className={styles.section}>
          <Heading>{entry.name}</Heading>
          <div className={styles.entry}>{entry.render()}</div>
        </section>
      ))}
    </div>
  )
}
