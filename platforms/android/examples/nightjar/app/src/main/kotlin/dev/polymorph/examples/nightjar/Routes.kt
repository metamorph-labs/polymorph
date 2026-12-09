// The routes of the emitted screens. Each reads the store, builds the model its
// screen's spec declares, and implements the screen's actions against the store
// and the router. The screens themselves (`*Screen.kt`, written by
// `pnpm emit:examples` from `Screens/*.json`) hold none of this.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCheckboxGroupOption
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFilterResultCount
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMModePreference
import dev.polymorph.ui.PMModeSwitchMessages
import dev.polymorph.ui.PMMultiSelectOption
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMToastTone

/* Sign in ------------------------------------------------------------------ */

@Composable
fun SignInRoute(app: Nightjar) {
    val people = app.catalog.accounts
    var account by rememberSaveable { mutableStateOf(people.first().id) }
    val state by app.console.state.collectAsState()
    val chosen = people.firstOrNull { it.id == account } ?: people.first()
    fun nameOf(person: Person) = state.settings.names[person.id] ?: person.name
    SignInScreen(
        model = SignInModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.SignIn.TITLE,
            description = Words.SignIn.DESCRIPTION,
            accountsLabel = Words.SignIn.ACCOUNTS,
            accounts = people.map { PMChoiceCardOption(value = it.id, label = nameOf(it), description = it.title) },
            account = chosen.id,
            continueLabel = Words.SignIn.submit(nameOf(chosen).substringBefore(' ')),
            footer = Words.SignIn.FOOTER,
            art = Art.NIGHT,
            artAlt = Words.SignIn.ART,
        ),
        actions = object : SignInActions {
            override fun onAccountChange(value: String) {
                account = value
            }
            override fun onContinue() = app.signIn(chosen.id)
        },
    )
}

/* Lists -------------------------------------------------------------------- */

private fun count(shown: Int, total: Int) = PMFilterResultCount(shown = shown.toDouble(), total = total.toDouble())

private fun empty(filtered: Boolean, emptyTitle: String, emptyBody: String, noneTitle: String, noneBody: String, icon: PMIconRole, onClear: () -> Unit) =
    if (filtered) {
        PMEmptyStateProps(
            title = emptyTitle,
            description = emptyBody,
            icon = PMIconRole.Search,
            action = { PMButton(label = Words.Logs.CLEAR, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Clear, onClick = onClear) },
        )
    } else {
        PMEmptyStateProps(title = noneTitle, description = noneBody, icon = icon)
    }

/** The service's numbers now, as Services and Overview write them. */
fun serviceRow(app: Nightjar, service: Service, live: Live, state: ConsoleState): ServiceRow {
    val sample = Metrics.sampleAt(service, state.env, live.now, live.effects)
    val health = Metrics.healthOf(service, sample)
    val version = Deploys.current(state.deploys, service.id, state.env, live.now)?.version ?: Words.Common.NONE
    return ServiceRow(
        id = service.id,
        name = service.name,
        detail = Words.Services.row(version, Format.rate(sample.rps), Format.percent(sample.errorRate), Format.millis(sample.p95)),
        team = service.team,
        health = Words.health(health),
        healthTone = healthLook(health).first,
        healthVariant = healthLook(health).second,
    )
}

