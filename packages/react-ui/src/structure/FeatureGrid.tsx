import { Icon, type IconRole, memberAttr } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/feature-grid.module.css'
import { FeatureGridLink, FeatureGridRoot } from './feature-grid-parts'

/**
 * What a product offers, as a grid of short points on a public page
 * (`design/components/feature-grid.md`). It sits under the page's Hero. Each point is an
 * icon, a title and a sentence or two, and a title opens a page about the point when it has
 * `href`.
 *
 * It is not a grid of Cards. A Card is a surface a person opens or works in;
 * a feature is text on the page, with no surface of its own. It is not a List
 * either: a List is rows a person scans and picks from, and a feature grid is
 * read once, across.
 *
 * The member has no client directive, so a grid of features with no link is a
 * server component. Only the list around linked features and their links are
 * the client part (`feature-grid-parts.tsx`): the list registers with the agent
 * registry, and a link routes its click.
 */

export type FeatureGridColumns = 2 | 3 | 4
export type FeatureGridHeadingLevel = 2 | 3 | 4

export interface FeatureGridItem {
  /** Stable, unique in the grid: the key, and the id an agent chooses a linked feature by. */
  id: string
  /** The point, in a few words; a heading at `headingLevel`, and the link's name with `href`. */
  title: string
  /** A sentence or two that explains the title. */
  description: string
  /** A semantic icon role, drawn above the title and hidden from assistive technology. */
  icon?: IconRole
  /** A page about the feature: the title becomes a link to it. */
  href?: string
}

export interface FeatureGridProps {
  /** The features, in reading order. Empty renders nothing. */
  features: FeatureGridItem[]
  /** The most features drawn across; the container decides how many fit. */
  columns?: FeatureGridColumns
  /** The titles' element: 2 renders `<h2>`, 3 `<h3>`, 4 `<h4>`. Every level draws the same. */
  headingLevel?: FeatureGridHeadingLevel
  /**
   * The app's router, for every feature with an `href`, as on Link (`link.md` §Routing): a
   * click that would navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
}

export function FeatureGrid({
  features,
  columns = 3,
  headingLevel = 2,
  onNavigate,
}: FeatureGridProps) {
  // The empty case belongs to the page: a section with nothing in it is the page's to leave out.
  if (features.length === 0) return null

  const Title = headingLevel === 4 ? 'h4' : headingLevel === 3 ? 'h3' : 'h2'
  const items = features.map((feature) => (
    <li key={feature.id} className={styles.feature}>
      {/* Decorative: the title says what the point is, and a glyph read out adds a word that
          says nothing. Absent, its row is empty in that feature, so the titles of a row still
          line up. */}
      {feature.icon === undefined ? null : (
        <span className={styles.mark} aria-hidden="true">
          <Icon name={feature.icon} size="lg" />
        </span>
      )}
      <div className={styles.copy}>
        <Title className={styles.title}>
          {feature.href === undefined ? (
            feature.title
          ) : (
            // The router is handed on as `navigate`, so this module attaches no handler.
            <FeatureGridLink href={feature.href} navigate={onNavigate}>
              {feature.title}
            </FeatureGridLink>
          )}
        </Title>
        <p className={styles.description}>{feature.description}</p>
      </div>
    </li>
  ))

  if (features.some((feature) => feature.href !== undefined)) {
    return (
      <FeatureGridRoot features={features} columns={columns}>
        {items}
      </FeatureGridRoot>
    )
  }
  return (
    // `role="list"`: WebKit drops a list's role from a `<ul>` drawn with no markers.
    <ul
      className={styles.root}
      role="list"
      data-columns={String(columns)}
      {...memberAttr('FeatureGrid')}
    >
      {items}
    </ul>
  )
}
