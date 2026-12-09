// Every word a person reads in Nightjar, in one place. A sentence with a number
// or a name in it is a function of them. The words are the web app's
// (`apps/ops/src/words.ts`), with the few a phone needs of its own.

package dev.polymorph.examples.nightjar

object Words {
    fun plural(count: Int, one: String, many: String = "${one}s") = "$count ${if (count == 1) one else many}"

    fun env(env: Env) = when (env) {
        Env.Production -> "Production"
        Env.Staging -> "Staging"
        Env.Development -> "Development"
    }

    fun health(health: Health) = when (health) {
        Health.Healthy -> "Healthy"
        Health.Degraded -> "Degraded"
        Health.Down -> "Down"
    }

    fun tier(tier: Tier) = when (tier) {
        Tier.Critical -> "Critical"
        Tier.Standard -> "Standard"
        Tier.Internal -> "Internal"
    }

    fun window(window: WindowId) = when (window) {
        WindowId.M15 -> "15 min"
        WindowId.H1 -> "1 hour"
        WindowId.H6 -> "6 hours"
        WindowId.H24 -> "24 hours"
    }

    /** The window as a segment's short label: 15m, 1h. */
    fun windowShort(window: WindowId) = window.key

    fun windowSentence(window: WindowId) = when (window) {
        WindowId.M15 -> "the last 15 minutes"
        WindowId.H1 -> "the last hour"
        WindowId.H6 -> "the last 6 hours"
        WindowId.H24 -> "the last 24 hours"
    }

    fun deployStatus(status: DeployStatus) = when (status) {
        DeployStatus.Running -> "Running"
        DeployStatus.Paused -> "Paused"
        DeployStatus.Succeeded -> "Succeeded"
        DeployStatus.Failed -> "Failed"
        DeployStatus.RolledBack -> "Rolled back"
    }

    fun step(step: Step) = when (step.kind) {
        StepKind.Build -> "Pull image"
        StepKind.Migrate -> "Migrate"
        StepKind.Canary -> "Canary 5%"
        StepKind.Bake -> "Bake"
        StepKind.Shift -> "Shift traffic"
        StepKind.Rollout -> "Roll out ${step.traffic}%"
        StepKind.Verify -> "Verify"
    }

    fun severity(severity: Severity) = when (severity) {
        Severity.Sev1 -> "SEV 1"
        Severity.Sev2 -> "SEV 2"
        Severity.Sev3 -> "SEV 3"
    }

    fun severityHelp(severity: Severity) = when (severity) {
        Severity.Sev1 -> "Customers cannot use a core feature. Everyone on call is paged."
        Severity.Sev2 -> "A feature is degraded or slow for many customers."
        Severity.Sev3 -> "A minor fault with a workaround, or a risk to watch."
    }

    fun incidentStatus(status: IncidentStatus) = when (status) {
        IncidentStatus.Investigating -> "Investigating"
        IncidentStatus.Identified -> "Identified"
        IncidentStatus.Monitoring -> "Monitoring"
        IncidentStatus.Resolved -> "Resolved"
    }

    fun ruleState(state: RuleState) = when (state) {
        RuleState.Firing -> "Firing"
        RuleState.Pending -> "Pending"
        RuleState.Ok -> "OK"
        RuleState.Muted -> "Muted"
        RuleState.Off -> "Off"
    }

    fun metric(metric: Metric) = when (metric) {
        Metric.ErrorRate -> "Error rate"
        Metric.P95 -> "p95 latency"
        Metric.Rps -> "Requests"
        Metric.Cpu -> "CPU"
    }

    fun unit(metric: Metric) = when (metric) {
        Metric.ErrorRate, Metric.Cpu -> "%"
        Metric.P95 -> "ms"
        Metric.Rps -> "req/s"
    }

    /** A metric's value with its unit: 4.7%, 212 ms, 460 req/s. */
    fun metricValue(metric: Metric, value: Double) = when (metric) {
        Metric.ErrorRate -> String.format(java.util.Locale.UK, "%.2f%%", value)
        Metric.Cpu -> "${Metrics.round(value)}%".replace(".0%", "%")
        Metric.P95 -> "${Metrics.round(value).toLong()} ms"
        Metric.Rps -> "${Metrics.round(value).toLong()} req/s"
    }

    fun threshold(metric: Metric, value: Double) = when (metric) {
        Metric.ErrorRate, Metric.Cpu -> "${Format.plain(value)}%"
        Metric.P95 -> "${Format.plain(value)} ms"
        Metric.Rps -> "${Format.plain(value)} req/s"
    }

    fun comparison(comparison: Comparison) = if (comparison == Comparison.Above) "above" else "below"

    fun ruleSeverity(severity: RuleSeverity) = if (severity == RuleSeverity.Page) "Page" else "Ticket"

    fun strategy(strategy: Strategy) = when (strategy) {
        Strategy.Rolling -> "Rolling"
        Strategy.Canary -> "Canary"
        Strategy.Rollback -> "Rollback"
    }

    /** A rule's condition as one line: `Error rate above 2% for 2m`. */
    fun condition(rule: AlertRule) =
        "${metric(rule.metric)} ${comparison(rule.comparison)} ${threshold(rule.metric, rule.threshold)} for ${Format.span(rule.forSeconds * 1000L)}"

    object Common {
        const val CANCEL = "Cancel"
        const val CLOSE = "Close"
        const val COPIED = "Copied"
        const val NEVER = "Never"
        const val NONE = "None"
        const val UNDO = "Undo"
        const val RETRY = "Try again"
        const val REFRESH = "Refresh"
        const val FAILED = "This did not load. Check the connection and try again."
        const val ALL_SERVICES = "All services"
    }