@Composable
fun ServicesRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val filter by app.serviceFilter.collectAsState()
    val services = app.catalog.services.unlessHeldEmpty(app)
    val health = { service: Service -> Metrics.healthOf(service, Metrics.sampleAt(service, state.env, live.now, live.effects)) }
    val shown = Lists.services(services, health, filter)
    fun set(change: (ServiceFilter) -> ServiceFilter) {
        app.serviceFilter.value = change(app.serviceFilter.value)
    }
    ServicesScreen(
        model = ServicesModel(
            loadStatus = loadStatus(app, "services", empty = shown.isEmpty()),
            title = Words.Services.TITLE,
            description = Words.Services.description(services.size, Words.env(state.env)),
            refreshing = refreshing,
            emptyState = empty(
                filter.filtered,
                Words.Services.EMPTY_TITLE,
                Words.Services.EMPTY_BODY,
                Words.Services.NONE_TITLE,
                Words.Services.NONE_BODY,
                PMIconRole.Network,
            ) { set { ServiceFilter() } },
            words = ServicesWords(),
            isFiltered = filter.filtered,
            resultCount = count(shown.size, services.size),
            query = filter.query,
            team = filter.team ?: "",
            teamOptions = listOf(option("", Words.Services.ANY_TEAM)) + Metrics.teams(services).map { option(it, it) },
            health = filter.health?.name ?: "",
            healthOptions = listOf(option("", Words.Services.ANY_HEALTH)) + Health.entries.map { option(it.name, Words.health(it)) },
            tier = filter.tier?.key ?: "",
            tierOptions = listOf(option("", Words.Services.ANY_TIER)) + Tier.entries.map { option(it.key, Words.tier(it)) },
            services = shown.map { serviceRow(app, it, live, state) },
        ),
        actions = object : ServicesActions {
            override fun onRetry() = app.loads.retry("services")
            override fun onRefresh() = app.refresh()
            override fun onClear() = set { ServiceFilter() }
            override fun onQueryChange(value: String) = set { it.copy(query = value) }
            override fun onTeamChange(value: String?) = set { it.copy(team = value?.ifEmpty { null }) }
            override fun onHealthChange(value: String?) = set { it.copy(health = Health.entries.firstOrNull { h -> h.name == value }) }
            override fun onTierChange(value: String?) = set { it.copy(tier = Tier.entries.firstOrNull { t -> t.key == value }) }
            override fun onOpen(serviceId: String) = app.router.open(Destination.ServiceDetail(serviceId))
        },
    )
}

/** A deploy as a list row: what went where, who started it and when, and its status now. */
fun deployRow(app: Nightjar, deploy: Deploy, now: Long): DeployRow {
    val reading = Deploys.read(deploy, now)
    val by = app.console.nameOf(deploy.byId)
    val took = reading.endedAt?.let { Words.Deploys.took(Format.span(it - deploy.startedAt)) }
    val detail = if (reading.active) {
        val step = reading.steps.getOrNull(reading.stepIndex)
        listOfNotNull(
            Words.strategy(deploy.strategy),
            by,
            step?.let { "${Words.step(it)}, ${reading.percent}%" },
        ).joinToString(" · ")
    } else {
        Words.Deploys.row(Words.strategy(deploy.strategy), by, app.format().dayTime(deploy.startedAt), took)
    }
    val look = deployLook(reading.status)
    return DeployRow(
        id = deploy.id,
        title = "${app.console.serviceName(deploy.serviceId)} ${deploy.version}",
        detail = detail,
        status = Words.deployStatus(reading.status),
        statusTone = look.first,
        statusVariant = look.second,
    )
}

@Composable
fun DeploysRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val filter by app.deployFilter.collectAsState()
    val deploys = state.deploys.unlessHeldEmpty(app)
    val all = Lists.deploys(deploys, state.env, live.now, app.console::nameOf, DeployFilter())
    val shown = Lists.deploys(deploys, state.env, live.now, app.console::nameOf, filter)
    val pages = Lists.pageCount(shown.size)
    val page = filter.page.coerceIn(1, pages)
    fun set(change: (DeployFilter) -> DeployFilter) {
        app.deployFilter.value = change(app.deployFilter.value)
    }
    DeploysScreen(
        model = DeploysModel(
            loadStatus = loadStatus(app, "deploys", empty = shown.isEmpty()),
            title = Words.Deploys.TITLE,
            description = Words.Deploys.description(Format.count(all.size), Words.env(state.env)),
            refreshing = refreshing,
            emptyState = empty(
                filter.filtered,
                Words.Deploys.EMPTY_TITLE,
                Words.Deploys.EMPTY_BODY,
                Words.Deploys.NONE_TITLE,
                Words.Deploys.NONE_BODY,
                PMIconRole.Upload,
            ) { set { DeployFilter() } },
            words = DeploysWords(),
            isFiltered = filter.filtered,
            resultCount = count(shown.size, all.size),
            query = filter.query,
            service = filter.serviceId ?: "",
            serviceOptions = listOf(option("", Words.Deploys.ANY_SERVICE)) + app.catalog.services.sortedBy { it.name }.map { option(it.id, it.name) },
            status = filter.status?.name ?: "",
            statusOptions = listOf(option("", Words.Deploys.ANY_STATUS)) + DeployStatus.entries.map { option(it.name, Words.deployStatus(it)) },
            deploys = Lists.page(shown, page).map { deployRow(app, it, live.now) },
            page = page.toDouble(),
            pageCount = pages.toDouble(),
            paged = pages > 1,
        ),
        actions = object : DeploysActions {
            override fun onRetry() = app.loads.retry("deploys")
            override fun onRefresh() = app.refresh()
            override fun onStart() = app.startDeploy()
            override fun onClear() = set { DeployFilter() }
            override fun onQueryChange(value: String) = set { it.copy(query = value, page = 1) }
            override fun onServiceChange(value: String?) = set { it.copy(serviceId = value?.ifEmpty { null }, page = 1) }
            override fun onStatusChange(value: String?) = set { it.copy(status = DeployStatus.entries.firstOrNull { s -> s.name == value }, page = 1) }
            override fun onOpen(deployId: String) = app.router.open(Destination.DeployDetail(deployId))
            override fun onPageChange(page: Double) = set { it.copy(page = page.toInt()) }
        },
    )
}

