'use client'

import { useEffect } from 'react'

import '../src/brand-icons'
import { installThemes } from '../src/polymorph/themes'

/**
 * Imports the theme module `polymorph add` generated, which brings the
 * compiled theme, the base layer and the fonts, and runs its hydration once
 * the page has hydrated: a stale stored choice is replaced, and the mode
 * follows the system's setting from then on.
 *
 * It also imports the brand's icons. A client component's modules are loaded
 * apart from the server components', on the server and in the browser, so
 * this import registers the set for every client member.
 */
export function Theme() {
  useEffect(installThemes, [])
  return null
}