    object Toasts {
        fun deployDone(name: String, version: String, env: Env) = "$name $version is live in ${env.key}"
        fun deployFailed(name: String, version: String) = "$name $version failed and was not rolled out"
        fun rollbackDone(name: String, version: String, env: Env) = "$name is back on $version in ${env.key}"
    }

    object Nav {
        const val OVERVIEW = "Overview"
        const val SERVICES = "Services"
        const val DEPLOYS = "Deploys"
        const val INCIDENTS = "Incidents"
        const val MORE = "More"
        const val LOGS = "Logs"
        const val ALERTS = "Alerts"
        const val ACCESS = "Access"
        const val AUDIT = "Audit trail"
        const val SETTINGS = "Settings"
    }

    object Shell {
        const val ENVIRONMENT = "Environment"
        fun incidentBanner(id: String, severity: String, title: String, age: String) = "$severity · $id · $title. Open for $age."
        fun moreIncidents(count: Int) = " ${plural(count, "more incident")} open."
        const val OPEN_INCIDENT = "Open incident"
        fun pausedBanner(time: String) = "Live data is paused. Every screen shows $time, and nothing arrives until you resume."
        const val RESUME = "Resume"
    }

    object SignIn {
        const val TITLE = "Sign in to Nightjar"
        const val DESCRIPTION =
            "This is a demo with stand-in accounts. Pick one: nothing is sent anywhere, and what you do is kept on this phone."
        const val ACCOUNTS = "Account"
        fun submit(name: String) = "Continue as $name"
        const val FOOTER = "Parcelwise platform team · internal"
        const val ART = "A night sky over a row of servers, with a small bird on a wire and a steady signal line"
    }

    object Overview {
        const val TITLE = "Overview"
        fun description(env: String, window: String) = "$env, $window."
        const val WINDOW = "Time window"
        const val HEALTHY = "Healthy services"
        fun healthyValue(healthy: Int, total: Int) = "$healthy of $total"
        const val ALL_HEALTHY = "Every service is inside its limits"
        fun degraded(names: String) = "Not healthy: $names"
        const val REQUESTS = "Requests"
        const val REQUESTS_NOTE = "Across every service"
        const val ERRORS = "Error rate"
        const val ERRORS_NOTE = "Share of requests that fail"
        const val LATENCY = "Slowest critical p95"
        fun latencyNote(name: String) = "Set by $name"
        const val TRAFFIC = "Traffic by team"
        fun trafficLabel(window: String) = "Requests a second by team over $window"
        const val TRAFFIC_MEASURE = "Requests a second"
        const val TIME = "Time"
        const val SERVICES = "Services"
        fun serviceTrend(name: String, direction: String) = "$name requests, $direction"
        const val RISING = "rising"
        const val FALLING = "falling"
        const val STEADY = "steady"
        const val ERRORS_TITLE = "Errors by service and hour"
        const val ERRORS_LABEL = "Error rate of each service in each of the last twelve hours"
        const val ERRORS_HINT = "Tap a cell to open its service."
        const val SERVICE = "Service"
        const val HOUR = "Hour"
        const val ROLLOUTS = "Rolling out"
        const val ROLLOUTS_NONE = "Nothing is rolling out."
        fun rollout(name: String, version: String) = "$name $version rollout"
        fun rolloutStep(step: String, left: String) = "$step · about $left left"
        fun rolloutPaused(step: String) = "Paused at $step"
        const val INCIDENTS = "Open incidents"
        fun incidentsNone(age: String) = "No open incidents. The last one was resolved $age."
        const val INCIDENTS_NONE_EVER = "No open incidents."
        fun incidentMeta(status: String, age: String) = "$status · $age"
        const val ALERTS = "Firing alerts"
        const val ALERTS_NONE = "No rule is firing."
        const val ACTIVITY = "Latest activity"
        const val ACTIVITY_ALL = "Open the audit trail"
        const val LOADING = "Loading the fleet"
        const val DELTA_HOUR = "in an hour"
        const val SERVICES_ALL = "All services"
        const val ROLLOUTS_ALL = "All deploys"
        const val INCIDENTS_ALL = "All incidents"
        const val ALERTS_ALL = "All alert rules"
        fun errorsDelta(points: String) = "$points pts $DELTA_HOUR"
    }

    private val AUDIT_ACTION = mapOf(
        "session.started" to "signed in",
        "session.ended" to "signed out",
        "deploy.started" to "started a deploy",
        "deploy.finished" to "finished a deploy",
        "deploy.failed" to "stopped a failed deploy",
        "deploy.paused" to "paused a deploy",
        "deploy.resumed" to "resumed a deploy",
        "deploy.rolled_back" to "rolled back a deploy",
        "instance.restarted" to "restarted an instance",
        "incident.declared" to "declared an incident",
        "incident.updated" to "updated an incident",
        "incident.resolved" to "resolved an incident",
        "incident.reopened" to "reopened an incident",
        "rule.created" to "created an alert rule",
        "rule.updated" to "changed an alert rule",
        "rule.enabled" to "switched on an alert rule",
        "rule.disabled" to "switched off an alert rule",
        "rule.muted" to "muted an alert rule",
        "rule.unmuted" to "unmuted an alert rule",
        "rule.deleted" to "deleted an alert rule",
        "rule.restored" to "restored an alert rule",
        "token.created" to "created a token",
        "token.rotated" to "rotated a token",
        "token.revoked" to "revoked a token",
        "token.restored" to "restored a token",
        "token.used" to "used a token",
        "config.viewed" to "read a configuration",
    )