@Composable
fun IncidentsRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val filter by app.incidentFilter.collectAsState()
    val incidents = state.incidents.unlessHeldEmpty(app)
    val shown = Lists.incidents(incidents, app.console::serviceName, filter)
    fun set(change: (IncidentFilter) -> IncidentFilter) {
        app.incidentFilter.value = change(app.incidentFilter.value)
    }
    val format = app.format()
    IncidentsScreen(
        model = IncidentsModel(
            loadStatus = loadStatus(app, "incidents", empty = shown.isEmpty()),
            title = Words.Incidents.TITLE,
            description = Words.Incidents.description(incidents.count { it.open }),
            refreshing = refreshing,
            emptyState = empty(
                filter.filtered,
                Words.Incidents.EMPTY_TITLE,
                Words.Incidents.EMPTY_BODY,
                Words.Incidents.NONE_TITLE,
                Words.Incidents.NONE_BODY,
                PMIconRole.Warning,
            ) { set { IncidentFilter() } },
            words = IncidentsWords(),
            isFiltered = filter.filtered,
            resultCount = count(shown.size, incidents.size),
            query = filter.query,
            severity = filter.severity?.key ?: "",
            severityOptions = listOf(option("", Words.Incidents.ANY_SEVERITY)) + Severity.entries.map { option(it.key, Words.severity(it)) },
            show = filter.show.name,
            showOptions = listOf(
                PMSegmentedControlOption(value = IncidentShow.All.name, label = Words.Incidents.ALL),
                PMSegmentedControlOption(value = IncidentShow.Open.name, label = Words.Incidents.OPEN),
                PMSegmentedControlOption(value = IncidentShow.Resolved.name, label = Words.Incidents.RESOLVED),
            ),
            incidents = shown.map { incident ->
                val lasted = Format.span((incident.resolvedAt ?: live.now) - incident.startedAt)
                val look = severityLook(incident.severity)
                IncidentRow(
                    id = incident.id,
                    title = incident.title,
                    detail = Words.Incidents.row(
                        incident.id,
                        incident.serviceIds.joinToString(", ") { app.console.serviceName(it) },
                        format.dayTime(incident.startedAt),
                        if (incident.open) "${Words.Incidents.ONGOING}, $lasted" else lasted,
                    ),
                    status = Words.incidentStatus(incident.status),
                    severity = Words.severity(incident.severity),
                    severityTone = look.first,
                    severityVariant = look.second,
                )
            },
        ),
        actions = object : IncidentsActions {
            override fun onRetry() = app.loads.retry("incidents")
            override fun onRefresh() = app.refresh()
            override fun onDeclare() = app.startIncident()
            override fun onClear() = set { IncidentFilter() }
            override fun onQueryChange(value: String) = set { it.copy(query = value) }
            override fun onSeverityChange(value: String?) = set { it.copy(severity = Severity.entries.firstOrNull { s -> s.key == value }) }
            override fun onShowChange(value: String) = set { it.copy(show = IncidentShow.entries.firstOrNull { s -> s.name == value } ?: IncidentShow.All) }
            override fun onOpen(incidentId: String) = app.router.open(Destination.IncidentDetail(incidentId))
        },
    )
}

/* More --------------------------------------------------------------------- */

