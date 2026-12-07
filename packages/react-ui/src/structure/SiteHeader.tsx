'use client'

import { useEffect, useId, useRef, useState, type FocusEvent, type ReactNode } from 'react'

import { Button } from '../controls/Button'
import { routeClick } from '../controls/navigate'
import { Drawer } from '../overlays/Drawer'
import { Icon, agentPress, memberAttr, useAgentMember } from '@polymorph/react'
import styles from '@polymorph/recipes/structure/site-header.module.css'

/**
 * The bar at the top of a public site's pages: the brand, the links and the actions
 * (`design/components/site-header.md`). The brand links home, and the links are the site's
 * first level.
 *
 * It is not AppShell. AppShell is an application's frame, with a rail, a content region that
 * scrolls and the pages of one product inside it. A SiteHeader is one bar above a page the
 * window scrolls, on a marketing site, a docs site or a blog. It is not Menubar either: a
 * Menubar holds an application's commands, and every entry here is a page with an address.
 *
 *  - **A link with `items` is a disclosure.** Its button shows and hides a panel of links
 *    after it, as the WAI-ARIA disclosure navigation pattern describes. Escape, a press
 *    outside and focus leaving the group close it. It is not a menu, so the links stay links
 *    and Tab moves through them.
 *  - **The stylesheet decides where the links go.** Below a `48rem` header they are behind
 *    one menu button, which opens them in a Drawer from the start edge, as AppShell's
 *    navigation is a drawer on a phone. A container query makes the switch, so the first
 *    paint is already right and no script measures the bar.
 */

/** A link one level below a first-level link, in its group's panel. */
export interface SiteHeaderLinkItem {
  id: string
  label: string
  href: string
  /** A line under the label that says what the page holds. Drawn in the panel only. */
  description?: string
}

/** A first-level link: a page, or a group of pages behind a disclosure button. */
export interface SiteHeaderLink {
  id: string
  label: string
  /** The page's address. A link with `items` is a group and has none. */
  href?: string
  /** The pages the group's panel links to. Given, the link is a disclosure button. */
  items?: SiteHeaderLinkItem[]
}

/** The words the header writes itself (the localization seam). Every key, or none. */
export interface SiteHeaderMessages {
  /** The navigation landmark's name, in the bar and in the drawer. */
  primaryNavigation: string
  /** The menu button's name, below the breakpoint. */
  openNavigation: string
  /** The name of the drawer's close button. */
  closeNavigation: string
}

export interface SiteHeaderProps {
  /** The site's name: the brand's words, the name of its link home and the drawer's title. */
  name: string
  /** The home page's address, which the brand links to. */
  home?: string
  /** The site's mark, drawn before the name. Decorative: the name names the link. */
  mark?: ReactNode
  /** The site's first-level links, in the order drawn. */
  links: SiteHeaderLink[]
  /**
   * The id of the link, or of the item in a group, whose section the reader is in. The app
   * decides it, because which pages belong to a link is the router's knowledge. A group whose
   * item is current is marked as well.
   */
  current?: string
  /** The controls at the bar's end: a sign-in Link, a Button, a ModeSwitch. */
  actions?: ReactNode
  /**
   * The app's router, for the brand and every link (`link.md` §Routing): a click that would
   * navigate this tab calls it in place of the browser.
   */
  onNavigate?: (href: string) => void
  /** Keeps the header at the top of the window while the page scrolls under it. */
  sticky?: boolean
  messages?: SiteHeaderMessages
}

const DEFAULT_MESSAGES: SiteHeaderMessages = {
  primaryNavigation: 'Primary',
  openNavigation: 'Open navigation',
  closeNavigation: 'Close navigation',
}

/** A link with `items` is a group: a disclosure button, not a page. */
function isGroup(link: SiteHeaderLink): link is SiteHeaderLink & { items: SiteHeaderLinkItem[] } {
  return link.items !== undefined
}

/** Every page the header links to, in document order: first-level pages and each group's items. */
function destinations(links: SiteHeaderLink[]): { id: string; label: string }[] {
  return links.flatMap((link): { id: string; label: string }[] =>
    isGroup(link) ? link.items : [link],
  )
}