    fun auditAction(action: String) = AUDIT_ACTION[action] ?: action

    fun auditSentence(name: String, action: String) = "$name ${auditAction(action)}"

    object Logs {
        const val TITLE = "Logs"
        fun description(env: String, lines: String) = "Live tail of $env. $lines lines held."
        const val STREAMS = "Streams"
        const val BACK = "All streams"
        const val SEARCH = "Filter lines"
        const val SEARCH_PLACEHOLDER = "Text in a line"
        const val LEVEL = "Level"
        const val LEVEL_ALL = "All"
        const val LEVEL_WARNING = "Warnings"
        const val LEVEL_ERROR = "Errors"
        const val ALL = "All services"
        const val ALL_DESCRIPTION = "Every service, interleaved"
        fun lines(count: String) = "$count lines"
        fun errors(count: Int) = plural(count, "error")
        const val PAUSE = "Pause tail"
        const val RESUME = "Resume tail"
        const val VIEW = "View options"
        const val TIMES = "Show times"
        const val JUMP = "Jump to latest"
        const val INFO = "info"
        const val WARNING = "warning"
        const val ERROR = "error"
        const val WRAP = "Wrap long lines"
        fun logLabel(name: String) = "$name log"
        const val EMPTY_TITLE = "Pick a stream"
        const val EMPTY_BODY = "Choose every service or one of them to follow its log here."
        const val NONE_TITLE = "No lines match"
        fun noneBody(stream: String) =
            "Nothing in the lines held for $stream matches the filter. New lines that match will appear here."
        const val CLEAR = "Clear the filter"
        fun pausedNote(time: String) = "Tail paused at $time. Lines written since are held back until you resume."
        const val UNKNOWN_TITLE = "No such stream"
        const val UNKNOWN_BODY = "There is no service with that name to tail."
    }

    object Services {
        const val TITLE = "Services"
        fun description(count: Int, env: String) = "${plural(count, "service")} in $env."
        const val SEARCH = "Search services"
        const val SEARCH_PLACEHOLDER = "Name, team or language"
        const val TEAM = "Team"
        const val ANY_TEAM = "Any team"
        const val HEALTH = "Health"
        const val ANY_HEALTH = "Any health"
        const val TIER = "Tier"
        const val ANY_TIER = "Any tier"
        const val EMPTY_TITLE = "No services match"
        const val EMPTY_BODY = "No service has that name, team or health in this environment."
        const val NONE_TITLE = "No services here"
        const val NONE_BODY = "Nothing is deployed to this environment yet."
        const val LIST = "Services"
        fun row(version: String, rps: String, errors: String, p95: String) = "$version · $rps · $errors errors · p95 $p95"
        fun trend(name: String) = "$name requests, last 12 min"
    }

