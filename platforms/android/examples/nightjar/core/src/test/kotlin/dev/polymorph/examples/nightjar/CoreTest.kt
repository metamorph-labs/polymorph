package dev.polymorph.examples.nightjar

import kotlin.math.abs
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue
import kotlinx.coroutines.test.runTest

class CoreTest {
    private val seed = Seed.bundled()
    private val start = 1_765_292_400_000L

    /** A clock the test moves by hand. */
    private class Clock(var now: Long) {
        fun advance(ms: Long) {
            now += ms
        }
    }

    private class Memory(var text: String? = null) : Storage {
        override fun read() = text
        override fun write(text: String) {
            this.text = text
        }
    }

    private fun console(clock: Clock = Clock(start), storage: Storage? = null) = Console(seed, storage, clock::now)

    private fun effects(console: Console): List<Effect> {
        val state = console.state.value
        return Deploys.effects(state.deploys, console.now()) + Metrics.incidentEffects(state.incidents)
    }

    private fun health(console: Console, serviceId: String): Health {
        val service = seed.catalog.service(serviceId)!!
        return Metrics.healthOf(service, Metrics.sampleAt(service, Env.Production, console.now(), effects(console)))
    }

    @Test
    fun theRandomNumbersAreTheWebAppsOwn() {
        // The values `apps/ops/src/logic/random.ts` draws for the same keys.
        assertEquals(3_919_357_030L, Random.hash("rates:production"))
        assertEquals(0.5813607128802687, Random.unit("abc"), 1e-15)
        assertEquals(-0.08629588021013745, Random.drift("k", 123_456_789, 90_000), 1e-12)
        assertEquals(0.13661094312556088, Random.stream("x")(), 1e-15)
        assertEquals("qmjtdgvm35", Random.token("seed:t-1", 10))
        assertEquals("nj_qmjtdg", Random.secretFor("seed:t-1").first)
    }

    @Test
    fun theSeedIsTheWebAppsHistory() {
        val state = console().state.value
        assertEquals(12, seed.catalog.services.size)
        assertEquals(3, seed.catalog.accounts.size)
        assertEquals(5, state.incidents.size)
        assertEquals(9, state.rules.size)
        assertEquals(5, state.tokens.size)
        assertTrue(state.audit.size > 250)
        assertTrue(state.openIncidents.isEmpty())
    }

    @Test
    fun onArrivalRatesIsDegradedAndOneDeployIsRunning() {
        val console = console()
        val state = console.state.value
        assertEquals(Health.Degraded, health(console, "rates"))
        val healthy = seed.catalog.services.count { health(console, it.id) == Health.Healthy }
        assertEquals(11, healthy)
        val running = state.deploys.filter { Deploys.read(it, console.now()).active }
        assertEquals(listOf("labels"), running.map { it.serviceId })
        // The rates rule fires, and only it.
        val firing = state.rules.filter { rule ->
            Alerts.read(rule, seed.catalog.service(rule.serviceId)!!, console.now(), effects(console)).state == RuleState.Firing
        }
        assertEquals(listOf("r-1"), firing.map { it.id })
    }

    @Test
    fun aRollbackEndsTheRegression() {
        val clock = Clock(start)
        val console = console(clock)
        val faulty = console.state.value.deploys.first { it.regression != null }
        val rollbackId = assertNotNull(console.rollBack(faulty.id))
        val rollback = console.state.value.deploy(rollbackId)!!
        assertEquals("2.40.3", rollback.version)
        assertEquals(DeployStatus.Running, Deploys.read(rollback, clock.now).status)
        assertEquals("deploy.rolled_back", console.state.value.audit.first().action)
        // A second rollback of the same deploy is refused.
        assertNull(console.rollBack(faulty.id))
        clock.advance(25_000)
        assertEquals(DeployStatus.Succeeded, Deploys.read(console.state.value.deploy(rollbackId)!!, clock.now).status)
        assertEquals(DeployStatus.RolledBack, Deploys.read(console.state.value.deploy(faulty.id)!!, clock.now).status)
        assertEquals(Health.Healthy, health(console, "rates"))
        val ended = console.settle()
        assertTrue(ended.any { it.deploy.id == rollbackId && it.status == DeployStatus.Succeeded })
        assertEquals("deploy.finished", console.state.value.audit.first().action)
        assertTrue(console.settle().isEmpty())
    }

