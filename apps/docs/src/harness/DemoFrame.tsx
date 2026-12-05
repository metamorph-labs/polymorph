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
 * The app is shown and does not take a press, a key or the tab order until the reader asks for
 * it. A frame that took them at once would hold the wheel and the Tab key of a reader who is
 * passing by on the way down the page. The whole frame is the button that hands the app over.
 */
interface DemoFrameProps {
  /** The product's name, which the frame and its button are named by. */
  name: string
  /** The app's address under the site, or `null` where the demos were not built. */
  src: string | null
  /** The app's picture, and what it shows. */
  image: string
  alt: string
  /**
   * The look the app is asked to wear, as words. The app reads its look as it starts, so a
   * change of these words loads the app again where it stands.
   */
  look?: string
}

/** The narrowest frame an app is shown in, in pixels: under it an app draws its phone layout. */
const LEAST_WIDTH = 640

export function DemoFrame({ name, src, image, alt, look = '' }: DemoFrameProps) {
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
  const worn = useRef(look)
  useEffect(() => {
    if (worn.current === look) return
    worn.current = look
    frame.current?.contentWindow?.location.reload()
  }, [look])

  // Focus goes into the app once it takes input: the button that held focus is gone by then,
  // and an inert frame cannot be focused, so this waits for the commit that hands the app over.
  useEffect(() => {
    if (handed) frame.current?.focus()
  }, [handed])

  return (
    <div ref={box} className={styles.frame}>
      <img className={styles.picture} src={image} alt={alt} loading="lazy" />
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
          <span className={styles.hint}>Use {name} here</span>
        </button>
      ) : null}
    </div>
  )
}