    object Service {
        const val BACK = "Services"
        const val MISSING_TITLE = "No such service"
        const val MISSING_BODY = "No service has that name. It may have been renamed or retired."
        const val TAB_OVERVIEW = "Overview"
        const val TAB_INSTANCES = "Instances"
        const val TAB_CONFIG = "Config"
        const val TAB_RELEASES = "Releases"
        const val DEPLOY = "Deploy"
        const val MORE = "More actions"
        const val VIEW_LOGS = "View logs"
        const val NEW_RULE = "New alert rule"
        const val DECLARE = "Declare an incident"
        fun running(version: String, age: String) = "Running $version, deployed $age"
        const val NEVER_DEPLOYED = "Not deployed here yet"
        const val WINDOW = "Time window"
        const val LATENCY = "Latency"
        fun latencyLabel(name: String, window: String) = "$name latency over $window"
        const val LATENCY_MEASURE = "Latency in milliseconds"
        const val ERRORS = "Error rate"
        fun errorsLabel(name: String, window: String) = "$name error rate over $window"
        const val ERRORS_MEASURE = "Share of requests that fail"
        fun alertAt(name: String) = "Alert: $name"
        const val TRAFFIC = "Traffic by response"
        fun trafficLabel(name: String, window: String) = "$name requests a second by response class over $window"
        const val TRAFFIC_MEASURE = "Requests a second"
        const val OK = "2xx and 3xx"
        const val CLIENT = "4xx"
        const val SERVER = "5xx"
        const val DISTRIBUTION = "Latency distribution"
        fun distributionLabel(name: String) = "Latency of the last 400 requests to $name"
        const val DISTRIBUTION_NOTE = "A sample of the last 400 requests, drawn again every ten seconds."
        const val DISTRIBUTION_X = "Latency (ms)"
        const val TIME = "Time"
        const val ABOUT = "About"
        const val TEAM = "Team"
        const val TIER = "Tier"
        const val LANGUAGE = "Language"
        const val REPOSITORY = "Repository"
        const val INSTANCES = "Instances"
        const val BUDGET_TITLE = "This month"
        const val BUDGET = "Error budget used"
        fun budgetText(used: Int) = "$used% of the month’s budget"
        const val RULES = "Alert rules"
        const val NO_RULES = "No alert rule watches this service here."
        fun rulesLabel(name: String) = "Alert rules for $name"
        fun instancesLabel(name: String) = "Instances of $name"
        const val HEALTHY = "Healthy"
        const val RESTARTING = "Restarting"
        fun cpuLabel(id: String) = "CPU of $id"
        fun memoryLabel(id: String) = "Memory of $id"
        fun instanceMeta(zone: String, uptime: String) = "$zone · up for $uptime"
        fun instanceMenu(id: String) = "Actions for $id"
        const val RESTART = "Restart"
        fun restartTitle(id: String) = "Restart $id?"
        const val RESTART_BODY =
            "The instance stops taking requests, restarts and rejoins in about twenty seconds. The others carry its traffic."
        const val RESTART_CONFIRM = "Restart instance"
        fun restarted(id: String) = "Restarting $id"
        const val COPY_SHELL = "Copy the shell command"
        fun configHeading(version: String, env: String) = "Configuration of $version in $env"
        const val CONFIG_NOTE = "Secrets are listed by name only. Their values live in the vault."
        fun configTree(name: String) = "$name configuration"
        const val CONFIG_RAW = "Show as JSON"
        const val CONFIG_RAW_LABEL = "Configuration as JSON"
        const val CONFIG_COPY = "Copy the JSON"
        const val CONFIG_CLI = "Read it from the command line"
        const val COMPARE = "Compare two releases"
        const val FROM = "From"
        const val TO = "To"
        const val WHAT = "What to compare"
        const val CONFIGURATION = "Configuration"
        const val CODE = "Code"
        const val SAME = "Pick two different releases to see what changed between them."
        const val NO_CONFIG = "These releases have the same configuration apart from the version."
        fun diffConfig(from: String, to: String) = "Configuration from $from to $to"
        fun diffCode(from: String, to: String) = "Code from $from to $to"
        fun between(count: Int) = "${plural(count, "release")} between them"
        fun by(name: String, whenText: String) = "$name · $whenText"
        const val RUNNING = "running"
        const val DEPLOYS = "Recent deploys here"
        fun deploysLabel(name: String, env: String) = "Recent deploys of $name to $env"
        const val NO_DEPLOYS = "Nothing has been deployed here yet."
        fun releaseOption(version: String, message: String) = "$version · $message"
        const val P50 = "p50"
        const val P95 = "p95"
        const val P99 = "p99"
        const val ERRORS_SERIES = "Error rate"
        const val REQUESTS = "Requests"
        const val BUDGET_HIGH = "High"
        const val BUDGET_CRITICAL = "Nearly spent"
        const val HIGH = "High"
        const val CRITICAL = "Critical"
        const val CPU = "CPU"
        const val MEMORY = "Memory"
        const val ZONE = "Zone"
        const val STATUS = "Status"
        const val VERSION = "Version"
        const val STARTED = "Started"
        const val UP_FOR = "Up for"
        const val DETAILS = "Details"
        const val SHELL = "Open a shell in it"
        fun drawerDescription(name: String, env: String) = "An instance of $name in $env"
        fun instanceRow(zone: String, cpu: Int, memory: Int, uptime: String) = "$zone · CPU $cpu% · memory $memory% · up for $uptime"
        const val BETWEEN_LABEL = "Releases between the two"
        const val MISSING_ACTION = "All services"
        fun envBadge(env: String) = env
    }

    object Deploys {
        const val TITLE = "Deploys"
        fun description(count: String, env: String) = "$count deploys to $env in the last six weeks."
        const val START = "Start a deploy"
        const val SEARCH = "Search deploys"
        const val SEARCH_PLACEHOLDER = "Version, person or note"
        const val SERVICE = "Service"
        const val ANY_SERVICE = "Any service"
        const val STATUS = "Status"
        const val ANY_STATUS = "Any status"
        fun progress(name: String, version: String) = "$name $version rollout"
        const val EMPTY_TITLE = "No deploys match"
        const val EMPTY_BODY = "No deploy to this environment has that service, status or text."
        const val NONE_TITLE = "Nothing deployed yet"
        const val NONE_BODY = "Deploys to this environment appear here as they start."
        const val PAGES = "Pages of deploys"
        const val LIST = "Deploys"
        fun row(strategy: String, by: String, started: String, took: String?) =
            listOfNotNull(strategy, by, started, took).joinToString(" · ")
        fun took(time: String) = "took $time"
    }

    object NewDeploy {
        const val TITLE = "Start a deploy"
        const val DESCRIPTION = "Roll a release out to one environment. You can pause it or roll it back while it runs."
        const val BACK = "Deploys"
        const val SERVICE = "Service"
        const val SERVICE_PLACEHOLDER = "Choose a service"
        const val ENVIRONMENT = "Environment"
        const val VERSION = "Release"
        const val VERSION_PLACEHOLDER = "Choose a release"
        fun versionHelp(running: String?) = if (running == null) "Nothing runs here yet." else "$running runs here now."
        const val RUNNING = "running"
        const val STRATEGY = "Strategy"
        const val ROLLING = "Rolling: replace instances a quarter at a time"
        const val CANARY = "Canary: send 5% of traffic first, watch, then roll out"
        const val BAKE = "Watch the canary for"
        const val BAKE_HELP = "Between ten seconds and thirty minutes. The rollout continues by itself when it ends."
        const val NOTE = "Note"
        const val NOTE_HELP = "Optional. Shown on the deploy and in the audit trail."
        const val NOTE_PLACEHOLDER = "Why this release, why now"
        const val SUBMIT = "Start deploy"
        fun summary(name: String, version: String, env: String, from: String?, instances: Int) =
            if (from == null) {
                "$name $version will start on ${plural(instances, "instance")} in $env."
            } else {
                "$name $version will replace $from on ${plural(instances, "instance")} in $env."
            }
        const val ERRORS_TITLE = "The deploy cannot start yet"
        const val ERROR_SERVICE = "Choose a service"
        const val ERROR_VERSION = "Choose a release"
        fun errorSame(version: String) = "$version is already running there"
        const val ERROR_BUSY = "Another deploy of this service is running there. Wait for it or roll it back."
        const val ERROR_BAKE = "Give the canary between ten seconds and thirty minutes"
        fun started(name: String, version: String) = "Started $name $version"
    }

