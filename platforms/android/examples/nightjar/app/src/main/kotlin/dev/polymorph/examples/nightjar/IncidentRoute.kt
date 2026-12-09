// One incident: its timeline, an update to post while it is open, resolving it
// with an undo, and its review once it is over. Written by hand, because the
// update form sits inside a detail page with a timeline and a review, which the
// spec format has no case for together with a confirm and an undo.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAccordion
import dev.polymorph.ui.PMAccordionHeadingLevel
import dev.polymorph.ui.PMAccordionItem
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCode
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import dev.polymorph.ui.PMToastTone

private val OPEN_STATUSES = listOf(IncidentStatus.Investigating, IncidentStatus.Identified, IncidentStatus.Monitoring)

private fun updateTone(status: IncidentStatus) = when (status) {
    IncidentStatus.Investigating -> PMTimelineTone.Danger
    IncidentStatus.Identified -> PMTimelineTone.Warning
    IncidentStatus.Monitoring -> PMTimelineTone.Info
    IncidentStatus.Resolved -> PMTimelineTone.Success
}

@Composable
fun IncidentRoute(app: Nightjar, incidentId: String) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    BackHandler { app.router.back() }
    val incident = state.incident(incidentId)
    var status by rememberSaveable(incidentId) { mutableStateOf((incident?.status?.takeIf { it in OPEN_STATUSES } ?: IncidentStatus.Investigating).key) }
    var update by rememberSaveable(incidentId) { mutableStateOf("") }
    var tried by rememberSaveable(incidentId) { mutableStateOf(false) }
    var resolving by rememberSaveable(incidentId) { mutableStateOf(false) }
    if (incident == null) {
        Missing(Words.Incident.MISSING_TITLE, Words.Incident.MISSING_BODY, Words.Incident.MISSING_ACTION) { app.router.back() }
        return
    }
    val now = live.now
    val open = incident.open
    val beat = now / 5_000 * 5_000
    val format = app.format()
    val command = "nightjar incident follow ${incident.id}"
    val key = "incident:${incident.id}"
    fun post() {
        tried = true
        if (update.isBlank()) return
        app.now { updateIncident(incident.id, IncidentStatus.of(status), update) }
        update = ""
        tried = false
        app.notify(Words.Incident.POSTED, PMToastTone.Success)
    }
    fun resolve() {
        resolving = false
        val text = update.ifBlank { Words.Incident.RESOLVE_DEFAULT }
        app.now { updateIncident(incident.id, IncidentStatus.Resolved, text) }
        update = ""
        tried = false
        app.notify(Words.Incident.resolved(incident.id), PMToastTone.Success, Words.Common.UNDO) {
            app.now { reopen(incident.id) }
            app.notify(Words.Incident.reopened(incident.id))
        }
    }
    PMDetailPage(
        loadStatus = loadStatus(app, key),
        onRetry = { app.loads.retry(key) },
        title = "${incident.id} · ${incident.title}",
        backLabel = Words.Incident.BACK,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        refreshLabel = Words.Common.REFRESH,
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                Badge(Words.severity(incident.severity), severityLook(incident.severity))
                Badge(Words.incidentStatus(incident.status), incidentLook(incident.status))
                PMText(
                    text = Words.Incident.meta(app.console.nameOf(incident.commanderId), Format.ago(incident.startedAt, now)),
                    size = PMTextSize.Sm,
                    tone = PMTextTone.Secondary,
                )
            }
        },
        actions = if (open) {
            { PMButton(label = Words.Incident.RESOLVE, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Success, onClick = { resolving = true }) }
        } else {
            null
        },
        aside = {
            PMStack(gap = PMSpaceStep.S4) {
                PMCard(title = Words.Incident.DETAILS) {
                    PMDescriptionList(
                        items = listOfNotNull(
                            PMDescriptionListItem(Words.Incident.NUMBER) { PMCode(children = incident.id) },
                            PMDescriptionListItem(Words.Incident.SEVERITY) { PMText(text = Words.severity(incident.severity)) },
                            PMDescriptionListItem(Words.Incident.STATUS) { PMText(text = Words.incidentStatus(incident.status)) },
                            PMDescriptionListItem(Words.Incident.ENVIRONMENT) { PMText(text = Words.env(incident.env)) },
                            PMDescriptionListItem(Words.Incident.COMMANDER) { PMText(text = app.console.nameOf(incident.commanderId)) },
                            PMDescriptionListItem(Words.Incident.STARTED) { PMText(text = format.dayTime(incident.startedAt)) },
                            incident.resolvedAt?.let { at -> PMDescriptionListItem(Words.Incident.RESOLVED_AT) { PMText(text = format.dayTime(at)) } },
                        ),
                    )
                }
                PMCard(title = Words.Incident.SERVICES) {
                    PMList(label = Words.Incident.servicesLabel(incident.id)) {
                        incident.serviceIds.mapNotNull(app.catalog::service).forEach { service ->
                            val health = Metrics.healthOf(service, Metrics.sampleAt(service, incident.env, beat, live.effects))
                            PMListItem(
                                title = service.name,
                                onSelect = { app.router.show(Tab.Services, Destination.ServiceDetail(service.id)) },
                                trailing = { Badge(Words.health(health), healthLook(health)) },
                            )
                        }
                    }
                }
                PMCard(title = Words.Incident.COMMAND) {
                    PMCodeBlock(children = command, label = Words.Incident.COMMAND, copyable = true, copyLabel = Words.Incident.COPY_COMMAND, copiedLabel = Words.Common.COPIED)
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMText(
                text = incident.resolvedAt?.let { Words.Incident.lasted(Format.span(it - incident.startedAt)) } ?: Words.Incident.openFor(Format.span(now - incident.startedAt)),
                tone = PMTextTone.Secondary,
            )
            if (open) {
                PMCard(title = Words.Incident.POST) {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMFormField(label = Words.Incident.STATUS) {
                            PMSelect(
                                options = OPEN_STATUSES.map { option(it.key, Words.incidentStatus(it)) },
                                value = status,
                                onChange = { value -> value?.let { status = it } },
                            )
                        }
                        PMFormField(
                            label = Words.Incident.TEXT,
                            required = true,
                            error = if (tried && update.isBlank()) Words.Incident.TEXT_ERROR else null,
                        ) {
                            PMTextarea(value = update, onChange = { update = it }, placeholder = Words.Incident.TEXT_PLACEHOLDER, rows = 3.0)
                        }
                        PMInline(justify = PMInlineJustify.End) {
                            PMButton(label = Words.Incident.SEND, appearance = PMButtonAppearance.SoftAccent, icon = PMIconRole.Send, onClick = ::post)
                        }
                    }
                }
            }
            PMCard(title = Words.Incident.TIMELINE) {
                PMTimeline(
                    label = Words.Incident.timelineLabel(incident.id),
                    events = incident.updates.reversed().map { entry ->
                        PMTimelineEvent(
                            title = Words.Incident.updateTitle(Words.incidentStatus(entry.status), app.console.nameOf(entry.byId)),
                            time = format.dayTime(entry.at),
                            detail = entry.text,
                            tone = updateTone(entry.status),
                        )
                    },
                )
            }
            if (!open) {
                PMCard(title = Words.Incident.REVIEW) {
                    val review = incident.review
                    if (review == null) {
                        PMText(text = Words.Incident.NO_REVIEW, tone = PMTextTone.Secondary)
                    } else {
                        PMAccordion(
                            headingLevel = PMAccordionHeadingLevel.HeadingLevel3,
                            defaultValue = listOf("summary"),
                            items = listOf(
                                PMAccordionItem(value = "summary", label = Words.Incident.REVIEW_SUMMARY, content = { PMText(text = review.summary) }),
                                PMAccordionItem(value = "impact", label = Words.Incident.REVIEW_IMPACT, content = { PMText(text = review.impact) }),
                                PMAccordionItem(value = "cause", label = Words.Incident.REVIEW_CAUSE, content = { PMText(text = review.cause) }),
                                PMAccordionItem(
                                    value = "followUps",
                                    label = Words.Incident.REVIEW_FOLLOW_UPS,
                                    content = {
                                        PMList(label = Words.Incident.REVIEW_FOLLOW_UPS) { review.followUps.forEach { PMListItem(title = it) } }
                                    },
                                ),
                            ),
                        )
                    }
                }
            }
        }
    }
    PMConfirmDialog(
        open = resolving,
        onOpenChange = { resolving = it },
        tone = PMConfirmDialogTone.Accent,
        title = Words.Incident.resolveTitle(incident.id),
        description = Words.Incident.RESOLVE_BODY,
        confirmLabel = Words.Incident.RESOLVE_CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        onConfirm = ::resolve,
    )
}
