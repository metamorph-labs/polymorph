// One deal (`screens/DealPage.tsx`): where it stands, what happens next, everything that has
// happened, and who it is with. The header wins, loses or reopens it, the menu edits or deletes
// it, and the stage steps move it. Written by hand: its actions and sections follow whether the
// deal is open, and its activity loads once with a failure the seed names.
//
// On a phone the web's aside (the details and the time in stage) follows the main column, as
// DetailPage stacks it.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineEdit
import dev.polymorph.ui.PMLink
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMMeterMessages
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSegmentedControlSize
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMStepper
import dev.polymorph.ui.PMStepperOrientation
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone

/** The deal whose activity fails to load the first time in a session, so the error can be seen. */
const val FAILING_DEAL_ID = "d-1002"

private const val FIRST_EVENTS = 8

/** The font scale from which the deal's stage steps stand in a column. */
private const val LARGE_TEXT = 1.3f

/** The days in one stage from which a deal has sat longer than usual, and from which it is stalled. */
private const val STAGE_LONG = 21.0
private const val STAGE_STALLED = 45.0

@Composable
fun DealRoute(store: PlumblineStore, state: AppState, dealId: String) {
    val deal = state.deal(dealId)
    if (deal == null) {
        Missing(
            title = Words.Deal.NOT_FOUND_TITLE,
            body = Words.Deal.NOT_FOUND_BODY,
            action = Words.Deal.NOT_FOUND_ACTION,
            backLabel = Words.Deal.BACK,
            onBack = { store.router.back() },
            onAction = { store.router.select(Tab.Pipeline) },
        )
        return
    }
    DealView(store, state, deal)
}

/** What a pushed screen shows when its record is gone: the way back. */
@Composable
fun Missing(title: String, body: String, action: String, backLabel: String, onBack: () -> Unit, onAction: () -> Unit) {
    PMDetailPage(loadStatus = PMLoadStatus.Ready, title = title, backLabel = backLabel, onBack = onBack) {
        PMEmptyState(
            icon = PMIconRole.Search,
            title = title,
            description = body,
            action = { PMButton(label = action, appearance = PMButtonAppearance.SoftAccent, onClick = onAction) },
        )
    }
}