    object Deploy {
        const val BACK = "Deploys"
        const val MISSING_TITLE = "No such deploy"
        const val MISSING_BODY = "No deploy has that number. Records older than six weeks are removed."
        const val FAILED_BODY =
            "The archive that holds deploys this old did not answer in time. Nothing is wrong with the deploy itself."
        fun title(name: String, version: String) = "$name $version"
        fun by(name: String, whenText: String) = "Started by $name $whenText"
        const val PAUSE = "Pause"
        const val RESUME = "Resume"
        const val ROLL_BACK = "Roll back"
        fun rollTitle(name: String, to: String) = "Roll $name back to $to?"
        fun rollBody(from: String, to: String, env: String) =
            "Traffic in $env moves off $from and back to $to, whose instances are still warm. It takes about twenty seconds, and $from stays available to deploy again."
        fun rollConfirm(to: String) = "Roll back to $to"
        fun rollWith(name: String) = "Type $name to confirm a production rollback"
        const val ROLL_WITH_ERROR = "That is not the service’s name"
        fun rollStarted(to: String) = "Rolling back to $to"
        const val PAUSED = "Rollout paused"
        const val RESUMED = "Rollout resumed"
        const val STEPS = "Steps"
        fun progress(name: String, version: String) = "$name $version rollout"
        fun stepOf(index: Int, count: Int, step: String) = "Step $index of $count: $step"
        fun elapsed(time: String) = "$time so far"
        fun left(time: String) = "about $time left"
        fun took(time: String) = "Took $time"
        fun failedAt(step: String) =
            "Failed at $step. The new instances did not pass their readiness check, so the old ones kept all traffic."
        const val ROLLED_BACK_BY = "This deploy was rolled back."
        const val SEE_ROLLBACK = "Open the rollback"
        const val ROLLBACK_OF = "This is a rollback."
        const val SEE_ORIGINAL = "Open the deploy it undid"
        const val WORSE_TITLE = "This release looks worse than the one before"
        fun worse(now: String, before: String) = "The error rate is $now. It was $before before this release took traffic."
        const val OUTPUT = "Output"
        fun outputLabel(name: String, version: String) = "Output of the $name $version deploy"
        const val CHANGES = "Changes"
        fun changesFrom(from: String) = "Compared with $from, which ran before."
        const val NO_CHANGES = "This is the first version deployed here, so there is nothing to compare it with."
        const val WHAT = "What to compare"
        const val CODE = "Code"
        const val CONFIGURATION = "Configuration"
        const val DETAILS = "Details"
        const val SERVICE = "Service"
        const val ENVIRONMENT = "Environment"
        const val VERSION = "Version"
        const val PREVIOUS = "Replaces"
        const val STRATEGY = "Strategy"
        const val BAKE = "Canary watch"
        const val STARTED_BY = "Started by"
        const val STARTED = "Started"
        const val COMMIT = "Commit"
        const val NOTE = "Note"
        const val NUMBER = "Deploy"
        const val STEP_DONE = "Done"
        const val STEP_FAILED = "Failed"
        const val STEP_NOW = "Now"
        const val STEP_WAITING = "Waiting"
        fun stepTakes(time: String) = "About $time"
        fun stepsLabel(name: String, version: String) = "Steps of the $name $version deploy"
        const val MISSING_ACTION = "All deploys"
        const val FAILED_TITLE = "This deploy’s record did not load"
        const val WORKING = "Working"
    }

    object Incidents {
        const val TITLE = "Incidents"
        fun description(open: Int) = if (open == 0) "Nothing is open. The last six weeks are below." else "${plural(open, "incident")} open now."
        const val DECLARE = "Declare an incident"
        const val SEARCH = "Search incidents"
        const val SEARCH_PLACEHOLDER = "Title, number or service"
        const val SHOW = "Show"
        const val ALL = "All"
        const val OPEN = "Open"
        const val RESOLVED = "Resolved"
        const val SEVERITY = "Severity"
        const val ANY_SEVERITY = "Any severity"
        const val ONGOING = "ongoing"
        const val EMPTY_TITLE = "No incidents match"
        const val EMPTY_BODY = "No incident has that text, state or severity."
        const val NONE_TITLE = "Nothing is open"
        const val NONE_BODY = "When something breaks, declare an incident so everyone can follow one page."
        const val LIST = "Incidents"
        fun row(id: String, services: String, started: String, lasted: String) = "$id · $services · $started · $lasted"
    }

