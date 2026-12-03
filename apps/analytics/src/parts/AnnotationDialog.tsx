import { useState } from 'react'

import { parseDate, type CalendarDate } from '@internationalized/date'
import {
  Button,
  DatePicker,
  Dialog,
  FormField,
  Input,
  RadioGroup,
  Stack,
  toast,
} from '@polymorph/react-ui'

import type { Annotation } from '../logic/reports'
import { isoOfDay } from '../logic/time'
import { useApp } from '../state/store'
import { ANNOTATE, ANNOTATION_KIND } from '../words'

export interface AnnotationDialogProps {
  /** The annotation to change, or `null` for a new one. */
  annotation: Annotation | null
  /** The day a new annotation starts on. */
  date?: string
  onClose: () => void
}

const KINDS = Object.keys(ANNOTATION_KIND) as Annotation['kind'][]

/** A date, a few words and a kind. Saved, the date shows on every trend that covers it. */
export function AnnotationDialog({ annotation, date, onClose }: AnnotationDialogProps) {
  const { dispatch, data, nextId, state } = useApp()
  const [day, setDay] = useState<CalendarDate | null>(() =>
    parseDate(annotation?.date ?? date ?? isoOfDay(data.lastDay)),
  )
  const [label, setLabel] = useState(annotation?.label ?? '')
  const [kind, setKind] = useState<Annotation['kind']>(annotation?.kind ?? 'note')
  const [tried, setTried] = useState(false)
  const dateError = day === null ? ANNOTATE.dateError : undefined
  const labelError = label.trim() === '' ? ANNOTATE.labelError : undefined

  const save = () => {
    setTried(true)
    if (day === null || labelError !== undefined) return
    dispatch({
      type: 'saveAnnotation',
      annotation: {
        id: annotation?.id ?? nextId('n'),
        date: day.toString(),
        label: label.trim(),
        kind,
      },
    })
    toast.success(annotation === null ? ANNOTATE.saved(label.trim()) : ANNOTATE.changed)
    onClose()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={annotation === null ? ANNOTATE.newTitle : ANNOTATE.editTitle}
      description={ANNOTATE.description}
      footer={
        <>
          <Button variant="ghost" tone="neutral" label={ANNOTATE.cancel} onClick={onClose} />
          <Button label={annotation === null ? ANNOTATE.add : ANNOTATE.save} onClick={save} />
        </>
      }
    >
      <Stack gap={4}>
        <FormField label={ANNOTATE.date} error={tried ? dateError : undefined} required>
          <DatePicker
            value={day}
            onChange={setDay}
            minValue={parseDate(isoOfDay(data.firstDay))}
            maxValue={parseDate(isoOfDay(data.lastDay + 1))}
            firstDayOfWeek={state.settings.preferences.weekStart}
            locale={state.settings.preferences.locale}
          />
        </FormField>
        <FormField
          label={ANNOTATE.label}
          description={ANNOTATE.labelHelp}
          error={tried ? labelError : undefined}
          required
        >
          <Input
            value={label}
            onChange={setLabel}
            placeholder={ANNOTATE.labelPlaceholder}
            maxLength={28}
          />
        </FormField>
        <FormField label={ANNOTATE.kind}>
          <RadioGroup
            orientation="horizontal"
            options={KINDS.map((value) => ({ value, label: ANNOTATION_KIND[value] }))}
            value={kind}
            onChange={(value) => setKind(value as Annotation['kind'])}
          />
        </FormField>
      </Stack>
    </Dialog>
  )
}
