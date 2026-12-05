import { Card, Grid, Icon, Inline, Link, Tooltip, type IconRole } from '@polymorph/react-ui'

/**
 * What else comes with the system, as small tiles: an icon and a name that links to its guide,
 * with one sentence in a tooltip on the name. The sentence is a hint, so the name alone carries
 * the point. The tooltip sits on the link, because a tooltip's trigger takes focus.
 */

interface Feature {
  name: string
  icon: IconRole
  hint: string
  href: string
}

const FEATURES: readonly Feature[] = [
  {
    name: 'Accessible',
    icon: 'visible',
    hint: 'Contrast is checked for every look, and every component works from the keyboard and a screen reader in Chrome, Firefox and Safari.',
    href: '/guides/verification',
  },
  {
    name: 'Internationalisation',
    icon: 'comment',
    hint: 'Every word a component shows can be replaced with yours, and layouts flip for right-to-left languages.',
    href: '/guides/consuming',
  },
  {
    name: 'SEO and GEO friendly',
    icon: 'search',
    hint: 'Pages render on the server as plain, meaningful HTML that search engines and AI answer engines can read.',
    href: '/guides/frameworks',
  },
  {
    name: 'Responsive',
    icon: 'device',
    hint: 'Components fit the space they are given, from a phone to a wide screen, with no breakpoints to write.',
    href: '/guides/layout',
  },
  {
    name: 'Light and dark',
    icon: 'mode-dark',
    hint: 'Every look comes in light and dark, and can follow the device.',
    href: '/guides/theming',
  },
  {
    name: 'Higher contrast',
    icon: 'mode-light',
    hint: 'Readers who ask their device for more contrast get a stronger version of every look.',
    href: '/guides/theming',
  },
  {
    name: 'Compact or roomy',
    icon: 'table',
    hint: 'Choose how much fits on a screen, for the whole product or for one dense table.',
    href: '/guides/theming',
  },
  {
    name: 'Calm motion',
    icon: 'pause',
    hint: 'Motion is part of the look, and it quietens for readers who ask for less.',
    href: '/guides/motion',
  },
  {
    name: 'No build needed',
    icon: 'code',
    hint: 'A plain HTML page can use the components from a script tag.',
    href: '/guides/consuming',
  },
  {
    name: 'Own the code',
    icon: 'copy',
    hint: 'Copy any component’s source into your repo, and still pull in updates for the files you left alone.',
    href: '/guides/tooling',
  },
  {
    name: 'Small bundles',
    icon: 'download',
    hint: 'What a product ships is measured against budgets, so nothing heavy arrives unnoticed.',
    href: '/guides/verification',
  },
  {
    name: 'Typed',
    icon: 'code-block',
    hint: 'Every option is typed, so a wrong value shows up as you write it.',
    href: '/components',
  },
]

export function Features() {
  return (
    <Grid columns={4} gap={4}>
      {FEATURES.map((feature) => (
        <Card key={feature.name} size="sm">
          <Inline gap={3} align="center">
            <Icon name={feature.icon} />
            <Tooltip content={feature.hint}>
              <Link variant="standalone" href={feature.href}>
                {feature.name}
              </Link>
            </Tooltip>
          </Inline>
        </Card>
      ))}
    </Grid>
  )
}