    object NewIncident {
        const val TITLE = "Declare an incident"
        const val DESCRIPTION =
            "Declaring raises a banner on every screen and makes you the commander. Do it early: an incident that turns out small costs little."
        const val BACK = "Incidents"
        const val NAME = "What is happening"
        const val NAME_HELP = "One line a person outside the team would understand."
        const val NAME_PLACEHOLDER = "Label purchases failing for some shippers"
        const val SEVERITY = "Severity"
        const val ENVIRONMENT = "Environment"
        const val SERVICES = "Affected services"
        const val SERVICES_PLACEHOLDER = "Choose one or more"
        const val SUMMARY = "What you know so far"
        const val SUMMARY_HELP = "This becomes the first entry on the timeline."
        const val SUMMARY_PLACEHOLDER = "What you saw, since when, and what you are checking first"
        const val SUBMIT = "Declare incident"
        const val ERRORS_TITLE = "The incident cannot be declared yet"
        const val ERROR_TITLE = "Say what is happening"
        const val ERROR_SERVICES = "Choose at least one affected service"
        const val ERROR_SUMMARY = "Write what you know so far"
        fun declared(id: String) = "$id declared. You are the commander."
    }

    object Incident {
        const val BACK = "Incidents"
        const val MISSING_TITLE = "No such incident"
        const val MISSING_BODY = "No incident has that number."
        const val MISSING_ACTION = "All incidents"
        fun meta(commander: String, whenText: String) = "$commander commanding · started $whenText"
        fun lasted(time: String) = "Lasted $time"
        fun openFor(time: String) = "Open for $time"
        const val TIMELINE = "Timeline"
        fun timelineLabel(id: String) = "Timeline of $id"
        fun updateTitle(status: String, name: String) = "$status · $name"
        const val POST = "Post an update"
        const val STATUS = "Status"
        const val TEXT = "Update"
        const val TEXT_PLACEHOLDER = "What changed, what you tried, what happens next"
        const val TEXT_ERROR = "Write the update before you post it"
        const val SEND = "Post update"
        const val POSTED = "Update posted"
        const val RESOLVE = "Resolve"
        fun resolveTitle(id: String) = "Resolve $id?"
        const val RESOLVE_BODY =
            "Resolving takes the banner down for everyone and stops the clock. You can reopen it straight after if the fault comes back."
        const val RESOLVE_CONFIRM = "Resolve incident"
        const val RESOLVE_DEFAULT = "The fault is fixed and the services have been steady since."
        fun resolved(id: String) = "$id resolved"
        fun reopened(id: String) = "$id reopened"
        const val REOPEN = "Reopen"
        const val REVIEW = "Review"
        const val REVIEW_SUMMARY = "What happened"
        const val REVIEW_IMPACT = "Who was affected"
        const val REVIEW_CAUSE = "Root cause"
        const val REVIEW_FOLLOW_UPS = "Follow-ups"
        const val NO_REVIEW = "The review is written within five working days of an incident ending."
        const val DETAILS = "Details"
        const val NUMBER = "Incident"
        const val SEVERITY = "Severity"
        const val ENVIRONMENT = "Environment"
        const val COMMANDER = "Commander"
        const val STARTED = "Started"
        const val RESOLVED_AT = "Resolved"
        const val SERVICES = "Affected services"
        fun servicesLabel(id: String) = "Services affected by $id"
        const val COMMAND = "Follow from a terminal"
        const val COPY_COMMAND = "Copy the command"
    }

    object Alerts {
        const val TITLE = "Alert rules"
        fun description(count: Int, firing: Int, env: String) =
            if (firing == 0) "${plural(count, "rule")} watch $env. None is firing." else "${plural(count, "rule")} watch $env. $firing firing now."
        const val CREATE = "New rule"
        const val SEARCH = "Search rules"
        const val SEARCH_PLACEHOLDER = "Rule or service"
        const val STATE = "State"
        const val ANY_STATE = "Any state"
        fun onLabel(name: String) = "$name is on"
        const val ON_HELP = "A rule that is off is not checked and never pages anyone."
        fun menu(name: String) = "Actions for $name"
        const val EDIT = "Edit"
        const val DUPLICATE = "Duplicate"
        const val MUTE = "Mute for an hour"
        const val UNMUTE = "Unmute"
        const val DELETE = "Delete"
        fun deleteTitle(name: String) = "Delete $name?"
        const val DELETE_BODY = "The rule stops watching straight away. Its past firings stay in the audit trail."
        const val DELETE_CONFIRM = "Delete rule"
        fun deleted(name: String) = "Deleted $name"
        fun restored(name: String) = "Restored $name"
        fun muted(name: String) = "$name is muted for an hour"
        fun unmuted(name: String) = "$name is unmuted"
        const val EMPTY_TITLE = "No rules match"
        const val EMPTY_BODY = "No rule in this environment has that text or state."
        const val NONE_TITLE = "No rules watch this environment"
        const val NONE_BODY = "A rule pages someone when a service’s numbers stay wrong for a while."
        const val LIST = "Alert rules"
        fun row(service: String, condition: String, now: String, sends: String) = "$service · $condition · now $now · $sends"
    }