@Composable
fun MoreRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val firing = state.rules.count { rule ->
        rule.env == state.env && app.catalog.service(rule.serviceId)?.let { Alerts.read(rule, it, live.now, live.effects).state } == RuleState.Firing
    }
    MoreScreen(
        model = MoreModel(
            loadStatus = PMLoadStatus.Ready,
            title = Words.More.TITLE,
            description = Words.More.DESCRIPTION,
            placesLabel = Words.More.PLACES,
            places = listOf(
                MoreRow("logs", Words.Nav.LOGS, Words.More.LOGS, PMIconRole.Terminal),
                MoreRow("alerts", Words.Nav.ALERTS, if (firing > 0) Words.More.alertsFiring(firing) else Words.More.ALERTS, PMIconRole.Notification),
                MoreRow("access", Words.Nav.ACCESS, Words.More.ACCESS, PMIconRole.Key),
                MoreRow("audit", Words.Nav.AUDIT, Words.More.AUDIT, PMIconRole.Ledger),
                MoreRow("settings", Words.Nav.SETTINGS, Words.More.SETTINGS, PMIconRole.Settings),
            ),
            emptyState = PMEmptyStateProps(title = Words.More.TITLE),
        ),
        actions = object : MoreActions {
            override fun onPlace(id: String) = app.router.open(
                when (id) {
                    "logs" -> Destination.Logs
                    "alerts" -> Destination.Alerts
                    "access" -> Destination.Access
                    "audit" -> Destination.Audit
                    else -> Destination.Settings
                },
            )
        },
    )
}

/* Forms -------------------------------------------------------------------- */

private val fieldLabels = mapOf(
    "service" to Words.NewDeploy.SERVICE,
    "version" to Words.NewDeploy.VERSION,
    "bake" to Words.NewDeploy.BAKE,
)

/** The faults a form shows once it was tried, as the error summary lists them. */
private fun summary(faults: Map<String, String>, tried: Boolean): List<PMErrorSummaryError> =
    if (!tried) emptyList() else faults.map { (field, message) -> PMErrorSummaryError(label = message, fieldId = field) }

@Composable
fun NewDeployRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val held by app.deployDraft.collectAsState()
    val draft = held.draft
    BackHandler { app.router.back() }
    val faults = Forms.deployFaults(draft, state.deploys, live.now)
    val shown = if (held.tried) faults else emptyMap()
    val service = draft.serviceId?.let { app.catalog.service(it) }
    val running = draft.serviceId?.let { Deploys.current(state.deploys, it, draft.env, live.now) }
    val releases = draft.serviceId?.let { app.console.releasesOf(it).reversed() } ?: emptyList()
    fun set(change: (DeployDraft) -> DeployDraft) {
        app.deployDraft.value = app.deployDraft.value.let { it.copy(draft = change(it.draft)) }
    }
    val chosen = draft.version
    NewDeployScreen(
        model = NewDeployModel(
            loadStatus = PMLoadStatus.Ready,
            words = NewDeployWords(),
            errors = summary(faults.filterKeys { it in fieldLabels }, held.tried),
            serviceId = draft.serviceId,
            serviceOptions = app.catalog.services.sortedBy { it.name }.map { option(it.id, it.name, it.team) },
            serviceError = shown["service"],
            env = draft.env.key,
            envOptions = Env.entries.map { PMRadioOption(value = it.key, label = Words.env(it)) },
            version = chosen,
            versionOptions = releases.map { release ->
                val label = Words.Service.releaseOption(release.version, release.message)
                option(release.version, if (release.version == running?.version) "$label (${Words.NewDeploy.RUNNING})" else label)
            },
            versionError = shown["version"],
            versionHelp = if (service == null) Words.NewDeploy.ERROR_SERVICE else Words.NewDeploy.versionHelp(running?.version),
            strategy = draft.strategy.key,
            strategyOptions = listOf(
                PMRadioOption(value = Strategy.Rolling.key, label = Words.NewDeploy.ROLLING),
                PMRadioOption(value = Strategy.Canary.key, label = Words.NewDeploy.CANARY),
            ),
            canary = draft.strategy == Strategy.Canary,
            bakeSeconds = draft.bakeSeconds?.toDouble(),
            bakeError = shown["bake"],
            note = draft.note,
            hasSummary = service != null && chosen != null && faults.isEmpty(),
            summary = if (service != null && chosen != null) {
                Words.NewDeploy.summary(service.name, chosen, Words.env(draft.env), running?.version, Metrics.instanceCount(service, draft.env))
            } else {
                ""
            },
        ),
        actions = object : NewDeployActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onSubmit() {
                app.deployDraft.value = held.copy(tried = true)
                if (faults.isNotEmpty() || service == null || chosen == null) return
                val id = app.console.startDeploy(draft)
                app.tick()
                app.notify(Words.NewDeploy.started(service.name, chosen), PMToastTone.Success)
                app.router.replace(Destination.DeployDetail(id))
            }
            override fun onServiceChange(value: String?) = set { it.copy(serviceId = value, version = null) }
            override fun onEnvChange(value: String) = set { it.copy(env = Env.of(value)) }
            override fun onVersionChange(value: String?) = set { it.copy(version = value) }
            override fun onStrategyChange(value: String) = set { it.copy(strategy = Strategy.of(value)) }
            override fun onBakeChange(value: Double?) = set { it.copy(bakeSeconds = value?.toInt()) }
            override fun onNoteChange(value: String) = set { it.copy(note = value) }
        },
    )
}