    @Test
    fun aPausedDeployStopsItsClock() {
        val clock = Clock(start)
        val console = console(clock)
        console.signIn("tomasz")
        val id = console.startDeploy(DeployDraft(serviceId = "search", env = Env.Staging, version = "0.49.0"))
        clock.advance(5_000)
        console.setPaused(id, true)
        val before = Deploys.read(console.state.value.deploy(id)!!, clock.now)
        clock.advance(60_000)
        val after = Deploys.read(console.state.value.deploy(id)!!, clock.now)
        assertEquals(DeployStatus.Paused, after.status)
        assertEquals(before.elapsedMs, after.elapsedMs)
        console.setPaused(id, false)
        clock.advance(40_000)
        assertEquals(DeployStatus.Succeeded, Deploys.read(console.state.value.deploy(id)!!, clock.now).status)
        assertEquals("tomasz", console.state.value.deploy(id)!!.byId)
    }

    @Test
    fun pausingLiveDataFreezesTheMoment() {
        val clock = Clock(start)
        val console = console(clock)
        console.setLive(false)
        clock.advance(60_000)
        assertEquals(start, console.now())
        console.setLive(true)
        assertEquals(start + 60_000, console.now())
    }

    @Test
    fun anIncidentIsDeclaredUpdatedResolvedAndReopened() {
        val console = console()
        console.signIn("leilani")
        val id = console.declare(IncidentDraft(title = "Quotes failing", severity = Severity.Sev1, serviceIds = listOf("rates"), summary = "Checkout quotes fail."))
        assertEquals("INC-142", id)
        assertEquals(listOf(id), console.state.value.openIncidents.map { it.id })
        console.updateIncident(id, IncidentStatus.Identified, "The currency table.")
        console.updateIncident(id, IncidentStatus.Resolved, "Rolled back.")
        assertTrue(console.state.value.openIncidents.isEmpty())
        console.reopen(id)
        val incident = console.state.value.incident(id)!!
        assertEquals(IncidentStatus.Identified, incident.status)
        assertEquals(2, incident.updates.size)
        assertEquals("incident.reopened", console.state.value.audit.first().action)
    }

    @Test
    fun aRuleIsSavedDeletedAndRestoredInItsPlace() {
        val console = console()
        assertEquals(
            setOf(RuleField.Name, RuleField.Service, RuleField.Threshold),
            Alerts.faults(RuleDraft()).keys,
        )
        assertEquals(Fault.Range, Alerts.faults(RuleDraft(name = "x", serviceId = "rates", threshold = 120.0))[RuleField.Threshold])
        val id = console.saveRule(null, RuleDraft(name = "Search latency", serviceId = "search", metric = Metric.P95, threshold = 90.0))
        assertEquals(10, console.state.value.rules.size)
        val (rule, index) = console.deleteRule("r-3")!!
        assertEquals(10 - 1, console.state.value.rules.size)
        console.restoreRule(rule, index)
        assertEquals("r-3", console.state.value.rules[2].id)
        console.mute(id, Console.MUTE_MS)
        val muted = console.state.value.rule(id)!!
        assertEquals(RuleState.Muted, Alerts.read(muted, seed.catalog.service("search")!!, console.now(), emptyList()).state)
    }

    @Test
    fun aTokenIsCreatedRotatedRevokedAndRestored() {
        val clock = Clock(start)
        val console = console(clock)
        val id = console.createToken("Nightly export", listOf("metrics:read"), 30)
        val token = console.state.value.token(id)!!
        assertTrue(token.secret.startsWith(token.prefix))
        clock.advance(1_000)
        console.rotate(id)
        val rotated = console.state.value.token(id)!!
        assertTrue(rotated.secret != token.secret)
        val (revoked, index) = console.revoke(id)!!
        assertNull(console.state.value.token(id))
        console.restoreToken(revoked, index)
        assertEquals(id, console.state.value.tokens.last().id)
    }

