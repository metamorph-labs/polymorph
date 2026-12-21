import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'

import styles from './picture-choice.module.css'

/**
 * A choice of one among options that are each shown as a picture: a new screen's templates, each
 * drawn small. It follows the radio group pattern of the ARIA Authoring Practices: one tab stop on
 * the chosen option, or the first, the arrow keys move and choose, Home and End go to the ends,
 * and Space or a press chooses. Each option is named by its title and described by its
 * description; its picture is drawn for the eye alone and is inert.
 *
 * Harness, because ChoiceCard draws an icon or a brand's mark on each option, and no member draws
 * a picture another document made.
 */
export interface PictureChoiceOption {
  value: string
  title: string
  description?: string
  /** What the option looks like. Drawn inert: it takes no focus and no press of its own. */
  picture: ReactNode
}

export interface PictureChoiceProps {
  /** Names the group: "Start from". */
  label: string
  options: readonly PictureChoiceOption[]
  value: string
  onChange: (value: string) => void
}

export function PictureChoice({ label, options, value, onChange }: PictureChoiceProps) {
  const group = useRef<HTMLDivElement>(null)
  const ids = useId()
  const chosen = options.some((option) => option.value === value) ? value : options[0]?.value

  const choose = (index: number) => {
    const option = options[(index + options.length) % options.length]
    if (option === undefined) return
    onChange(option.value)
    group.current?.querySelector<HTMLElement>(`[data-value="${CSS.escape(option.value)}"]`)?.focus()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const at = options.findIndex((option) => option.value === chosen)
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        choose(at + 1)
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        choose(at - 1)
        break
      case 'Home':
        choose(0)
        break
      case 'End':
        choose(options.length - 1)
        break
      case ' ':
        if (chosen !== undefined) onChange(chosen)
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <div
      ref={group}
      className={styles.group}
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {options.map((option, index) => {
        const checked = option.value === chosen
        const about = `${ids}-${String(index)}`
        return (
          <div
            key={option.value}
            className={styles.option}
            role="radio"
            aria-checked={checked}
            aria-label={option.title}
            aria-describedby={option.description === undefined ? undefined : about}
            tabIndex={checked ? 0 : -1}
            data-value={option.value}
            onClick={() => onChange(option.value)}
          >
            <span className={styles.title}>{option.title}</span>
            <div className={styles.picture} inert>
              {option.picture}
            </div>
            {option.description === undefined ? null : (
              <span id={about} className={styles.description}>
                {option.description}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}