export function SiteHeader({
  name,
  home = '/',
  mark,
  links,
  current,
  actions,
  onNavigate,
  sticky = false,
  messages = DEFAULT_MESSAGES,
}: SiteHeaderProps) {
  const uid = useId()
  /** The id of the group whose panel is shown, or `null`. One at a time. */
  const [open, setOpen] = useState<string | null>(null)
  /** Whether the drawer is open, below the breakpoint. */
  const [menu, setMenu] = useState(false)
  const nav = useRef<HTMLElement>(null)
  const toggle = useRef<HTMLSpanElement>(null)

  const panelId = (index: number) => `${uid}-panel-${index}`
  const groups = links.filter(isGroup)
  const pages = destinations(links)

  /*
   * A press outside the open group closes it. Focus leaving the group closes it too (the
   * group's `onBlur`), but a press on the page's empty space moves focus nowhere, so the press
   * is read as well. A press on another group's button is outside this one: it closes this
   * panel and opens that one.
   *
   * Escape closes it wherever focus is, because a press on the button does not focus it in
   * every browser, and gives focus back to the button when it was in the panel, so it does not
   * stay on a link that is no longer drawn. A layer over the page that took the key first keeps
   * it.
   */
  useEffect(() => {
    if (open === null) return
    const button = nav.current?.querySelector<HTMLElement>('[aria-expanded="true"]') ?? null
    const group = button?.parentElement ?? null
    const press = (event: PointerEvent) => {
      if (group !== null && event.target instanceof Node && group.contains(event.target)) return
      setOpen(null)
    }
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      setOpen(null)
      if (group !== null && group.contains(document.activeElement)) button?.focus()
    }
    document.addEventListener('pointerdown', press)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('keydown', key)
    }
  }, [open])

  /*
   * A header that grows past the breakpoint has no menu button, and its drawer would stay open
   * over a page that draws the links in the bar. The button's box says which side of the
   * breakpoint the header is on, because the stylesheet draws it exactly below it.
   */
  useEffect(() => {
    const box = toggle.current
    if (!menu || box === null) return
    const observer = new ResizeObserver(() => {
      if (getComputedStyle(box).display === 'none') setMenu(false)
    })
    observer.observe(box)
    return () => observer.disconnect()
  }, [menu])

  /** Focus leaving a group for another element closes it, as the disclosure pattern says. */
  const leave = (id: string) => (event: FocusEvent<HTMLLIElement>) => {
    const next = event.relatedTarget
    if (open === id && next !== null && !event.currentTarget.contains(next)) setOpen(null)
  }

  // The spec's `agent` fence. The navigation's name names the member. A page is a choice by its
  // id, and following one presses its link in the bar, so `onNavigate` or the browser takes it,
  // as for a person; a group's link is in the document while its panel is hidden. Opening a
  // group presses its button. Below the breakpoint the groups are in the drawer, open, and their
  // buttons are not drawn, so opening refuses there. The menu button is the header's own part.
  useAgentMember({
    member: 'SiteHeader',
    element: () => nav.current,
    state: () => ({
      current: pages.some((page) => page.id === current) ? (current ?? null) : null,
      links: pages.map((page) => ({ id: page.id, label: page.label })),
      groups: groups.map((group) => ({ id: group.id, label: group.label })),
      open,
    }),
    actions: {
      choose: {
        argument: 'id',
        among: 'links',
        run: (id) =>
          agentPress(
            nav.current?.querySelectorAll<HTMLElement>(
              '[data-site-header-part="link"], [data-site-header-part="item"]',
            )[pages.findIndex((page) => page.id === id)],
          ),
      },
      open: {
        argument: 'id',
        among: 'groups',
        run: (id) => {
          if (toggle.current !== null && getComputedStyle(toggle.current).display !== 'none') {
            throw new Error(
              'Here the links are behind the menu button, in a drawer that shows every group open.',
            )
          }
          if (open === id) return
          agentPress(
            nav.current?.querySelectorAll<HTMLElement>('[data-site-header-part="trigger"]')[
              groups.findIndex((group) => group.id === id)
            ],
          )
        },
      },
    },
    withholds: () => toggle.current,
  })

  return (
    <header
      className={styles.root}
      data-sticky={sticky ? '' : undefined}
      {...memberAttr('SiteHeader')}
    >
      <div className={styles.bar}>
        {/* Drawn below the breakpoint only, by the stylesheet. A header with no links has
            nothing to put behind it. */}
        {links.length === 0 ? null : (
          <span ref={toggle} className={styles.menu}>
            <Button
              variant="ghost"
              tone="neutral"
              iconOnly
              icon="menu"
              label={messages.openNavigation}
              expanded={menu}
              onClick={() => setMenu(true)}
            />
          </span>
        )}

        <a className={styles.brand} href={home} onClick={routeClick(home, onNavigate)}>
          {/* The name names the link, so the mark beside it is hidden from assistive
              technology, as a decorative picture is. */}
          {mark === undefined ? null : (
            <span className={styles.mark} aria-hidden="true">
              {mark}
            </span>
          )}
          <span className={styles.name}>{name}</span>
        </a>

        {links.length === 0 ? null : (
          <nav
            ref={nav}
            className={styles.navigation}
            aria-label={messages.primaryNavigation}
            data-site-header-part="navigation"
          >
            <ul className={styles.list}>
              {links.map((link, index) =>
                isGroup(link) ? (
                  <li key={link.id} className={styles.item} onBlur={leave(link.id)}>
                    <button
                      type="button"
                      className={styles.trigger}
                      aria-expanded={open === link.id}
                      aria-controls={panelId(index)}
                      aria-current={
                        link.items.some((item) => item.id === current) ? 'true' : undefined
                      }
                      data-site-header-part="trigger"
                      onClick={() => setOpen(open === link.id ? null : link.id)}
                    >
                      <span className={styles.label}>{link.label}</span>
                      {/* The disclosure's chevron, decorative: `aria-expanded` says the state. */}
                      <span className={styles.chevron}>
                        <Icon name="expand" size="sm" />
                      </span>
                    </button>
                    <ul
                      id={panelId(index)}
                      className={styles.panel}
                      hidden={open !== link.id}
                      data-site-header-part="panel"
                    >
                      {link.items.map((item) => (
                        <li key={item.id}>
                          <a
                            className={styles.entry}
                            href={item.href}
                            aria-current={item.id === current ? 'page' : undefined}
                            data-site-header-part="item"
                            onClick={(event) => {
                              setOpen(null)
                              routeClick(item.href, onNavigate)(event)
                            }}
                          >
                            <span className={styles.entryLabel}>{item.label}</span>
                            {item.description === undefined ? null : (
                              <span className={styles.description}>{item.description}</span>
                            )}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={link.id} className={styles.item}>
                    <a
                      className={styles.link}
                      href={link.href}
                      aria-current={link.id === current ? 'page' : undefined}
                      data-site-header-part="link"
                      onClick={
                        link.href === undefined ? undefined : routeClick(link.href, onNavigate)
                      }
                    >
                      <span className={styles.label}>{link.label}</span>
                    </a>
                  </li>
                ),
              )}
            </ul>
          </nav>
        )}

        {actions === undefined ? null : <div className={styles.actions}>{actions}</div>}
      </div>

      {/* Below the breakpoint the links are a drawer from the start edge, as AppShell's
          navigation is on a phone: every group's items under its name, with nothing behind a
          second press. Following a link closes it. */}
      {links.length === 0 ? null : (
        <Drawer
          side="start"
          size="sm"
          title={name}
          closeLabel={messages.closeNavigation}
          open={menu}
          onOpenChange={setMenu}
        >
          <nav className={styles.drawerNavigation} aria-label={messages.primaryNavigation}>
            <ul className={styles.drawerList}>
              {links.map((link, index) =>
                isGroup(link) ? (
                  <li key={link.id} className={styles.drawerGroup}>
                    <span id={`${uid}-group-${index}`} className={styles.groupLabel}>
                      {link.label}
                    </span>
                    <ul className={styles.drawerList} aria-labelledby={`${uid}-group-${index}`}>
                      {link.items.map((item) => (
                        <li key={item.id}>
                          <a
                            className={`${styles.link} ${styles.drawerLink}`}
                            href={item.href}
                            aria-current={item.id === current ? 'page' : undefined}
                            onClick={(event) => {
                              setMenu(false)
                              routeClick(item.href, onNavigate)(event)
                            }}
                          >
                            <span className={styles.label}>{item.label}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ) : (
                  <li key={link.id}>
                    <a
                      className={`${styles.link} ${styles.drawerLink}`}
                      href={link.href}
                      aria-current={link.id === current ? 'page' : undefined}
                      onClick={(event) => {
                        setMenu(false)
                        if (link.href !== undefined) routeClick(link.href, onNavigate)(event)
                      }}
                    >
                      <span className={styles.label}>{link.label}</span>
                    </a>
                  </li>
                ),
              )}
            </ul>
          </nav>
        </Drawer>
      )}
    </header>
  )
}
