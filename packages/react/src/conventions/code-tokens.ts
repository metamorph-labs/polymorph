'use client'

import { codeTokens, loadCodeLanguage, type CodeToken } from '@polymorph/engine/syntax'
import { useEffect, useMemo, useState } from 'react'

/**
 * The runs a member draws highlighted code with (`@polymorph/engine/syntax`),
 * or `undefined` while it draws the code in one colour: with no language, a
 * language the system does not highlight, before the grammar arrives, and on
 * the server.
 *
 * The loaded language starts empty on every mount, so the server's render and
 * the first render in the browser draw the same plain code, and hydration
 * matches. The colours come after the effect: before the browser paints when
 * the grammar is already loaded, and when it arrives otherwise.
 */
export function useCodeTokens(code: string, language: string | undefined): CodeToken[] | undefined {
  const [loaded, setLoaded] = useState<string>()
  useEffect(() => {
    if (language === undefined) return
    let live = true
    void loadCodeLanguage(language).then((ready) => {
      if (live && ready) setLoaded(language)
    })
    return () => {
      live = false
    }
  }, [language])
  return useMemo(
    () => (loaded !== undefined && loaded === language ? codeTokens(code, language) : undefined),
    [code, language, loaded],
  )
}