@Composable
private fun DealView(store: PlumblineStore, state: AppState, deal: Deal) {
    val words = Words.Deal
    val today = store.today()
    val open = deal.isOpen
    val owner = state.person(deal.ownerId)
    val company = state.account(deal.accountId)
    val status = loadStatus(store, state, "deal:${deal.id}")
    val activityKey = "activity:${deal.id}"
    val loads by store.loads.state.collectAsState()
    val activity = LoadsStore.status(loads, activityKey)
    LaunchedEffect(activityKey, activity) { store.loads.load(activityKey, state.settings.load.millis, failOnce = deal.id == FAILING_DEAL_ID) }
    var kind by rememberSaveable { mutableStateOf(ActivityKind.Call) }
    var text by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    var all by rememberSaveable { mutableStateOf(false) }

    val events = remember(deal, state.activities, state.people) { timeline(state, deal) }
    val contacts = state.contacts.filter { it.id in deal.contactIds }
    val inStage = today - (deal.history.lastOrNull()?.day ?: deal.created)
    val stageIndex = if (open) Stage.OPEN.indexOf(deal.stage) else Stage.OPEN.size
    val visible = if (all) events else events.take(FIRST_EVENTS)

    val log = {
        tried = true
        if (text.isNotBlank()) {
            store.dispatch(Action.Log(deal.id, kind, text.trim(), today, state.accountId ?: ""))
            text = ""
            tried = false
            store.notify(Words.Deal.Activity.ADDED)
        }
    }

    PMDetailPage(
        loadStatus = if (status is PMLoadStatus.Empty) PMLoadStatus.Ready else status,
        onRetry = { store.loads.retry("deal:${deal.id}") },
        title = deal.name,
        backLabel = words.BACK,
        onBack = { store.router.back() },
        meta = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                StageBadge(deal.stage)
                if (open) ForecastBadge(deal.forecast)
                PMText(text = Format.money(deal.value), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                owner?.let {
                    PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center) {
                        PMAvatar(name = it.name, size = PMControlSize.Sm)
                        PMText(text = it.name, size = PMTextSize.Sm)
                    }
                }
            }
        },
        actions = {
            PMInline(gap = PMSpaceStep.S2, align = PMInlineAlign.Center, wrap = true) {
                if (open) {
                    PMButton(label = words.WIN, icon = PMIconRole.Confirm, appearance = PMButtonAppearance.SolidAccent, onClick = { store.openOverlay(Overlay.Win(deal.id)) })
                    PMButton(label = words.LOSE, appearance = PMButtonAppearance.OutlineNeutral, onClick = { store.openOverlay(Overlay.Lose(deal.id)) })
                } else {
                    PMButton(
                        label = words.REOPEN,
                        icon = PMIconRole.Undo,
                        appearance = PMButtonAppearance.OutlineNeutral,
                        onClick = { moveDeals(store, setOf(deal.id), Stage.Negotiation) },
                    )
                }
                PMMenu(
                    align = PMMenuAlign.End,
                    trigger = { PMButton(label = words.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.GhostNeutral) },
                    items = dealEntries(store, deal, brief = true),
                )
            }
        },
        aside = {
            PMStack(gap = PMSpaceStep.S5) {
                PMCard(title = Words.Deal.Facts.TITLE) {
                    PMDescriptionList(items = facts(store, deal, company, owner, today))
                }
                PMCard(title = Words.Deal.Age.TITLE) {
                    if (open) {
                        PMMeter(
                            label = Words.Deal.Age.LABEL,
                            value = inStage.toDouble(),
                            max = 60.0,
                            warning = STAGE_LONG,
                            danger = STAGE_STALLED,
                            valueText = Words.Deal.Age.text(inStage, Words.stage(deal.stage)),
                            messages = PMMeterMessages(warning = Words.Deal.Age.HIGH, danger = Words.Deal.Age.OVER),
                        )
                    } else {
                        PMText(text = Words.Deal.Age.cycle(deal.close - deal.created))
                    }
                }
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMStack(gap = PMSpaceStep.S2) {
                PMStepper(
                    // Five steps across a phone leave each label a fifth of the width; at a large
                    // text size the labels break inside words, so the steps stand in a column.
                    orientation = if (LocalDensity.current.fontScale >= LARGE_TEXT) PMStepperOrientation.Vertical else PMStepperOrientation.Horizontal,
                    activeIndex = stageIndex.toDouble(),
                    steps = Stage.OPEN.map { PMStep(label = Words.stage(it)) } +
                        PMStep(label = if (open) words.CLOSED_STEP else Words.stage(deal.stage), error = deal.stage == Stage.Lost),
                    onStepSelect = if (open) {
                        { index ->
                            val stage = Stage.OPEN.getOrNull(index.toInt())
                            when {
                                stage == null -> store.openOverlay(Overlay.Win(deal.id))
                                stage != deal.stage -> moveDeals(store, setOf(deal.id), stage)
                            }
                        }
                    } else {
                        null
                    },
                )
                if (open) PMText(text = words.STEPS_HINT, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            }
            PMCard(title = Words.Deal.NextStep.TITLE) {
                if (open) {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMInlineEdit(
                            label = Words.Deal.NextStep.LABEL,
                            value = deal.nextStep,
                            placeholder = Words.Deal.NextStep.PLACEHOLDER,
                            onCommit = { next ->
                                store.dispatch(Action.NextStep(deal.id, next, deal.nextStepDay))
                                store.notify(Words.Deal.Said.NEXT_STEP)
                            },
                        )
                        PMFormField(label = Words.Deal.NextStep.DUE_LABEL) {
                            PMDatePicker(
                                value = deal.nextStepDay?.let(::calendarDate),
                                onChange = { next -> store.dispatch(Action.NextStep(deal.id, deal.nextStep, next?.day())) },
                                locale = Format.LOCALE,
                                size = PMControlSize.Sm,
                                clearable = true,
                            )
                        }
                    }
                } else {
                    PMText(text = Words.Deal.NextStep.CLOSED, tone = PMTextTone.Secondary)
                }
            }
            PMCard(title = Words.Deal.Activity.TITLE) {
                PMStack(gap = PMSpaceStep.S5) {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMSegmentedControl(
                            size = PMSegmentedControlSize.Sm,
                            label = Words.Deal.Activity.KIND,
                            options = ActivityKind.entries.map { PMSegmentedControlOption(value = it.key, label = Words.kind(it)) },
                            value = kind.key,
                            onChange = { value -> keyOf<ActivityKind>(value)?.let { kind = it } },
                        )
                        PMFormField(label = Words.Deal.Activity.TEXT, error = if (tried && text.isBlank()) Words.Deal.Activity.REQUIRED else null) {
                            PMTextarea(value = text, onChange = { text = it }, rows = 2.0, placeholder = Words.Deal.Activity.PLACEHOLDER)
                        }
                        PMInline {
                            PMButton(label = Words.Deal.Activity.ADD, icon = PMIconRole.Add, appearance = PMButtonAppearance.SoftAccent, onClick = log)
                        }
                    }
                    when (activity) {
                        Load.Failed -> PMAlert(
                            tone = PMAlertTone.Danger,
                            title = Words.Deal.Activity.FAILED_TITLE,
                            action = {
                                PMButton(
                                    label = Words.Deal.Activity.RETRY,
                                    icon = PMIconRole.Refresh,
                                    appearance = PMButtonAppearance.OutlineNeutral,
                                    size = PMControlSize.Sm,
                                    onClick = { store.loads.retry(activityKey) },
                                )
                            },
                        ) {
                            PMText(text = Words.Deal.Activity.FAILED_BODY)
                        }
                        Load.Loading -> PMText(text = "${Words.Common.LOADING}…", tone = PMTextTone.Secondary)
                        else -> PMStack(gap = PMSpaceStep.S3) {
                            PMTimeline(label = Words.Deal.Activity.label(deal.name), events = visible)
                            if (events.size > visible.size) {
                                PMInline {
                                    PMButton(
                                        label = Words.Deal.Activity.older(events.size - visible.size),
                                        appearance = PMButtonAppearance.GhostNeutral,
                                        size = PMControlSize.Sm,
                                        onClick = { all = true },
                                    )
                                }
                            }
                        }
                    }
                }
            }
            PMCard(title = Words.Deal.Contacts.TITLE) {
                if (contacts.isEmpty()) {
                    PMText(text = Words.Deal.Contacts.NONE, tone = PMTextTone.Secondary)
                } else {
                    PMList(label = Words.Deal.Contacts.LABEL) {
                        contacts.forEach { contact ->
                            PMListItem(
                                title = contact.name,
                                description = "${contact.title} · ${contact.email}",
                                leading = { PMAvatar(name = contact.name, size = PMControlSize.Sm) },
                            )
                        }
                    }
                }
            }
        }
    }
}

