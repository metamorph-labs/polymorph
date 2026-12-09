// One deploy: where it is, what it printed, what it changed, and the way back.
// Written by hand, because its steps, output and diff take what the spec format
// has no form for. A rollback in production asks for the service's name first.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCode
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMDiff
import dev.polymorph.ui.PMDiffDisplay
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMLogView
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMProgressTone
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMSpinner
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import dev.polymorph.ui.PMToastTone

/**
 * Whether a deploy can be rolled back: it is not a rollback itself, it replaced a version, it was
 * not rolled back already, it did not fail, and no later deploy of the service there has run.
 */
fun canRollBack(deploy: Deploy, deploys: List<Deploy>, now: Long): Boolean {
    val status = Deploys.read(deploy, now).status
    return deploy.strategy != Strategy.Rollback &&
        deploy.previousVersion != null &&
        deploy.rolledBackBy == null &&
        status != DeployStatus.Failed &&
        status != DeployStatus.RolledBack &&
        deploys.none { it.id != deploy.id && it.serviceId == deploy.serviceId && it.env == deploy.env && it.startedAt > deploy.startedAt && it.failsAt == null }
}

@Composable
fun DeployRoute(app: Nightjar, deployId: String) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var confirming by rememberSaveable(deployId) { mutableStateOf(false) }
    var what by rememberSaveable(deployId) { mutableStateOf("code") }
    BackHandler { app.router.back() }
    val deploy = state.deploy(deployId)
    if (deploy == null) {
        Missing(Words.Deploy.MISSING_TITLE, Words.Deploy.MISSING_BODY, Words.Deploy.MISSING_ACTION) { app.router.back() }
        return
    }
    val now = live.now
    val key = "deploy:${deploy.id}"
    val status = loadStatus(app, key, fails = deploy.archived, failed = Words.Deploy.FAILED_BODY)
    val service = app.catalog.service(deploy.serviceId)
    val name = service?.name ?: deploy.serviceId
    val reading = Deploys.read(deploy, now)
    val active = reading.active
    val step = reading.steps.getOrNull(minOf(reading.stepIndex, reading.steps.size - 1))
    val total = reading.steps.sumOf { it.seconds } * 1000L
    val own = app.console.releasesOf(deploy.serviceId)
    val from = deploy.previousVersion
    val sides = if (from == null || service == null) {
        null
    } else if (what == "code") {
        Config.codeBetween(own, from, deploy.version)
    } else {
        Config.text(Config.at(service, deploy.env, own, from)) to Config.text(Config.at(service, deploy.env, own, deploy.version))
    }
    // A release that is live and carries a fault reads worse than the hour before it took traffic.
    val beat = now / 5_000 * 5_000
    val worse = if (service != null && deploy.regression != null && reading.status == DeployStatus.Succeeded && reading.liveAt != null) {
        Metrics.sampleAt(service, deploy.env, beat, live.effects).errorRate to
            Metrics.sampleAt(service, deploy.env, reading.liveAt!! - 10 * Metrics.MINUTE, live.effects).errorRate
    } else {
        null
    }
    val rollable = canRollBack(deploy, state.deploys, now)
    val format = app.format()
    val events = reading.steps.mapIndexed { index, each ->
        val failed = reading.status == DeployStatus.Failed && index == reading.stepIndex
        val done = index < reading.stepIndex && !failed
        val current = index == reading.stepIndex && active
        PMTimelineEvent(
            title = Words.step(each),
            time = when {
                done -> Words.Deploy.STEP_DONE
                failed -> Words.Deploy.STEP_FAILED
                current -> Words.Deploy.STEP_NOW
                else -> Words.Deploy.STEP_WAITING
            },
            detail = if (done || failed) null else Words.Deploy.stepTakes(Format.span(each.seconds * 1000L)),
            icon = if (done) PMIconRole.Success else if (failed) PMIconRole.Warning else null,
            tone = when {
                done -> PMTimelineTone.Success
                failed -> PMTimelineTone.Danger
                current -> PMTimelineTone.Accent
                else -> PMTimelineTone.Neutral
            },
        )
    }
    val output = Logs.deployOutput(deploy, name, now)

    PMDetailPage(
        loadStatus = status,
        onRetry = { app.loads.retry(key) },
        title = Words.Deploy.title(name, deploy.version),
        backLabel = Words.Deploy.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Common.REFRESH,
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                Badge(Words.deployStatus(reading.status), deployLook(reading.status))
                PMBadge(children = Words.env(deploy.env), variant = PMBadgeVariant.Outline)
                PMText(text = Words.Deploy.by(app.console.nameOf(deploy.byId), Format.ago(deploy.startedAt, now)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            }
        },
        actions = {
            if (reading.status == DeployStatus.Running) {
                PMButton(label = Words.Deploy.PAUSE, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Pause, onClick = {
                    app.now { setPaused(deploy.id, true) }
                    app.notify(Words.Deploy.PAUSED)
                })
            }
            if (reading.status == DeployStatus.Paused) {
                PMButton(label = Words.Deploy.RESUME, appearance = PMButtonAppearance.OutlineNeutral, icon = PMIconRole.Run, onClick = {
                    app.now { setPaused(deploy.id, false) }
                    app.notify(Words.Deploy.RESUMED)
                })
            }
            if (rollable) {
                PMButton(label = Words.Deploy.ROLL_BACK, appearance = PMButtonAppearance.OutlineDanger, icon = PMIconRole.Undo, onClick = { confirming = true })
            }
        },
        aside = {
            PMCard(title = Words.Deploy.DETAILS) {
                PMDescriptionList(
                    items = listOfNotNull(
                        PMDescriptionListItem(Words.Deploy.NUMBER) { PMCode(children = deploy.id) },
                        PMDescriptionListItem(Words.Deploy.SERVICE) {
                            PMLink(children = name, href = "/services/${deploy.serviceId}", onNavigate = { go(app, it) })
                        },
                        PMDescriptionListItem(Words.Deploy.ENVIRONMENT) { PMText(text = Words.env(deploy.env)) },
                        PMDescriptionListItem(Words.Deploy.VERSION) { PMCode(children = deploy.version) },
                        PMDescriptionListItem(Words.Deploy.PREVIOUS) {
                            if (from == null) PMText(text = Words.Common.NONE) else PMCode(children = from)
                        },
                        PMDescriptionListItem(Words.Deploy.STRATEGY) { PMText(text = Words.strategy(deploy.strategy)) },
                        if (deploy.strategy == Strategy.Canary) {
                            PMDescriptionListItem(Words.Deploy.BAKE) { PMText(text = Format.span(deploy.bakeSeconds * 1000L)) }
                        } else {
                            null
                        },
                        PMDescriptionListItem(Words.Deploy.STARTED_BY) { PMText(text = app.console.nameOf(deploy.byId)) },
                        PMDescriptionListItem(Words.Deploy.STARTED) { PMText(text = format.dayTime(deploy.startedAt)) },
                        if (deploy.note.isEmpty()) null else PMDescriptionListItem(Words.Deploy.NOTE) { PMText(text = deploy.note) },
                    ),
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (worse != null && worse.first > worse.second * 2) {
                PMAlert(
                    tone = PMAlertTone.Warning,
                    title = Words.Deploy.WORSE_TITLE,
                    text = Words.Deploy.worse(Format.percent(worse.first), Format.percent(worse.second)),
                    action = if (rollable) {
                        { PMButton(label = Words.Deploy.ROLL_BACK, appearance = PMButtonAppearance.OutlineNeutral, size = PMControlSize.Sm, onClick = { confirming = true }) }
                    } else {
                        null
                    },
                )
            }
            deploy.rolledBackBy?.let { id ->
                PMAlert(tone = PMAlertTone.Info, title = Words.Deploy.ROLLED_BACK_BY) {
                    PMLink(children = Words.Deploy.SEE_ROLLBACK, href = "/deploys/$id", onNavigate = { app.router.open(Destination.DeployDetail(id)) })
                }
            }
            deploy.rollbackOf?.let { id ->
                PMAlert(tone = PMAlertTone.Info, title = Words.Deploy.ROLLBACK_OF) {
                    PMLink(children = Words.Deploy.SEE_ORIGINAL, href = "/deploys/$id", onNavigate = { app.router.open(Destination.DeployDetail(id)) })
                }
            }
            if (reading.status == DeployStatus.Failed && step != null) {
                PMAlert(tone = PMAlertTone.Danger, title = Words.deployStatus(DeployStatus.Failed), text = Words.Deploy.failedAt(Words.step(step)))
            }
            PMCard(title = Words.Deploy.STEPS) {
                PMStack(gap = PMSpaceStep.S4) {
                    PMStack(gap = PMSpaceStep.S2) {
                        PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                            if (reading.status == DeployStatus.Running) PMSpinner(size = PMControlSize.Sm, label = Words.Deploy.WORKING)
                            PMText(
                                text = if (active && step != null) {
                                    Words.Deploy.stepOf(reading.stepIndex + 1, reading.steps.size, Words.step(step))
                                } else {
                                    Words.deployStatus(reading.status)
                                },
                            )
                        }
                        PMText(
                            text = if (active) {
                                "${Words.Deploy.elapsed(Format.span(reading.elapsedMs))}, ${Words.Deploy.left(Format.span(maxOf(1_000L, total - reading.elapsedMs)))}"
                            } else {
                                Words.Deploy.took(Format.span(reading.elapsedMs))
                            },
                            size = PMTextSize.Sm,
                            tone = PMTextTone.Secondary,
                        )
                        PMProgress(
                            value = reading.percent.toDouble(),
                            label = Words.Deploy.progress(name, deploy.version),
                            tone = if (reading.status == DeployStatus.Failed) PMProgressTone.Danger else null,
                        )
                    }
                    PMTimeline(label = Words.Deploy.stepsLabel(name, deploy.version), events = events)
                }
            }
            PMCard(title = Words.Deploy.OUTPUT) {
                PMLogView(
                    label = Words.Deploy.outputLabel(name, deploy.version),
                    lines = outputLines(output),
                    streaming = reading.status == DeployStatus.Running,
                    wrap = state.settings.wrapLogs,
                    messages = logMessages,
                )
            }
            PMCard(title = Words.Deploy.CHANGES) {
                if (sides == null || from == null) {
                    PMText(text = Words.Deploy.NO_CHANGES, tone = PMTextTone.Secondary)
                } else {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMText(text = Words.Deploy.changesFrom(from), tone = PMTextTone.Secondary)
                        PMSegmentedControl(
                            label = Words.Deploy.WHAT,
                            size = PMSegmentedControlSize.Sm,
                            options = listOf(
                                PMSegmentedControlOption(value = "code", label = Words.Deploy.CODE),
                                PMSegmentedControlOption(value = "config", label = Words.Deploy.CONFIGURATION),
                            ),
                            value = what,
                            onChange = { what = it },
                        )
                        PMDiff(
                            display = PMDiffDisplay.Lines,
                            before = sides.first,
                            after = sides.second,
                            label = if (what == "code") Words.Service.diffCode(from, deploy.version) else Words.Service.diffConfig(from, deploy.version),
                        )
                    }
                }
            }
        }
    }
    val to = from ?: ""
    PMConfirmDialog(
        open = confirming,
        onOpenChange = { confirming = it },
        tone = PMConfirmDialogTone.Danger,
        title = Words.Deploy.rollTitle(name, to),
        description = Words.Deploy.rollBody(deploy.version, to, Words.env(deploy.env)),
        confirmLabel = Words.Deploy.rollConfirm(to),
        cancelLabel = Words.Common.CANCEL,
        // A production rollback moves every customer's traffic, so it asks for the service's name.
        confirmWith = if (deploy.env == Env.Production) name else null,
        confirmWithLabel = if (deploy.env == Env.Production) Words.Deploy.rollWith(name) else null,
        confirmWithError = if (deploy.env == Env.Production) Words.Deploy.ROLL_WITH_ERROR else null,
        onConfirm = {
            confirming = false
            val id = app.console.rollBack(deploy.id)
            app.tick()
            if (id != null) {
                app.notify(Words.Deploy.rollStarted(to), PMToastTone.Info)
                app.router.replace(Destination.DeployDetail(id))
            }
        },
    )
}
