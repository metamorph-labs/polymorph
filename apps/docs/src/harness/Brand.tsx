import { Link } from '@polymorph/react-ui'

import { Mark } from './Mark'
import styles from './brand.module.css'

/**
 * The site's brand: the mark and the name, which links to the landing page. Harness, because the
 * top bar's copy is shown by the window's width, which no member decides for an application.
 *
 * The shell draws its `brand` in the navigation: the top row at frame widths, the drawer below
 * them. So a phone's top bar would show a menu button and no name. `inTopbar` is the copy for
 * that bar: it is drawn only while the navigation is a drawer, and not in a window too narrow to
 * hold it beside the bar's actions.
 */
export function Brand({ name, inTopbar = false }: { name: string; inTopbar?: boolean }) {
  return (
    <span className={inTopbar ? styles.inTopbar : styles.brand}>
      <Mark />
      <Link variant="standalone" href="/">
        {name}
      </Link>
    </span>
  )
}