    @Test
    fun theStateSurvivesARelaunch() {
        val clock = Clock(start)
        val storage = Memory()
        val first = console(clock, storage)
        first.signIn("imani")
        first.setEnv(Env.Staging)
        first.setSettings { it.copy(clock = ClockZone.Utc, pairing = "press/carmine") }
        val id = first.declare(IncidentDraft(title = "A", serviceIds = listOf("auth"), summary = "B"))
        first.restart("rates:production:0", "rates-abc", "rates")
        clock.advance(Metrics.DAY)
        val again = console(clock, storage)
        val state = again.state.value
        assertEquals("imani", state.accountId)
        assertEquals(Env.Staging, state.env)
        assertEquals(ClockZone.Utc, state.settings.clock)
        assertEquals("press/carmine", state.settings.pairing)
        assertNotNull(state.incident(id))
        assertEquals(start, state.restarts["rates:production:0"])
        assertEquals(first.state.value.deploys, state.deploys)
        assertEquals(first.state.value.audit, state.audit)
    }

    @Test
    fun resetKeepsTheAccountAndTheLook() {
        val clock = Clock(start)
        val console = console(clock)
        console.signIn("tomasz")
        console.setSettings { it.copy(mode = ModeChoice.Light) }
        console.declare(IncidentDraft(title = "A", serviceIds = listOf("auth"), summary = "B"))
        clock.advance(Metrics.HOUR)
        console.reset()
        val state = console.state.value
        assertEquals("tomasz", state.accountId)
        assertEquals(ModeChoice.Light, state.settings.mode)
        assertTrue(state.openIncidents.isEmpty())
        assertEquals(start + Metrics.HOUR, state.seededAt)
    }

    @Test
    fun theAuditTrailPagesByCursor() {
        val events = console().state.value.audit
        val head = Audit.window(events, null)
        assertEquals(20, head.events.size)
        assertNull(head.previous)
        val older = Audit.window(events, Cursor.After(head.next!!))
        assertEquals(21, older.first)
        val back = Audit.window(events, Cursor.Before(older.previous!!))
        assertEquals(head.events, back.events)
        val deploys = Audit.filter(events, AuditFilter(kind = "deploy"))
        assertTrue(deploys.all { it.action.startsWith("deploy.") })
    }

    @Test
    fun configurationsDifferByTheReleasesBetweenThem() {
        val console = console()
        val rates = seed.catalog.service("rates")!!
        val releases = console.releasesOf("rates")
        val before = Config.at(rates, Env.Production, releases, "2.40.3")
        val after = Config.at(rates, Env.Production, releases, "2.41.0")
        assertTrue("pricing-cache" in Config.text(after))
        assertTrue("pricing-cache" !in Config.text(before))
        val (old, new) = Config.codeBetween(releases, "2.40.3", "2.41.0")
        assertTrue("carrierApi.currencyTable" in old)
        assertTrue("pricingCache" in new)
        assertEquals(1, Config.releasesBetween(releases, "2.41.0", "2.40.3").size)
    }

    @Test
    fun theLogsShowTheRatesFault() {
        val console = console()
        val now = console.now()
        val lines = Logs.between(seed.catalog.services, Env.Production, now - 10 * Metrics.MINUTE, now, effects(console))
        assertTrue(lines.size > 500)
        val rates = Logs.filter(lines, LogFilter(serviceId = "rates", level = LogLevel.Error))
        assertTrue(rates.any { "currency table missing" in it.text })
        assertEquals(lines.sortedBy { it.at }, lines)
    }

    @Test
    fun aDeployWritesItsOutputAsItRuns() {
        val console = console()
        val running = console.state.value.deploys.first { it.serviceId == "labels" && !it.settled }
        val output = Logs.deployOutput(running, "labels", console.now())
        assertTrue(output.first().text.startsWith("Resolving registry.parcelwise.example/labels:"))
        assertTrue(output.none { "is live in" in it.text })
    }

    @Test
    fun theWordsWriteNumbersAsTheWebDoes() {
        assertEquals("4m 12s", Format.span(252_000))
        assertEquals("3h 10m", Format.span(11_400_000))
        assertEquals("32s ago", Format.ago(0, 32_000))
        assertEquals("1.8K/s", Format.rate(1840.0))
        assertEquals("54/s", Format.rate(54.0))
        assertEquals("0.26%", Format.percent(0.0026))
        assertEquals("12.4%", Format.percent(0.124))
        assertEquals("1.42 s", Format.millis(1420.0))
        assertEquals("+012s", Format.offset(12_400))
        assertEquals("Error rate above 2% for 2m", Words.condition(console().state.value.rule("r-1")!!))
        val format = Format(ClockZone.Utc)
        assertEquals("15:00", format.clockTime(start))
        assertTrue(abs(Metrics.busyness(start) - 0.9935) < 0.01)
    }

