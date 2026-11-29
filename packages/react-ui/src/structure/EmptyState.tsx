import type { ReactNode } from 'react'

import { Icon, type IconRole, memberAttr } from '@polymorph/react'
import { Inline } from '../layout/Inline'
import styles from '@polymorph/recipes/structure/empty-state.module.css'

/**
 * The mandatory message for a view with nothing to show (`design/components/empty-state.md`).
 *
 * One design for first run, filtered to zero and error-empty: in each, what the
 * reader came for is missing and something should say what to do next.
 *
 * The icon well stays muted even for `icon="error"`. A status colour would look
 * alarming, and the title already says what went wrong.
 */

/** The title's level: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`. Never 1: PageHeader owns the `<h1>`. */
export type EmptyStateHeadingLevel = 2 | 3 | 4

export interface EmptyStateProps {
  icon?: IconRole
  /** Describes the situation, such as "No tickets yet" rather than "Empty". */
  title: string
  /** The title's element, by the page's outline; every level draws the same recipe. */
  headingLevel?: EmptyStateHeadingLevel
  /** What to do about it. */
  description?: string
  /** One Button, `soft`/`accent` by convention, so the page's own primary stays primary. */
  action?: ReactNode
  /** A `ghost` Button, such as "Clear filters". */
  secondaryAction?: ReactNode
}

export function EmptyState({
  icon = 'inbox',
  title,
  headingLevel = 2,
  description,
  action,
  secondaryAction,
}: EmptyStateProps) {
  const hasActions = action !== undefined || secondaryAction !== undefined
  // The element and the level are the same number, as on Card.
  const Title = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'

  return (
    <div className={styles.empty} {...memberAttr('EmptyState')}>
      <span className={styles.well}>
        <Icon name={icon} size="lg" />
      </span>

      <Title className={styles.title}>{title}</Title>
      {description === undefined ? null : <p className={styles.description}>{description}</p>}

      {hasActions ? (
        <div className={styles.actions}>
          <Inline gap={3} wrap justify="center">
            {action}
            {secondaryAction}
          </Inline>
        </div>
      ) : null}
    </div>
  )
}
