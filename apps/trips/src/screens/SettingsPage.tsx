import { useState } from 'react'

import { toast } from '@polymorph/react-ui'

import type { CurrencyCode } from '../data/types'
import { navigate, paths } from '../router'
import { useApp } from '../state/store'
import { chooseTheme, currentTheme, THEMES } from '../theme'
import { EXTRA } from '../words'
import { SettingsView } from './emitted/SettingsView'

/** Settings. Each change applies at once: there is nothing to save. */
export function SettingsPage() {
  const { data, state, dispatch } = useApp()
  const words = data.words.settings
  const [theme, setTheme] = useState(currentTheme)
  const [signingOut, setSigningOut] = useState(false)
  const [system = '', light = '', dark = ''] = words.modes

  return (
    <SettingsView
      words={words}
      extra={EXTRA.settings}
      title={data.words.tabs[3] ?? ''}
      name={state.name}
      onRename={(name) => {
        dispatch({ type: 'rename', name })
        toast.success(EXTRA.settings.renamed)
      }}
      theme={theme}
      themeOptions={[...THEMES]}
      onThemeChange={(next) => {
        if (next === null) return
        setTheme(next)
        void chooseTheme(next)
      }}
      modeMessages={{ system, light, dark }}
      notifyDelays={state.notifications.delays}
      onNotifyDelays={(on) => dispatch({ type: 'notify', key: 'delays', on })}
      notifyReminders={state.notifications.reminders}
      onNotifyReminders={(on) => dispatch({ type: 'notify', key: 'reminders', on })}
      notifyOffers={state.notifications.offers}
      onNotifyOffers={(on) => dispatch({ type: 'notify', key: 'offers', on })}
      currency={state.currency}
      currencyOptions={data.currencies.map((currency) => ({
        value: currency.code,
        label: `${currency.code} · ${currency.name}`,
      }))}
      onCurrencyChange={(code) => {
        if (code !== null) dispatch({ type: 'currency', code: code as CurrencyCode })
      }}
      signOutOpen={signingOut}
      onSignOutOpenChange={setSigningOut}
      onAskSignOut={() => setSigningOut(true)}
      onSignOut={() => {
        dispatch({ type: 'signOut' })
        navigate(paths.signIn)
      }}
    />
  )
}
