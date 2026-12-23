import { Alert, Button, Stack, Text } from '@polymorph/react-ui'

import { NO_VIEWS, viewsOn, type ScreenViews } from './views'

/**
 * What a designer sees while a view is on: which views the screen is seen through, what each
 * shows, and the way to turn them off. It says nothing while every view is off.
 */
export interface ViewsNoticeProps {
  views: ScreenViews
  onChange: (views: ScreenViews) => void
}

/** The names of the views on, as a sentence: "Green-blind (deuteranopia) and Text at 200%". */
export function viewNames(views: ScreenViews): string {
  const names = viewsOn(views).map((view) => view.name)
  if (names.length <= 1) return names.join('')
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1) ?? ''}`
}

export function ViewsNotice({ views, onChange }: ViewsNoticeProps) {
  const on = viewsOn(views)
  if (on.length === 0) return null
  return (
    <Alert
      tone="info"
      title={`Previewing: ${viewNames(views)}`}
      action={
        <Button
          variant="soft"
          tone="accent"
          size="sm"
          label={on.length === 1 ? 'Turn off' : 'Turn off'}
          onClick={() => onChange(NO_VIEWS)}
        />
      }
    >
      <Stack gap={2}>
        {on.map((view) => (
          <Text key={view.kind} size="sm">
            {on.length === 1 ? view.shows : `${view.name}: ${view.shows}`}
          </Text>
        ))}
      </Stack>
    </Alert>
  )
}
