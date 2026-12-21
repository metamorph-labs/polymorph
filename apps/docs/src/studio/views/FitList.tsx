import type { Project, Screen } from '@polymorph/project'
import { Alert, Badge, List, Stack, Text } from '@polymorph/react-ui'

import type { FitMark } from '../../harness/studio/FitMarks'
import type { FrameFit } from '../../screen/protocol'
import { memberWords } from '../flows/flows'
import { namesById } from '../screen/layers'
import { viewNames } from './ViewsNotice'
import type { ScreenViews } from './views'

/**
 * The text that does not fit while a view makes text larger or words longer, as the frame measured
 * it: how many texts, each named as the layers name its element, with what is wrong and the
 * number its mark over the screen carries. Choosing one selects its element. Text an ellipsis
 * shortens is listed after the faults, because its member shortens it on purpose but a person
 * loses the words it hides.
 */
export interface FitListProps {
  project: Project
  screen: Screen
  views: ScreenViews
  /** What the frame measured, in the order it measured it. */
  fit: readonly FrameFit[]
  /** Selects an element of the screen, by its lasting id. */
  onSelect?: (element: string) => void
}

const WRONG: Record<FrameFit['kind'], string> = {
  cut: 'Its box cuts it off',
  spills: 'It runs out of its box',
  broken: 'A word breaks across lines',
  sideways: 'The screen scrolls sideways',
  shortened: 'An ellipsis shortens it',
}

const isFault = (fit: FrameFit) => fit.kind !== 'shortened'

/** The marks over the screen, numbered as the list numbers the texts. */
export function fitMarks(fit: readonly FrameFit[]): FitMark[] {
  return fit.flatMap((each, at) =>
    each.kind === 'sideways'
      ? []
      : [{ number: at + 1, rect: each.rect, tone: isFault(each) ? 'fault' : 'shortened' }],
  )
}

export function FitList({ project, screen, views, fit, onSelect }: FitListProps) {
  const faults = fit.filter(isFault).length
  const shortened = fit.length - faults
  const seen = viewNames(views)
  if (fit.length === 0) {
    return <Alert tone="success" title={`Every text fits, seen as: ${seen}`} />
  }
  const names = namesById(screen, project)
  // The member or block that draws the text, as the layers name it, and the text as it is drawn.
  // A member's name is in words (`AppShell.UserCard` is "User card"), a block's as it is written.
  const named = (each: FrameFit) => {
    if (each.kind === 'sideways') return 'The whole screen'
    const name = each.element === undefined ? undefined : names.get(each.element)
    const member =
      name === undefined ? 'Text' : /^[A-Z][A-Za-z.]*$/.test(name) ? memberWords(name) : name
    return each.text === '' ? member : `${member} “${each.text}”`
  }
  const title =
    faults === 0
      ? `Every text fits, and ${shortened === 1 ? 'one is' : `${String(shortened)} are`} shortened`
      : `${faults === 1 ? 'One text doesn’t' : `${String(faults)} texts don’t`} fit`
  return (
    <Alert tone={faults === 0 ? 'info' : 'warning'} title={title}>
      <Stack gap={3}>
        <Text size="sm">
          {`Seen as: ${seen}. Each is marked on the screen with its number. Choose one to select it.`}
        </Text>
        <List label="Text that doesn’t fit">
          {fit.map((each, at) => {
            const element = each.element
            return (
              <List.Item
                key={`${String(at)}-${each.kind}`}
                title={named(each)}
                description={WRONG[each.kind]}
                trailing={
                  <Badge tone={isFault(each) ? 'danger' : 'warning'} variant="solid">
                    {String(at + 1)}
                  </Badge>
                }
                {...(element === undefined || onSelect === undefined
                  ? {}
                  : { onSelect: () => onSelect(element) })}
              />
            )
          })}
        </List>
      </Stack>
    </Alert>
  )
}