    object Rule {
        const val NEW_TITLE = "New alert rule"
        fun editTitle(name: String) = "Edit $name"
        fun description(env: String) =
            "The rule watches one service in $env and fires when its condition holds for the whole duration."
        const val BACK = "Alert rules"
        const val MISSING_TITLE = "No such rule"
        const val MISSING_BODY = "No alert rule has that address. It may have been deleted."
        const val MISSING_ACTION = "All alert rules"
        const val NAME = "Name"
        const val NAME_PLACEHOLDER = "Rates error rate"
        const val SERVICE = "Service"
        const val SERVICE_PLACEHOLDER = "Choose a service"
        const val METRIC = "Metric"
        const val COMPARISON = "Fires when the value is"
        const val THRESHOLD = "Threshold"
        const val DURATION = "For at least"
        const val DURATION_HELP = "Thirty seconds or longer. A longer duration ignores short spikes."
        const val SEVERITY = "When it fires"
        const val PAGE = "Page: wake whoever is on call"
        const val TICKET = "Ticket: open a ticket for working hours"
        const val CHANNELS = "Send to"
        const val NOTES = "What to do"
        const val NOTES_HELP = "Optional. Shown to the person the rule pages."
        const val NOTES_PLACEHOLDER = "Where to look first, and when to roll back"
        const val PREVIEW = "The last hour against this rule"
        fun previewLabel(metric: String, name: String) = "$metric of $name over the last hour, with the rule’s threshold"
        const val PREVIEW_EMPTY = "Choose a service to see how the rule would have read the last hour."
        fun previewNow(state: String, value: String) = "It would be $state now, at $value."
        const val THRESHOLD_LINE = "Threshold"
        const val TIME = "Time"
        const val SAVE = "Save rule"
        const val CREATE = "Create rule"
        const val ERRORS_TITLE = "The rule cannot be saved yet"
        const val ERROR_NAME = "Give the rule a name"
        const val ERROR_SERVICE = "Choose the service to watch"
        const val ERROR_THRESHOLD = "Set a threshold"
        const val ERROR_THRESHOLD_RANGE = "A percentage is between 0 and 100, and no threshold is below zero"
        const val ERROR_DURATION = "Say how long the condition must hold"
        const val ERROR_DURATION_RANGE = "The shortest duration is thirty seconds"
        const val ERROR_CHANNELS = "Choose at least one place to send it"
        fun saved(name: String) = "Saved $name"
        fun created(name: String) = "Created $name"
        fun copyOf(name: String) = "$name (copy)"
    }

    object Access {
        const val TITLE = "Access"
        const val DESCRIPTION =
            "API tokens let the CLI, the release robot and your scripts act on Nightjar. A secret is shown in full only to the person who asks for it."
        const val CREATE = "New token"
        const val LABEL = "API tokens"
        const val NEVER_USED = "Never used"
        const val NEVER_EXPIRES = "Never expires"
        const val EXPIRED = "Expired"
        fun expiresIn(time: String) = "Expires in $time"
        fun used(age: String) = "Used $age"
        fun row(prefix: String, by: String, used: String, expires: String) = "$prefix… · by $by · $used · $expires"
        fun menu(name: String) = "Actions for $name"
        const val REVEAL = "Show the secret"
        const val ROTATE = "Rotate"
        const val REVOKE = "Revoke"
        const val SCOPES = "What each scope allows"
        const val FORM_TITLE = "New token"
        const val FORM_DESCRIPTION = "Give it the fewest scopes that do the job. You can rotate or revoke it at any time."
        const val FORM_BACK = "Access"
        const val NAME = "Name"
        const val NAME_HELP = "What uses it, so the next person knows what breaks if it is revoked."
        const val NAME_PLACEHOLDER = "Nightly export job"
        const val SCOPES_FIELD = "Scopes"
        const val EXPIRY = "Expires"
        const val EXPIRY_30 = "In 30 days"
        const val EXPIRY_90 = "In 90 days"
        const val EXPIRY_NEVER = "Never"
        const val SUBMIT = "Create token"
        const val ERRORS_TITLE = "The token cannot be created yet"
        const val ERROR_NAME = "Name the token"
        const val ERROR_SCOPES = "Choose at least one scope"
        fun createdTitle(name: String) = "$name is ready"
        fun secretTitle(name: String) = "Secret of $name"
        fun rotatedTitle(name: String) = "$name has a new secret"
        const val SECRET_DESCRIPTION = "Anyone with this secret can act as the token. Put it straight into your secret store."
        const val SECRET = "Secret"
        const val SECRET_TOGGLE = "Show the secret"
        const val SECRET_COPY = "Copy the secret"
        const val USAGE = "Use it from a terminal"
        const val USAGE_LABEL = "Sign the CLI in with this token"
        const val COPY_USAGE = "Copy the commands"
        const val DONE = "Done"
        fun rotateTitle(name: String) = "Rotate $name?"
        const val ROTATE_BODY = "The old secret stops working at once. Anything that still uses it fails until it has the new one."
        const val ROTATE_CONFIRM = "Rotate token"
        fun revokeTitle(name: String) = "Revoke $name?"
        const val REVOKE_BODY = "The token stops working at once, and whatever uses it will fail."
        const val REVOKE_CONFIRM = "Revoke token"
        fun revokeWith(name: String) = "Type $name to confirm"
        const val REVOKE_WITH_ERROR = "That is not the token’s name"
        fun revoked(name: String) = "Revoked $name"
        fun restored(name: String) = "Restored $name"
        const val EMPTY_TITLE = "No tokens yet"
        const val EMPTY_BODY = "Create a token to let the CLI or a script act on Nightjar."
        const val CLI_TITLE = "Set up the CLI"
        const val CLI_BODY = "Install the command, then sign in with a token that can do what you need."
        const val CLI_LABEL = "Install and sign in"
        const val CLI_COPY = "Copy the commands"
        const val SETUP =
            "brew install parcelwise/tap/nightjar\nnightjar login --token \"\$NIGHTJAR_TOKEN\"\nnightjar services list --env production"
        fun usage(secret: String) = "export NIGHTJAR_TOKEN=$secret\nnightjar login --token \"\$NIGHTJAR_TOKEN\"\nnightjar whoami"
        const val SCOPES_LABEL = "Scopes"
    }

