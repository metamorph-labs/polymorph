import {
  Grid,
  Heading,
  Inline,
  Link,
  ModeSwitch,
  Separator,
  Stack,
  Text,
} from '@polymorph/react-ui'

import { paths } from '../router'
import { useStore } from '../state/store'
import { SITE } from '../words/site'

interface Column {
  title: string
  links: { label: string; href: string }[]
}

/**
 * The public site's footer: four columns of links, the colour mode, and the statement that the
 * product and the company are made up.
 */
export interface FooterProps {
  /** Set under a page archetype, which sits outside the frame's padded surface. */
  inset?: boolean
}

export function Footer({ inset = false }: FooterProps) {
  const { now } = useStore()
  const words = SITE.footer
  const columns: Column[] = [
    {
      title: words.columns.product,
      links: [
        { label: words.links.features, href: paths.features },
        { label: words.links.pricing, href: paths.pricing },
        { label: words.links.changelog, href: paths.changelog() },
      ],
    },
    {
      title: words.columns.company,
      links: [
        { label: words.links.customers, href: paths.customers },
        { label: words.links.contact, href: paths.contact },
      ],
    },
    {
      title: words.columns.help,
      links: [
        { label: words.links.help, href: paths.help() },
        { label: words.links.firstInvoice, href: paths.article('first-invoice') },
        { label: words.links.shortcuts, href: paths.article('keyboard') },
      ],
    },
    {
      title: words.columns.legal,
      links: [
        { label: words.links.terms, href: paths.terms },
        { label: words.links.privacy, href: paths.privacy },
        { label: words.links.processors, href: paths.article('processors') },
      ],
    },
  ]
  return (
    <footer>
      <Stack gap={6} py={8} px={inset ? 7 : undefined}>
        <Separator />
        <nav aria-label={words.label}>
          <Grid columns={4} gap={6}>
            {columns.map((column) => (
              <Stack key={column.title} gap={3}>
                <Heading level={3}>{column.title}</Heading>
                <Stack as="ul" gap={2}>
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link variant="standalone" href={link.href}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </Stack>
              </Stack>
            ))}
          </Grid>
        </nav>
        <Separator />
        <Stack gap={4}>
          <Inline>
            <ModeSwitch
              size="sm"
              label={SITE.mode.label}
              messages={SITE.mode}
              order={['system', 'light', 'dark']}
            />
          </Inline>
          <Text size="sm">{words.madeUp}</Text>
          <Text size="sm" tone="secondary">
            {words.rights(new Date(now()).getUTCFullYear())}
          </Text>
        </Stack>
      </Stack>
    </footer>
  )
}
