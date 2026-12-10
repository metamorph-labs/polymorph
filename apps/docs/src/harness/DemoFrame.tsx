import { useEffect, useRef, useState } from 'react'

import styles from './demo-frame.module.css'

/**
 * A demo application shown running, in a frame over its picture. Harness, because no member
 * draws another application inside a page.
 *
 * The picture is what the page draws first, and what it keeps where the app is not shown: the
 * app is loaded only once the frame is on screen and wide enough to hold a working screen, so a
 * reader who never reaches the demos loads none, and a phone shows the picture and the link to
 * the app at full size.
 *
 * A picture shows one look, the one the app opens in. When the app will wear another, a dark mode
 * or another system or palette, a frame wide enough for the app draws no picture and fills with
 * the app's own page colour until the app has drawn, so the frame never shows one look and then
 * another. The frame is a theme scope of the app's look for that reason. A narrow frame keeps the
 * picture in every look, because no app arrives there to replace it.
 *
 * The app is shown and does not take a press, a key or the tab order until the reader asks for
 * it. A frame that took them at once would hold the wheel and the Tab key of a reader who is
 * passing by on the way down the page. The whole frame is the button that hands the app over.
 */
interface DemoFrameProps {
  /** The product's name, which the frame is named by. */
  name: string
  /** The app's address under the site, or `null` where the demos were not built. */
  src: string | null
  /** The app's picture, and what it shows. */
  image: string
  alt: string
  /**
   * How many looks the reader has asked this app to wear from outside it. The app reads its look
   * from the browser's store as it starts, so each new one loads the app again where it stands.
   * A look the app chose itself is not counted, because the app already wears it.
   */
  asked?: number
  /** The look the app will wear, which the frame takes as its own theme scope. */
  look?: { system: string; palette: string; mode: 'light' | 'dark' } | null
  /** Whether the picture shows that look. False draws the app's page colour in its place. */
  pictured?: boolean
}

/** The narrowest frame an app is shown in, in pixels: under it an app draws its phone layout. */
const LEAST_WIDTH = 640

export function DemoFrame({
  name,
  src,
  image,
  alt,
  asked = 0,
  look = null,
  pictured = true,
}: DemoFrameProps) {
  const box = useRef<HTMLDivElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const [shown, setShown] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [handed, setHanded] = useState(false)

  // The app is asked for once, the first time the frame is on screen and wide enough.
  useEffect(() => {
    const element = box.current
    if (element === null || src === null || shown) return
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.some((entry) => entry.isIntersecting)
      if (seen && element.clientWidth >= LEAST_WIDTH) setShown(true)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [src, shown])

  // A new look loads the app again, at the address it is on. The first look is the one the app
  // starts in, so nothing loads twice.
  const worn = useRef(asked)
  useEffect(() => {
    if (worn.current === asked) return
    worn.current = asked
    frame.current?.contentWindow?.location.reload()
  }, [asked])

  // Focus goes into the app once it takes input: the button that held focus is gone by then,
  // and an inert frame cannot be focused, so this waits for the commit that hands the app over.
  useEffect(() => {
    if (handed) frame.current?.focus()
  }, [handed])

  return (
    <div
      ref={box}
      className={styles.frame}
      data-system={look?.system}
      data-palette={look?.palette}
      data-mode={look?.mode}
    >
      {pictured ? (
        <img className={styles.picture} src={image} alt={alt} loading="lazy" />
      ) : (
        <>
          {/* A frame too narrow for the app never draws it, so there the picture is all a reader
              gets, whatever look the app would wear. The stylesheet shows this picture only in
              that frame, and a lazy picture that is not drawn is not fetched. */}
          <img
            className={styles.picture}
            data-narrow=""
            src={image}
            alt={alt}
            loading="lazy"
          />
          <span className={styles.blank} role="img" aria-label={`${name}, loading`} />
        </>
      )}
      {shown && src !== null ? (
        <iframe
          ref={frame}
          data-demo=""
          className={styles.app}
          src={src}
          title={`${name}, running`}
          data-loaded={loaded ? '' : undefined}
          inert={!handed}
          onLoad={() => setLoaded(true)}
        />
      ) : null}
      {loaded && !handed ? (
        <button type="button" data-demo="" className={styles.cover} onClick={() => setHanded(true)}>
          <span className={styles.hint}>Use the app here</span>
        </button>
      ) : null}
    </div>
  )
}
