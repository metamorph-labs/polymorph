import type { ComponentStates } from '@polymorph/react'
import { Heading } from '@polymorph/react-ui'

import styles from './gallery.module.css'

/**
 * One member's states fixture drawn whole: every entry in declaration order, each under its name.
 * The specimen document draws it for an address that names a gallery and no entry
 * (`/frame.html?component=<member>`), and the layout scan (`scripts/layout.mjs`) measures every
 * member's states this way, at a phone's width and a desktop's.
 *
 * Harness, because the page around the entries is a frame for measuring them and no screen: its
 * width is capped as a wide page caps its content, each entry sits in a bordered section, and a
 * fixture whose root is a row of controls side by side wraps at a phone's width (`.entry`). A
 * fixture copies its spec's States table exactly and may not change, so the wrap belongs here.
 */
export function Gallery({ states }: { states: ComponentStates }) {
  return (
    <div className={styles.page}>
      <h1 className={styles.title}>{states.component}</h1>
      {states.entries.map((entry) => (
        <section key={entry.name} className={styles.section}>
          <Heading>{entry.name}</Heading>
          <div className={styles.entry}>{entry.render()}</div>
        </section>
      ))}
    </div>
  )
}
