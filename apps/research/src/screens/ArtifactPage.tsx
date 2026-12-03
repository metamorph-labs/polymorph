import {
  Badge,
  DetailPage,
  Inline,
  Link,
  List,
  Skeleton,
  Stack,
  Text,
  toast,
} from '@polymorph/react-ui'

import { dayText } from '../format'
import { ArtifactPanel } from '../parts/ArtifactPanel'
import { Missing } from '../parts/Missing'
import { navigate, paths, useParam, withParam } from '../router'
import { artifactOf, conversationOf, projectOf, useApp } from '../state/store'
import { ARTIFACT, ARTIFACTS } from '../words'

/**
 * One artifact as a page of its own: the same pane a conversation shows, with every version
 * listed beside it. The version being read is named in the address.
 */
export function ArtifactPage({ artifactId }: { artifactId: string }) {
  const { state, send } = useApp()
  const words = ARTIFACTS.page
  const artifact = artifactOf(state, artifactId)
  const asked = useParam('v')

  if (!state.loaded) {
    return (
      <DetailPage
        title={words.loading}
        backLabel={ARTIFACTS.title}
        onBack={() => navigate(paths.artifacts)}
      >
        <Stack gap={4}>
          <Skeleton label={words.loading} width="half" />
          <Skeleton />
          <Skeleton />
          <Skeleton shape="rect" size={10} />
        </Stack>
      </DetailPage>
    )
  }
  if (artifact === undefined) {
    return (
      <Missing
        title={ARTIFACT.gone.title}
        body={ARTIFACT.gone.description}
        href={paths.artifacts}
        action={words.back}
      />
    )
  }

  const project = projectOf(state, artifact.projectId)
  const conversation = conversationOf(state, artifact.conversationId)
  const last = artifact.versions[artifact.versions.length - 1]
  const picked = artifact.versions.find(({ number }) => String(number) === asked)?.number ?? null
  const reading = picked ?? last?.number ?? 1
  const pick = (number: number | null) =>
    navigate(withParam('v', number === null || number === last?.number ? null : String(number)), {
      replace: true,
    })

  return (
    <DetailPage
      title={artifact.title}
      backLabel={ARTIFACTS.title}
      onBack={() => navigate(paths.artifacts)}
      meta={
        <Inline gap={3} align="center" wrap>
          <Badge>{ARTIFACT.kinds[artifact.kind]}</Badge>
          {project === undefined ? null : (
            <Link href={paths.project(project.id, 'artifacts')}>{project.name}</Link>
          )}
          {conversation === undefined ? null : (
            <Link href={paths.chat(artifact.projectId, conversation.id, artifact.id)}>
              {words.conversation(conversation.title)}
            </Link>
          )}
        </Inline>
      }
      aside={
        <Stack gap={3}>
          <Text size="sm" tone="secondary">
            {words.versions}
          </Text>
          <List label={words.versions}>
            {[...artifact.versions].reverse().map((version) => (
              <List.Item
                key={version.number}
                title={words.version(version.number)}
                description={`${ARTIFACT.by[version.by]} · ${version.note}`}
                meta={dayText(version.at)}
                current={version.number === reading}
                onSelect={() => pick(version.number)}
              />
            ))}
          </List>
        </Stack>
      }
    >
      <ArtifactPanel
        artifactId={artifact.id}
        linkToPage={false}
        version={picked}
        onVersion={pick}
        onAsk={(text, change) => {
          // A request is a message in the conversation the artifact was written in.
          send({
            projectId: artifact.projectId,
            conversationId: artifact.conversationId,
            text,
            about: { artifactId: artifact.id, ...(change ? { change: true } : {}) },
          })
          toast({ title: ARTIFACT.toasts.asked, durationMs: 2500 })
          navigate(paths.chat(artifact.projectId, artifact.conversationId, artifact.id))
        }}
      />
    </DetailPage>
  )
}
