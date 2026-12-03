import { SectionNav } from '@polymorph/react-ui'

import { paths, SETTINGS_SECTIONS, type SettingsSection } from '../router'
import { SETTINGS } from '../words/settings'

export interface SettingsNavProps {
  /** The section whose page is open. */
  section: SettingsSection
}

/**
 * The links between the four settings pages, with the open one marked. Each page draws it first
 * under its header. Each section is a page with its own address, so it is a SectionNav and not
 * Tabs: the browser goes back to the last section, and a section opens in a new tab.
 */
export function SettingsNav({ section }: SettingsNavProps) {
  return (
    <SectionNav
      label={SETTINGS.nav.label}
      current={paths.settings(section)}
      items={SETTINGS_SECTIONS.map((each) => ({
        label: SETTINGS.nav.sections[each],
        href: paths.settings(each),
      }))}
    />
  )
}
