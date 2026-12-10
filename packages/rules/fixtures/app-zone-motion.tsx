// Motion written in a zone. In the first zone a literal duration and easing are
// reported by `bespoke-motion-tokens`; the second reads the motion tokens and
// passes; outside a zone `no-raw-styles` reports the `style` and the motion rule
// says nothing (docs/rules.md).
import { Bespoke } from '@polymorph/react-ui'

export function Launch({ open }: { open: boolean }) {
  return (
    <>
      <Bespoke reason="launch banner: a sweep the vocabulary has no member for">
        <div
          style={{
            opacity: open ? 1 : 0,
            transition: 'opacity 300ms ease-in-out',
            animationDuration: '1.2s',
          }}
        />
      </Bespoke>
      <Bespoke reason="launch banner: the same sweep on the theme's motion">
        <div
          style={{
            opacity: open ? 1 : 0,
            transition:
              'opacity var(--pm-motion-duration-surface) var(--pm-motion-easing-enter) 40ms',
            animationDuration: '0s',
          }}
        />
      </Bespoke>
      <div style={{ transition: 'opacity 200ms ease' }} />
    </>
  )
}
