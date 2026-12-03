import { useMemo, useState } from 'react'

import {
  Button,
  DurationInput,
  ErrorSummary,
  FormField,
  FormPage,
  RadioGroup,
  Select,
  Stack,
  Text,
  Textarea,
  toast,
} from '@polymorph/react-ui'

import { SERVICES } from '../data/catalog'
import { ENVIRONMENTS, type EnvId } from '../data/types'
import { currentDeploy, isActive, readDeploy } from '../logic/deploys'
import { instanceCount } from '../logic/metrics'
import { navigate, paths, useQuery } from '../router'
import { useApp, useLive } from '../state/store'
import { ENV_LABEL, NEW_DEPLOY } from '../words'

const IDS = { service: 'deploy-service', version: 'deploy-version', bake: 'deploy-bake' } as const
type Field = keyof typeof IDS

/** The form that starts a deploy: what, where, how, and a note for the trail. */
export function NewDeployPage() {
  const { state, releases, service, startDeploy } = useApp()
  const { now } = useLive()
  const asked = useQuery('service')
  const [serviceId, setServiceId] = useState<string | null>(
    asked !== null && service(asked) !== undefined ? asked : null,
  )
  const [env, setEnv] = useState<EnvId>(state.env)
  const [version, setVersion] = useState<string | null>(null)
  const [strategy, setStrategy] = useState<'rolling' | 'canary'>('rolling')
  const [bake, setBake] = useState<number | null>(60)
  const [note, setNote] = useState('')
  const [tried, setTried] = useState(false)
  const words = NEW_DEPLOY

  const chosen = serviceId === null ? undefined : service(serviceId)
  const own = useMemo(
    () => releases.filter((release) => release.serviceId === serviceId).reverse(),
    [releases, serviceId],
  )
  const running = serviceId === null ? null : currentDeploy(state.deploys, serviceId, env, now)
  const busy =
    serviceId !== null &&
    state.deploys.some(
      (deploy) =>
        deploy.serviceId === serviceId &&
        deploy.env === env &&
        isActive(readDeploy(deploy, now).status),
    )

  const faults: Partial<Record<Field, string>> = {}
  if (serviceId === null) faults.service = words.errors.service
  else if (busy) faults.service = words.errors.busy
  if (version === null) faults.version = words.errors.version
  else if (running !== null && running.version === version)
    faults.version = words.errors.same(version)
  if (strategy === 'canary' && (bake === null || bake < 10 || bake > 1800))
    faults.bake = words.errors.bake
  const shown = tried ? faults : {}

  const submit = () => {
    setTried(true)
    if (
      Object.keys(faults).length > 0 ||
      serviceId === null ||
      version === null ||
      chosen === undefined
    )
      return
    const id = startDeploy({
      serviceId,
      env,
      version,
      strategy,
      bakeSeconds: bake ?? 60,
      note: note.trim(),
    })
    toast.success(words.started(chosen.name, version))
    navigate(paths.deploy(id))
  }

  return (
    <FormPage
      title={words.title}
      description={words.description}
      backLabel={words.back}
      onBack={() => navigate(paths.deploys)}
      onSubmit={submit}
      actions={
        <>
          <Button
            variant="ghost"
            tone="neutral"
            label={words.cancel}
            onClick={() => navigate(paths.deploys)}
          />
          <Button type="submit" label={words.submit} />
        </>
      }
    >
      <Stack gap={5}>
        <ErrorSummary
          title={words.errorsTitle}
          errors={(Object.keys(IDS) as Field[]).flatMap((field) => {
            const label = shown[field]
            return label === undefined ? [] : [{ fieldId: IDS[field], label }]
          })}
        />
        <FormField id={IDS.service} label={words.service} required error={shown.service}>
          <Select
            placeholder={words.servicePlaceholder}
            options={SERVICES.map((each) => ({
              value: each.id,
              label: each.name,
              description: each.summary,
            }))}
            value={serviceId}
            onChange={(value) => {
              setServiceId(value)
              setVersion(null)
            }}
          />
        </FormField>
        <FormField label={words.environment} required>
          <Select
            options={ENVIRONMENTS.map((value) => ({ value, label: ENV_LABEL[value] }))}
            value={env}
            onChange={(value) => {
              if (value !== null) setEnv(value as EnvId)
            }}
          />
        </FormField>
        <FormField
          id={IDS.version}
          label={words.version}
          required
          description={serviceId === null ? undefined : words.versionHelp(running?.version ?? null)}
          error={shown.version}
        >
          <Select
            placeholder={words.versionPlaceholder}
            disabled={serviceId === null}
            options={own.map((release) => ({
              value: release.version,
              label:
                release.version === running?.version
                  ? `${release.version} (${words.running})`
                  : release.version,
              description: release.message,
            }))}
            value={version}
            onChange={setVersion}
          />
        </FormField>
        <FormField label={words.strategy}>
          <RadioGroup
            options={[
              { value: 'rolling', label: words.strategies.rolling },
              { value: 'canary', label: words.strategies.canary },
            ]}
            value={strategy}
            onChange={(value) => setStrategy(value as 'rolling' | 'canary')}
          />
        </FormField>
        {strategy === 'canary' ? (
          <FormField
            id={IDS.bake}
            label={words.bake}
            description={words.bakeHelp}
            error={shown.bake}
          >
            <DurationInput value={bake} onChange={setBake} units={['minutes', 'seconds']} />
          </FormField>
        ) : null}
        <FormField label={words.note} description={words.noteHelp}>
          <Textarea value={note} onChange={setNote} placeholder={words.notePlaceholder} rows={3} />
        </FormField>
        {chosen !== undefined && version !== null ? (
          <Text tone="secondary">
            {words.summary(
              chosen.name,
              version,
              ENV_LABEL[env],
              running?.version ?? null,
              instanceCount(chosen, env),
            )}
          </Text>
        ) : null}
      </Stack>
    </FormPage>
  )
}