    @Test
    fun aHoldKeepsEveryScreenInItsState() = runTest {
        val loads = LoadsStore(loadMillis = 0)
        loads.hold(LoadsStore.holdOf("failed"))
        loads.load("services")
        assertEquals(Load.Failed, LoadsStore.status(loads.state.value, "services"))
        loads.retry("services")
        loads.load("services")
        assertEquals(Load.Ready, LoadsStore.status(loads.state.value, "services"))
    }
}

class ListsTest {
    private val seed = Seed.bundled()
    private val now = 1_765_292_400_000L
    private val history = seed.history(now)

    @Test
    fun servicesFilterAndPutTheUnhealthyFirst() {
        val effects = Deploys.effects(history.deploys, now)
        val health = { service: Service -> Metrics.healthOf(service, Metrics.sampleAt(service, Env.Production, now, effects)) }
        val all = Lists.services(seed.catalog.services, health, ServiceFilter())
        assertEquals("rates", all.first().id)
        assertEquals(listOf("gateway", "scheduler"), Lists.services(seed.catalog.services, health, ServiceFilter(team = "Platform")).map { it.id }.sorted())
        assertEquals(listOf("rates"), Lists.services(seed.catalog.services, health, ServiceFilter(health = Health.Degraded)).map { it.id })
        assertEquals(2, Lists.services(seed.catalog.services, health, ServiceFilter(query = "rust")).size)
    }

    @Test
    fun deploysPageByFifteenNewestFirst() {
        val production = Lists.deploys(history.deploys, Env.Production, now, { it }, DeployFilter())
        assertEquals("labels", production.first().serviceId)
        assertEquals(15, Lists.page(production, 1).size)
        assertEquals(Lists.pageCount(production.size), (production.size + 14) / 15)
        val running = Lists.deploys(history.deploys, Env.Production, now, { it }, DeployFilter(status = DeployStatus.Running))
        assertEquals(1, running.size)
    }

    @Test
    fun incidentsFilterByStateSeverityAndService() {
        val resolved = Lists.incidents(history.incidents, { it }, IncidentFilter(show = IncidentShow.Resolved))
        assertEquals(5, resolved.size)
        assertEquals(0, Lists.incidents(history.incidents, { it }, IncidentFilter(show = IncidentShow.Open)).size)
        assertEquals(listOf("INC-138"), Lists.incidents(history.incidents, { it }, IncidentFilter(severity = Severity.Sev1)).map { it.id })
        assertEquals(1, Lists.incidents(history.incidents, { it }, IncidentFilter(query = "webhooks")).size)
    }
}

class FormsTest {
    private val seed = Seed.bundled()
    private val now = 1_765_292_400_000L
    private val history = seed.history(now)

    @Test
    fun aDeployNeedsAServiceAReleaseAndAFreeEnvironment() {
        assertEquals(setOf("service", "version"), Forms.deployFaults(DeployDraft(), history.deploys, now).keys)
        val running = Deploys.current(history.deploys, "rates", Env.Production, now)!!
        val same = Forms.deployFaults(DeployDraft(serviceId = "rates", version = running.version), history.deploys, now)
        assertEquals(Words.NewDeploy.errorSame(running.version), same["version"])
        val busy = Forms.deployFaults(DeployDraft(serviceId = "labels", version = "x"), history.deploys, now)
        assertEquals(Words.NewDeploy.ERROR_BUSY, busy["service"])
        val bake = Forms.deployFaults(DeployDraft(serviceId = "rates", version = "x", strategy = Strategy.Canary, bakeSeconds = 5), history.deploys, now)
        assertEquals(setOf("bake"), bake.keys)
    }

    @Test
    fun anIncidentAndATokenSayWhatIsMissing() {
        assertEquals(listOf("name", "services", "summary"), Forms.incidentFaults(IncidentDraft()).keys.toList())
        assertEquals(emptyMap(), Forms.incidentFaults(IncidentDraft("t", serviceIds = listOf("rates"), summary = "s")))
        assertEquals(listOf("name"), Forms.tokenFaults(TokenDraft()).keys.toList())
        assertEquals(listOf("name", "scopes"), Forms.tokenFaults(TokenDraft(scopes = emptyList())).keys.toList())
        assertEquals(Words.Rule.ERROR_NAME, Forms.ruleFaults(RuleDraft())["name"])
    }
}