@Composable
fun NewIncidentRoute(app: Nightjar) {
    val held by app.incidentDraft.collectAsState()
    val draft = held.draft
    BackHandler { app.router.back() }
    val faults = Forms.incidentFaults(draft)
    val shown = if (held.tried) faults else emptyMap()
    fun set(change: (IncidentDraft) -> IncidentDraft) {
        app.incidentDraft.value = app.incidentDraft.value.let { it.copy(draft = change(it.draft)) }
    }
    NewIncidentScreen(
        model = NewIncidentModel(
            loadStatus = PMLoadStatus.Ready,
            words = NewIncidentWords(),
            errors = summary(faults, held.tried),
            name = draft.title,
            nameError = shown["name"],
            severity = draft.severity.key,
            severityOptions = Severity.entries.map { PMRadioOption(value = it.key, label = Words.severity(it)) },
            severityHelp = Words.severityHelp(draft.severity),
            env = draft.env.key,
            envOptions = Env.entries.map { option(it.key, Words.env(it)) },
            services = draft.serviceIds,
            serviceOptions = app.catalog.services.sortedBy { it.name }.map { PMMultiSelectOption(value = it.id, label = it.name, description = it.team) },
            servicesError = shown["services"],
            summary = draft.summary,
            summaryError = shown["summary"],
        ),
        actions = object : NewIncidentActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onSubmit() {
                app.incidentDraft.value = held.copy(tried = true)
                if (faults.isNotEmpty()) return
                val id = app.console.declare(draft)
                app.tick()
                app.notify(Words.NewIncident.declared(id), PMToastTone.Warning)
                app.router.replace(Destination.IncidentDetail(id))
            }
            override fun onNameChange(value: String) = set { it.copy(title = value) }
            override fun onSeverityChange(value: String) = set { it.copy(severity = Severity.of(value)) }
            override fun onEnvChange(value: String?) = set { it.copy(env = Env.of(value)) }
            override fun onServicesChange(value: List<String>) = set { it.copy(serviceIds = value) }
            override fun onSummaryChange(value: String) = set { it.copy(summary = value) }
        },
    )
}

private const val NEVER = "never"

@Composable
fun NewTokenRoute(app: Nightjar) {
    val held by app.tokenDraft.collectAsState()
    val draft = held.draft
    BackHandler { app.router.back() }
    val faults = Forms.tokenFaults(draft)
    val shown = if (held.tried) faults else emptyMap()
    fun set(change: (TokenDraft) -> TokenDraft) {
        app.tokenDraft.value = app.tokenDraft.value.let { it.copy(draft = change(it.draft)) }
    }
    NewTokenScreen(
        model = NewTokenModel(
            loadStatus = PMLoadStatus.Ready,
            words = NewTokenWords(),
            errors = summary(faults, held.tried),
            name = draft.name,
            nameError = shown["name"],
            scopes = draft.scopes,
            scopeOptions = app.catalog.scopes.map { PMCheckboxGroupOption(value = it.value, label = it.value, description = it.label) },
            scopesError = shown["scopes"],
            expiry = draft.expiresInDays?.toString() ?: NEVER,
            expiryOptions = listOf(
                PMRadioOption(value = "30", label = Words.Access.EXPIRY_30),
                PMRadioOption(value = "90", label = Words.Access.EXPIRY_90),
                PMRadioOption(value = NEVER, label = Words.Access.EXPIRY_NEVER),
            ),
        ),
        actions = object : NewTokenActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onSubmit() {
                app.tokenDraft.value = held.copy(tried = true)
                if (faults.isNotEmpty()) return
                val id = app.console.createToken(draft.name, draft.scopes, draft.expiresInDays)
                app.router.back()
                app.secretShown.value = SecretShown(id, SecretShown.Kind.Created)
            }
            override fun onNameChange(value: String) = set { it.copy(name = value) }
            override fun onScopesChange(value: List<String>) = set { it.copy(scopes = value) }
            override fun onExpiryChange(value: String) = set { it.copy(expiresInDays = value.toIntOrNull()) }
        },
    )
}

