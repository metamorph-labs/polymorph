import {
  Card,
  DetailPage,
  Heading,
  Inline,
  Link,
  Markdown,
  SectionNav,
  Stack,
  TableOfContents,
  Text,
} from '@polymorph/react-ui'

import { PRIVACY, TERMS } from '../content/legal'
import { addDays, dayOf, longDay } from '../format'
import { paths } from '../router'
import { useStore } from '../state/store'
import { LEGAL } from '../words/pages'

export interface LegalPageProps {
  which: 'terms' | 'privacy'
}

/**
 * A legal document: a long page read top to bottom, with its sections listed beside it and the
 * other document one press away.
 */
export function LegalPage({ which }: LegalPageProps) {
  const { now } = useStore()
  const words = LEGAL
  const doc = which === 'terms' ? TERMS : PRIVACY
  return (
    <DetailPage
      title={doc.title}
      meta={
        <Text size="sm" tone="secondary">
          {words.updated(longDay(addDays(dayOf(now()), -doc.updatedDaysAgo)))}
        </Text>
      }
      tabs={
        <SectionNav
          label={words.nav.label}
          current={which === 'terms' ? paths.terms : paths.privacy}
          items={[
            { label: words.nav.terms, href: paths.terms },
            { label: words.nav.privacy, href: paths.privacy },
          ]}
        />
      }
      stickyAside
      aside={
        <TableOfContents
          label={words.toc}
          items={doc.sections.map((section) => ({ id: section.id, label: section.title }))}
        />
      }
    >
      <Stack gap={7}>
        <Text>{doc.summary}</Text>
        {doc.sections.map((section) => (
          <Stack key={section.id} as="section" gap={3}>
            <Heading level={2} id={section.id}>
              {section.title}
            </Heading>
            <Markdown>{section.body}</Markdown>
          </Stack>
        ))}
        <Card>
          <Inline gap={3} align="center" wrap>
            <Text>{words.questions}</Text>
            <Link href={paths.contact}>{words.contact}</Link>
          </Inline>
        </Card>
      </Stack>
    </DetailPage>
  )
}