private fun facts(store: PlumblineStore, deal: Deal, company: Account?, owner: Person?, today: Int): List<PMDescriptionListItem> {
    val words = Words.Deal.Facts
    val open = deal.isOpen
    fun text(value: String) = @Composable { PMText(text = value) }
    return listOfNotNull(
        PMDescriptionListItem(words.ACCOUNT) {
            if (company != null) {
                PMLink(children = company.name, href = "account:${company.id}", onNavigate = { store.router.open(Destination.Account(company.id)) })
            }
        },
        PMDescriptionListItem(words.OWNER, text(owner?.name ?: "")),
        PMDescriptionListItem(words.VALUE, text(Format.money(deal.value))),
        if (open) PMDescriptionListItem(words.CATEGORY, text(Words.forecast(deal.forecast))) else null,
        PMDescriptionListItem(
            if (open) words.CLOSE else words.CLOSED_ON,
            text(if (open) "${Format.day(deal.close)} (${Words.Common.fromToday(deal.close - today)})" else Format.day(deal.close)),
        ),
        deal.lostReason?.let { PMDescriptionListItem(words.REASON, text(Words.reason(it))) },
        PMDescriptionListItem(words.CREATED, text(Format.day(deal.created))),
        PMDescriptionListItem(words.SOURCE, text(Words.source(deal.source))),
        PMDescriptionListItem(words.ID, text(Words.Common.dealId(deal.id))),
    )
}

/** The deal's stage changes and its activity as one timeline, newest first. */
private fun timeline(state: AppState, deal: Deal): List<PMTimelineEvent> {
    val words = Words.Deal.Activity
    data class Dated(val day: Int, val order: Int, val event: PMTimelineEvent)
    val dated = mutableListOf<Dated>()
    deal.history.forEachIndexed { index, entry ->
        val title = when {
            index == 0 -> words.CREATED
            entry.stage == Stage.Won -> words.WON
            entry.stage == Stage.Lost -> words.lost(deal.lostReason?.let(Words::reason) ?: Words.stage(Stage.Lost))
            else -> words.moved(Words.stage(entry.stage))
        }
        dated += Dated(
            entry.day,
            index,
            PMTimelineEvent(
                title = title,
                time = Format.day(entry.day),
                icon = when (entry.stage) {
                    Stage.Won -> PMIconRole.Confirm
                    Stage.Lost -> PMIconRole.Close
                    else -> PMIconRole.Next
                },
                tone = stageTimelineTone(entry.stage),
            ),
        )
    }
    state.activities.filter { it.dealId == deal.id }.forEachIndexed { index, activity ->
        dated += Dated(
            activity.day,
            100 + index,
            PMTimelineEvent(
                title = activity.text,
                time = Format.day(activity.day),
                detail = words.by(Words.kind(activity.kind), state.name(activity.byId)),
                icon = kindIcon(activity.kind),
                tone = PMTimelineTone.Neutral,
            ),
        )
    }
    return dated.sortedWith(compareByDescending<Dated> { it.day }.thenByDescending { it.order }).map { it.event }
}
