import { FormField, SegmentedControl, Select, Switch } from '@polymorph/react-ui'

import {
  LANGUAGE_NAMES,
  VISION_NAMES,
  type LanguageView,
  type ScreenViews,
  type VisionView,
} from './views'

/**
 * The switches of the views a screen is seen through: colour vision, text size, language, reduced
 * motion and forced colours. They sit with the preview's other ways to look, and each changes
 * Studio's view, never the project.
 */
export interface ViewSwitchesProps {
  views: ScreenViews
  onChange: (views: ScreenViews) => void
}

const VISION_OPTIONS = (Object.keys(VISION_NAMES) as VisionView[]).map((vision) => ({
  value: vision,
  label: VISION_NAMES[vision],
}))

const LANGUAGE_OPTIONS = (Object.keys(LANGUAGE_NAMES) as LanguageView[]).map((language) => ({
  value: language,
  label: LANGUAGE_NAMES[language],
}))

const TEXT_SIZE_OPTIONS = [
  { value: '100', label: '100%' },
  { value: '200', label: '200%' },
]

const isVision = (value: string): value is VisionView => Object.hasOwn(VISION_NAMES, value)
const isLanguage = (value: string): value is LanguageView => Object.hasOwn(LANGUAGE_NAMES, value)

export function ViewSwitches({ views, onChange }: ViewSwitchesProps) {
  const change = (next: Partial<ScreenViews>) => onChange({ ...views, ...next })
  return (
    <>
      <FormField label="Colour vision">
        <Select
          size="sm"
          value={views.vision}
          onChange={(next) => {
            if (next !== null && isVision(next)) change({ vision: next })
          }}
          options={VISION_OPTIONS}
        />
      </FormField>
      <FormField label="Text size">
        <SegmentedControl
          size="sm"
          label="Text size"
          value={String(views.textSize)}
          onChange={(next) => change({ textSize: next === '200' ? 200 : 100 })}
          options={TEXT_SIZE_OPTIONS}
        />
      </FormField>
      <FormField label="Language">
        <Select
          size="sm"
          value={views.language}
          onChange={(next) => {
            if (next !== null && isLanguage(next)) change({ language: next })
          }}
          options={LANGUAGE_OPTIONS}
        />
      </FormField>
      <Switch
        label="Reduced motion"
        checked={views.reducedMotion}
        onCheckedChange={(on) => change({ reducedMotion: on })}
      />
      <Switch
        label="Forced colours"
        checked={views.forcedColors}
        onCheckedChange={(on) => change({ forcedColors: on })}
      />
    </>
  )
}
