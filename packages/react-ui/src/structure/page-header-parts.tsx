'use client'

import type { ReactNode } from 'react'

import { Button } from '../controls/Button'

/**
 * The two controls a page draws in its header and no application writes: the
 * way back above the title (`design/components/page-header.md`, The way back)
 * and the Refresh control at the end of the actions
 * (`design/archetypes/list-page.md`, Refreshing).
 *
 * PageHeader draws the way back, and every archetype that holds a PageHeader
 * hands it the pair. DetailPage draws its own header, so it draws the same
 * part above its picture. The archetypes that take `onRefresh` put the Refresh
 * control after the application's actions. Each is one part, so the drawing
 * is decided once.
 */

export interface PageBackProps {
  /** The Button's name: where the way back leads. */
  label: string
  onBack: () => void
}

/** The way back: Button's ghost, neutral, small form with the `back` icon. */
export function PageBack({ label, onBack }: PageBackProps) {
  return (
    <Button variant="ghost" tone="neutral" size="sm" icon="back" label={label} onClick={onBack} />
  )
}

export interface PageRefreshProps {
  /** The control's name, `refreshLabel`, which defaults to "Refresh" in each archetype. */
  label: string
  /** A refresh is running: the Button is `loading`, so its press is detached. */
  refreshing: boolean
  onRefresh: () => void
}

/**
 * The Refresh control: an icon-only, ghost, neutral Button with the `refresh`
 * icon, never solid, because the page's one solid Button is the application's.
 */
export function PageRefresh({ label, refreshing, onRefresh }: PageRefreshProps) {
  return (
    <Button
      variant="ghost"
      tone="neutral"
      iconOnly
      icon="refresh"
      label={label}
      loading={refreshing}
      onClick={onRefresh}
    />
  )
}

/**
 * A header's actions with the Refresh control after the application's own, or
 * the actions as they are without `onRefresh`, so a page that does not refresh
 * hands its header what it was given.
 */
export function withRefresh(
  actions: ReactNode,
  onRefresh: (() => void) | undefined,
  refreshing: boolean,
  label: string,
): ReactNode {
  if (onRefresh === undefined) return actions
  return (
    <>
      {actions}
      <PageRefresh label={label} refreshing={refreshing} onRefresh={onRefresh} />
    </>
  )
}
