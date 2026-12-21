import { Command, type CommandItem } from '@polymorph/react-ui'
import { useEffect, useRef, useState } from 'react'

import { pressedAny, typingIn } from '../shell/keys'
import type { StudioSlotProps } from '../shell/slots'
import { NewScreenDialog } from '../templates/NewScreenDialog'
import { useBarSections, type BarHandlers } from './bar'
import { SEARCH_USES } from './catalogue'
import { closeSearch, openSearch, searchOpen, useSearchOpen } from './search-store'
import {
  barCommands,
  GROUPS,
  hintFor,
  keyCommands,
  shownCommands,
  type StudioCommand,
} from './search'
import { COMMAND_SOURCES } from './sources'
import { showTour } from './tour'

export interface CommandSearchProps extends BarHandlers {
  /** The open project's slot, as the page hands its parts, or `null` while none is open. */
  slot: StudioSlotProps | null
  /** Opens the Keys dialog. */
  onKeys: () => void
  /** Opens the dialog that says what each browser does with a project. */
  onBrowserSupport: () => void
}

/** The search's name, which its dialog carries. */
const LABEL = 'Find a command'

/** A dialog of the page or a member, open over it. */
const DIALOG = '[role="dialog"], [role="alertdialog"]'

/** Whether the search's own dialog is still in the page, while it closes. Its title names it. */
const searchDrawn = () =>
  [...document.querySelectorAll('[role="dialog"]')].some((dialog) => {
    const title = dialog.getAttribute('aria-labelledby')
    return title !== null && document.getElementById(title)?.textContent === LABEL
  })

/**
 * The command search: Command or Control with K, or "Find a command…" in the Help menu, opens a
 * list of every command Studio has, found by the words a designer uses, each with its key
 * (`search.ts`). The page draws it once, inside Studio's provider and Play's host. It also takes
 * `?`, which opens the Keys dialog.
 *
 * A chosen command runs once the search has closed and given focus back, so a command that moves
 * focus, such as a new note's text, keeps it.
 */
export function CommandSearch({
  slot,
  onNew,
  onOpen,
  onExport,
  onKeys,
  onBrowserSupport,
}: CommandSearchProps) {
  const open = useSearchOpen()
  const [query, setQuery] = useState('')
  const [newScreen, setNewScreen] = useState(false)
  const [chosen, setChosen] = useState<{ run: () => void } | null>(null)
  const sections = useBarSections({ onNew, onOpen, onExport })

  // The keys that open it, and `?`, from anywhere on the page but another dialog. Command or
  // Control with K is heard as it goes down to its target, because the search's own field keeps
  // the keys it is pressed with from going further up; `?` is heard on its way back up, so a
  // control with a use for it keeps it.
  const keysOpen = useRef(onKeys)
  useEffect(() => {
    keysOpen.current = onKeys
  })
  useEffect(() => {
    const inDialog = (event: KeyboardEvent) =>
      event.target instanceof Element && event.target.closest(DIALOG) !== null
    const onFind = (event: KeyboardEvent) => {
      if (!pressedAny(event, [SEARCH_USES.find])) return
      if (searchOpen()) closeSearch()
      else if (inDialog(event)) return
      else openSearch()
      event.preventDefault()
    }
    const onKeys = (event: KeyboardEvent) => {
      if (event.defaultPrevented || inDialog(event) || typingIn(event.target)) return
      if (!pressedAny(event, [SEARCH_USES.keys])) return
      event.preventDefault()
      keysOpen.current()
    }
    window.addEventListener('keydown', onFind, { capture: true })
    window.addEventListener('keydown', onKeys)
    return () => {
      window.removeEventListener('keydown', onFind, { capture: true })
      window.removeEventListener('keydown', onKeys)
      closeSearch()
    }
  }, [])

  // A command chosen runs once the search has left the page, after it gives focus back.
  useEffect(() => {
    if (open || chosen === null) return
    let frame = 0
    let timer = 0
    const wait = () => {
      if (searchDrawn()) {
        frame = requestAnimationFrame(wait)
        return
      }
      timer = window.setTimeout(() => {
        setChosen(null)
        chosen.run()
      }, 0)
    }
    wait()
    return () => {
      cancelAnimationFrame(frame)
      window.clearTimeout(timer)
    }
  }, [open, chosen])

  const help: StudioCommand[] = [
    {
      id: 'help:keys',
      label: 'Keyboard keys',
      group: GROUPS.help,
      words: ['shortcuts', 'hotkeys', 'see every key'],
      ...withHint(hintFor(SEARCH_USES.keys.id)),
      run: onKeys,
    },
    {
      id: 'help:tour',
      label: 'Show the tour',
      group: GROUPS.help,
      words: ['introduction', 'onboarding', 'guide', 'learn', 'start'],
      run: showTour,
    },
    {
      id: 'help:browsers',
      label: 'Browser support',
      group: GROUPS.help,
      words: ['chrome', 'safari', 'firefox', 'edge', 'folder', 'file'],
      run: onBrowserSupport,
    },
  ]
  const project: StudioCommand[] =
    slot === null
      ? []
      : [
          {
            id: 'screen:new',
            label: 'New screen',
            group: GROUPS.screens,
            words: ['add', 'page', 'template', 'create'],
            ...(slot.writable ? {} : { disabled: true }),
            run: () => setNewScreen(true),
          },
          ...keyCommands(slot),
          ...COMMAND_SOURCES.flatMap((source) => source(slot)),
        ]
  const commands = open
    ? shownCommands([...project, ...barCommands(sections), ...help], query, slot?.view.area ?? null)
    : []
  const items: CommandItem[] = commands.map((command) => ({
    id: command.id,
    label: command.label,
    group: command.group,
    ...withHint(command.hint),
    ...(command.disabled === true ? { disabled: true } : {}),
    onSelect: () => setChosen({ run: command.run }),
  }))

  return (
    <>
      <Command
        open={open}
        onOpenChange={(next) => (next ? openSearch() : closeSearch())}
        label={LABEL}
        placeholder="Find a command, a screen or a key"
        emptyMessage="No command matches those words."
        filter={false}
        onQueryChange={setQuery}
        items={items}
      />
      {slot === null ? null : (
        <NewScreenDialog {...slot} open={newScreen} onOpenChange={setNewScreen} />
      )}
    </>
  )
}

/** A hint, when there is one. */
const withHint = (hint: string | undefined): { hint?: string } =>
  hint === undefined ? {} : { hint }
