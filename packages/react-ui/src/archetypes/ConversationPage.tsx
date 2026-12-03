'use client'

import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'

import { memberAttr } from '@polymorph/react'

import { Button } from '../controls/Button'
import { SplitPane } from '../layout/SplitPane'
import { Drawer } from '../overlays/Drawer'
import { PageHeader } from '../structure/PageHeader'
import styles from '@polymorph/recipes/archetypes/conversation-page.module.css'

/**
 * The conversation screen, with a thread above a composer
 * (`design/archetypes/conversation-page.md`). It fills the shell's content
 * region. The artifact pane sits beside the thread at wide widths and in a
 * Drawer at narrow ones.
 *
 * The archetype exists because the thread's scroll region needs a box, and
 * application code cannot draw one. A ChatThread is `block-size: 100%` of its
 * container, and a composer pinned under the page scroller scrolls away. Only
 * a page that owns the geometry can lawfully give the thread the space above
 * the composer while the composer stays in place. That is the one decision
 * this file makes. The header comes from PageHeader (as does the page's
 * `<h1>`), the split from SplitPane, and the drawer from Drawer.
 *
 * The page's own width decides where the aside goes, not the window's
 * (container-first, `docs/layout.md`). Above `48rem` it sits beside the
 * thread, where two columns can each hold a reading measure. Below it, it sits
 * in a Drawer opened from a header control, because two columns would be too
 * narrow. The content is never dropped. A narrow page changes the
 * arrangement, not the artifact.
 *
 * The body is always the SplitPane, and the aside is its end pane only while
 * it sits beside the thread. Otherwise the split draws the conversation alone.
 * The conversation is therefore the same element in every arrangement, so
 * the composer's draft and focus and the thread's scroll stay when the aside
 * comes, goes or moves into the drawer.
 *
 * Below the breakpoint, an aside that arrives after the page is drawn opens
 * its drawer, and one the page is drawn with waits behind its toggle.
 *
 * It owns the `--pm-page-*` scope on its root, like every page archetype.
 */

/**
 * `aside` and `asideLabel` are paired at the type level (Card's `href`/`label`
 * precedent). An aside without a name cannot be expressed, because the split's
 * separator and the drawer's title both need one and neither has a lawful
 * default.
 */
export type ConversationPageProps = {
  title: string
  description?: string
  /** Vocabulary controls with at most one primary, joined by the aside's toggle below the breakpoint. */
  actions?: ReactNode
  /** A ChatThread. */
  thread: ReactNode
  /** A PromptInput. */
  composer: ReactNode
  /** The way back's name, handed to the PageHeader, which draws it with `onBack`. */
  backLabel?: string
  /** Returns to where the page was reached from, drawn with `backLabel`. */
  onBack?: () => void
  /**
   * The thread's share of the split, 0–1, when the page is drawn: SplitPane's
   * `defaultRatio`. Default `0.58`. A product that remembers where a person
   * left the split passes the share `onCommit` last gave it. The split is
   * drawn once for the page's life, so it keeps where a person leaves it while
   * the aside comes and goes.
   */
  defaultRatio?: number
  /**
   * Called with the thread's share when a person lets go of the separator and
   * after each key that moves it: SplitPane's `onCommit`, so a product can
   * keep the split across a reload.
   */
  onCommit?: (ratio: number) => void
} & (
  | { aside?: undefined; asideLabel?: undefined }
  | {
      /** An ArtifactPane, beside the thread at wide widths and in a Drawer below the breakpoint. */
      aside: ReactNode
      /** The aside's name, used for the separator, the drawer's title and the toggle's label. */
      asideLabel: string
    }
)

/**
 * The page's breakpoint in rem. It is a rem literal because a breakpoint is
 * geometry, not theme (`docs/layout.md`). Below it the page is one column. The
 * page measures itself, because React needs to know which arrangement to
 * render, and a container query cannot report that.
 */
const ONE_COLUMN_BELOW_REM = 48

/** The thread's share of the split, as SplitPane's `defaultRatio`, unless the page is given one. */
const THREAD_RATIO = 0.58

/** The minimum widths of the two panes in px, set by their content (`split-pane.md`). */
const THREAD_MIN_PX = 320
const ASIDE_MIN_PX = 280

export function ConversationPage({
  title,
  description,
  actions,
  thread,
  composer,
  aside,
  asideLabel,
  backLabel,
  onBack,
  defaultRatio = THREAD_RATIO,
  onCommit,
}: ConversationPageProps) {
  const root = useRef<HTMLDivElement>(null)
  const [narrow, setNarrow] = useState(false)
  const [asideOpen, setAsideOpen] = useState(false)

  // A layout effect, so the first paint already has the right arrangement.
  // Measuring after paint would show the split for one frame on a phone and
  // then switch. The reader would see the jump, and the phone screenshot lane
  // would capture it.
  useLayoutEffect(() => {
    const node = root.current
    if (node === null || typeof ResizeObserver === 'undefined') return
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
    const measure = () => {
      const next = node.getBoundingClientRect().width < ONE_COLUMN_BELOW_REM * rem
      setNarrow(next)
      // The drawer's open state belongs to the narrow arrangement. Widening
      // unmounts the drawer without closing it, and narrowing again must not
      // show it open when nobody pressed anything.
      if (!next) setAsideOpen(false)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const withAside = aside !== undefined

  // An aside that arrives after the page is drawn, below the breakpoint, opens its drawer: the
  // toggle joining the header is all the reader would otherwise see of it. An aside the page is
  // drawn with stays behind its toggle until a person presses it.
  const hadAside = useRef(withAside)
  useLayoutEffect(() => {
    if (withAside && !hadAside.current && narrow) setAsideOpen(true)
    hadAside.current = withAside
  }, [withAside, narrow])

  return (
    <div
      ref={root}
      className={styles.page}
      data-aside={withAside ? (narrow ? 'drawer' : 'split') : undefined}
      {...memberAttr('ConversationPage')}
    >
      <PageHeader
        title={title}
        backLabel={backLabel}
        onBack={onBack}
        description={description}
        actions={
          withAside && narrow ? (
            <>
              {actions}
              {/* The aside's toggle below the breakpoint. It is outline, never
                  solid, because the page's solid button is the app's own action. */}
              <Button
                variant="outline"
                tone="neutral"
                size="sm"
                icon="artifact"
                label={asideLabel}
                onClick={() => setAsideOpen(true)}
              />
            </>
          ) : (
            actions
          )
        }
      />

      <div className={styles.body}>
        <SplitPane
          label={asideLabel ?? ''}
          start={
            <div className={styles.conversation}>
              <div className={styles.thread}>{thread}</div>
              <div className={styles.composer}>{composer}</div>
            </div>
          }
          end={withAside && !narrow ? <div className={styles.aside}>{aside}</div> : null}
          defaultRatio={defaultRatio}
          onCommit={onCommit}
          startMin={THREAD_MIN_PX}
          endMin={ASIDE_MIN_PX}
        />
      </div>

      {withAside && narrow ? (
        <Drawer
          side="end"
          size="lg"
          title={asideLabel}
          open={asideOpen}
          onOpenChange={setAsideOpen}
        >
          <div className={styles.drawerAside}>{aside}</div>
        </Drawer>
      ) : null}
    </div>
  )
}