    object Audit {
        const val TITLE = "Audit trail"
        const val DESCRIPTION =
            "Every change anyone makes through the console, the CLI or the API, newest first. Entries cannot be edited or removed."
        const val SEARCH = "Search the trail"
        const val SEARCH_PLACEHOLDER = "What it was done to"
        const val ACTOR = "Person"
        const val ANY_ACTOR = "Anyone"
        const val KIND = "Kind"
        const val ANY_KIND = "Any kind"
        val KINDS = listOf(
            "deploy" to "Deploys",
            "incident" to "Incidents",
            "rule" to "Alert rules",
            "token" to "Tokens",
            "instance" to "Instances",
            "session" to "Sign-ins",
            "config" to "Configuration",
        )
        fun source(source: AuditSource) = when (source) {
            AuditSource.Console -> "Console"
            AuditSource.Cli -> "CLI"
            AuditSource.Api -> "API"
        }
        fun position(first: String, last: String) = "$first–$last"
        const val PAGES = "Pages of the audit trail"
        const val EMPTY_TITLE = "No entries match"
        const val EMPTY_BODY = "Nothing in the trail has that person, kind or text."
        const val LIST = "Audit trail"
        fun row(target: String, time: String, source: String) = "$target · $time · $source"
        fun entry(id: String) = "Entry $id"
        const val WHEN = "When"
        const val WHO = "Who"
        const val WHAT = "What"
        const val TARGET = "To"
        const val SOURCE = "Through"
        const val ADDRESS = "From address"
        const val OPEN_TARGET = "Open it"
        const val RECORD = "The record as stored"
        fun recordLabel(id: String) = "Stored record of entry $id"
        const val CLEAR = "Clear filters"
        const val NEWER = "Newer"
        const val OLDER = "Older"
        const val END = "The start of the trail"
        fun matching(count: String) = "$count entries match"
    }

    object More {
        const val TITLE = "More"
        const val DESCRIPTION = "The rest of the console."
        const val PLACES = "Places"
        const val LOGS = "The live tail of every service"
        const val ALERTS = "The rules that page and open tickets"
        const val ACCESS = "API tokens and the command line"
        const val AUDIT = "Every change anyone has made"
        const val SETTINGS = "Your name, the look, live data and the demo data"
        fun alertsFiring(count: Int) = "${plural(count, "rule")} firing"
    }

    object Settings {
        const val TITLE = "Settings"
        const val DESCRIPTION = "Each change applies at once and is kept on this phone."
        const val BACK = "More"
        const val ACCOUNT = "Account"
        const val NAME = "Display name"
        const val NAME_HELP = "Shown on deploys, incident updates and the audit trail."
        const val NAME_ERROR = "A name cannot be empty"
        const val RENAMED = "Name changed"
        const val ROLE = "Role"
        const val SIGN_OUT = "Sign out"
        const val SIGN_OUT_HELP = "Your changes stay on this phone for when you come back."
        const val SIGN_OUT_TITLE = "Sign out of Nightjar?"
        const val SIGN_OUT_BODY = "You can sign back in as any of the stand-in accounts."
        const val LOOK = "Appearance"
        const val PAIRING = "Theme"
        const val PAIRING_HELP = "The shape, type, spacing and colour of everything."
        const val MODE = "Mode"
        const val MODE_HELP = "Terminal opens dark. Light is drawn with the same care."
        const val MODE_LABEL = "Colour mode"
        const val MODE_LIGHT = "Light"
        const val MODE_DARK = "Dark"
        const val MODE_SYSTEM = "Follow the theme"
        const val DENSITY = "Density"
        const val DENSITY_HELP = "How tightly lists and forms are packed."
        fun density(density: Density) = when (density) {
            Density.System -> "The system’s own"
            Density.Compact -> "Compact"
            Density.Standard -> "Standard"
            Density.Comfortable -> "Comfortable"
        }
        const val CONSOLE = "Console"
        const val ENVIRONMENT = "Environment"
        const val ENVIRONMENT_HELP = "Every screen shows this environment."
        const val CLOCK = "Clock"
        const val CLOCK_HELP = "The zone every time on charts, logs and lists is written in."
        const val CLOCK_UTC = "UTC"
        const val CLOCK_LOCAL = "Local time"
        const val WINDOW = "Chart window"
        const val WINDOW_HELP = "How far back a service’s charts reach when you open one."
        const val WRAP = "Wrap long log lines"
        const val WRAP_HELP = "Off keeps one line per entry and scrolls sideways inside the log."
        const val LIVE = "Live data"
        const val LIVE_HELP = "Pausing freezes every chart, log and rollout at this moment."
        const val NOTIFY = "Notifications"
        const val NOTIFY_DEPLOYS = "Deploys that finish or fail"
        const val NOTIFY_DEPLOYS_HELP = "A message on any screen when a rollout ends."
        const val NOTIFY_INCIDENTS = "Incident banner"
        const val NOTIFY_INCIDENTS_HELP = "A banner across every screen while an incident is open."
        const val DATA = "Demo data"
        const val RESET = "Reset the demo data"
        const val RESET_HELP =
            "Puts back the seeded services, deploys, incidents, rules and tokens. Your account and appearance stay."
        const val RESET_ACTION = "Reset"
        const val RESET_TITLE = "Reset the demo data?"
        const val RESET_BODY =
            "Every deploy you started, incident you declared, rule you changed and token you made is replaced by the seeded history. This cannot be undone."
        const val RESET_CONFIRM = "Reset the data"
        const val RESET_DONE = "The demo data is back as it was seeded"
    }
}