/* Settings ----------------------------------------------------------------- */

@Composable
fun SettingsRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val me = state.accountId?.let { app.catalog.person(it) } ?: return
    var resetOpen by remember { mutableStateOf(false) }
    var signOutOpen by remember { mutableStateOf(false) }
    var nameError by remember { mutableStateOf<String?>(null) }
    val settings = state.settings
    BackHandler { app.router.back() }
    fun set(change: (Settings) -> Settings) = app.console.setSettings(change)
    SettingsScreen(
        model = SettingsModel(
            loadStatus = PMLoadStatus.Ready,
            words = SettingsWords(),
            name = app.console.nameOf(me.id),
            nameError = nameError,
            role = me.title,
            pairing = settings.pairing,
            pairingOptions = Pairings.options,
            mode = when (settings.mode) {
                ModeChoice.System -> PMModePreference.System
                ModeChoice.Light -> PMModePreference.Light
                ModeChoice.Dark -> PMModePreference.Dark
            },
            modeMessages = PMModeSwitchMessages(system = Words.Settings.MODE_SYSTEM, light = Words.Settings.MODE_LIGHT, dark = Words.Settings.MODE_DARK),
            density = settings.density.key,
            densityOptions = Density.entries.map { option(it.key, Words.Settings.density(it)) },
            env = state.env.key,
            envOptions = Env.entries.map { option(it.key, Words.env(it)) },
            clock = settings.clock.key,
            clockOptions = listOf(
                PMSegmentedControlOption(value = ClockZone.Local.key, label = Words.Settings.CLOCK_LOCAL),
                PMSegmentedControlOption(value = ClockZone.Utc.key, label = Words.Settings.CLOCK_UTC),
            ),
            window = settings.window.key,
            windowOptions = WindowId.entries.map { option(it.key, Words.window(it)) },
            wrap = settings.wrapLogs,
            live = state.live,
            notifyDeploys = settings.notifyDeploys,
            notifyIncidents = settings.notifyIncidents,
            resetOpen = resetOpen,
            signOutOpen = signOutOpen,
        ),
        actions = object : SettingsActions {
            override fun onBack() {
                app.router.back()
            }
            override fun onNameCommit(value: String) {
                if (value.isBlank()) {
                    nameError = Words.Settings.NAME_ERROR
                    return
                }
                nameError = null
                app.console.rename(value.trim())
                app.notify(Words.Settings.RENAMED, PMToastTone.Success)
            }
            override fun onPairingChange(value: String?) {
                value?.let { pairing -> set { it.copy(pairing = pairing) } }
            }
            override fun onModeChange(value: PMModePreference) = set {
                it.copy(
                    mode = when (value) {
                        PMModePreference.System -> ModeChoice.System
                        PMModePreference.Light -> ModeChoice.Light
                        PMModePreference.Dark -> ModeChoice.Dark
                    },
                )
            }
            override fun onDensityChange(value: String?) = set { it.copy(density = Density.of(value)) }
            override fun onEnvChange(value: String?) {
                value?.let { app.setEnv(Env.of(it)) }
            }
            override fun onClockChange(value: String) = set { it.copy(clock = ClockZone.of(value)) }
            override fun onWindowChange(value: String?) = set { it.copy(window = WindowId.of(value)) }
            override fun onWrapChange(next: Boolean) = set { it.copy(wrapLogs = next) }
            override fun onLiveChange(next: Boolean) = app.setLive(next)
            override fun onNotifyDeploysChange(next: Boolean) = set { it.copy(notifyDeploys = next) }
            override fun onNotifyIncidentsChange(next: Boolean) = set { it.copy(notifyIncidents = next) }
            override fun onResetAsk() {
                resetOpen = true
            }
            override fun onResetOpenChange(open: Boolean) {
                resetOpen = open
            }
            override fun onReset() {
                resetOpen = false
                app.reset()
            }
            override fun onSignOutAsk() {
                signOutOpen = true
            }
            override fun onSignOutOpenChange(open: Boolean) {
                signOutOpen = open
            }
            override fun onSignOut() {
                signOutOpen = false
                app.signOut()
            }
        },
    )
}
