// Home: the morning question answered. Four numbers, income by month for a
// year, who still owes money with the most urgent first, the first tasks, and
// the month's allowance on Starter. A new account sees one empty state that
// offers a first invoice or the sample invoices. The tour opens over it once.
// Written by hand: a dashboard of panels, each built from the account's records.

package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMBadge
import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBanner
import dev.polymorph.ui.PMBannerTone
import dev.polymorph.ui.PMBarChart
import dev.polymorph.ui.PMBarChartMode
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChartSeries
import dev.polymorph.ui.PMChartSlot
import dev.polymorph.ui.PMChartValue
import dev.polymorph.ui.PMChartXAxis
import dev.polymorph.ui.PMChartYAxis
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMDeltaDirection
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMMeterMessages
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatDelta
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTour
import dev.polymorph.ui.PMTourEnd
import dev.polymorph.ui.PMTourMessages
import dev.polymorph.ui.PMTourStep
import dev.polymorph.ui.PMValueFormat
import dev.polymorph.ui.PMValueFormatStyle
import java.time.LocalTime
import java.time.ZoneId
import kotlin.math.abs
import kotlin.math.roundToInt

/** How many unpaid invoices the waiting panel lists. */
private const val WAITING_SHOWN = 5

/** Months the income chart covers. */
private const val INCOME_MONTHS = 12

@Composable
fun HomeRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val tourOpen by app.tourOpen.collectAsState()
    val account = state.me ?: return
    val empty = heldEmpty(app)
    val status = loadStatus(app, "home")
    val today = app.store.today
    val invoices = if (empty) emptyList() else account.invoices
    val summary = Invoices.summarise(invoices, app.store.now, app.store.zone)
    val money = { amount: Double -> account.money(amount, whole = true) }
    val first = account.name.substringBefore(' ')
    val part = when (LocalTime.now(ZoneId.systemDefault()).hour) {
        in 0..11 -> "morning"
        in 12..17 -> "afternoon"
        else -> "evening"
    }

    // The tour opens over a new account's first Home, once.
    LaunchedEffect(account.id, account.tour, status) {
        if (account.tour == TourState.New && status == PMLoadStatus.Ready) app.tourOpen.value = true
    }

    PMDashboard(
        loadStatus = status,
        onRetry = { app.loads.retry("home") },
        title = Words.Home.greeting(part, first),
        description = Words.Home.description(account.business.name, Dates.long(today)),
        onRefresh = { app.refresh { app.notify(Words.Home.REFRESHED) } },
        refreshing = refreshing,
        refreshLabel = Words.Home.REFRESH,
        actions = {
            PMButton(label = Words.Home.NEW, icon = PMIconRole.Add, appearance = PMButtonAppearance.SolidAccent, onClick = { newInvoice(app) })
        },
        stats = if (invoices.isEmpty()) null else stats(summary, money),
        primary = {
            PMStack(gap = PMSpaceStep.S5) {
                if (!account.setup.finished) {
                    PMBanner(
                        text = Words.Home.resume(account.setup.step, Store.SETUP_LAST + 1),
                        tone = PMBannerTone.Info,
                        action = { PMButton(label = Words.Home.RESUME, appearance = PMButtonAppearance.OutlineAccent, onClick = { app.setupLater.value = false }) },
                    )
                }
                if (invoices.isEmpty()) {
                    PMCard {
                        PMStack(gap = PMSpaceStep.S2) {
                            PMEmptyState(
                                title = Words.Home.EMPTY_TITLE,
                                description = Words.Home.EMPTY_BODY,
                                icon = PMIconRole.Document,
                                action = { PMButton(label = Words.Home.NEW, icon = PMIconRole.Add, appearance = PMButtonAppearance.SolidAccent, onClick = { newInvoice(app) }) },
                            )
                            // EmptyState sets its two actions in one row that truncates on a phone, so the second sits under it.
                            PMInline(justify = PMInlineJustify.Center) {
                                PMButton(
                                    label = Words.Home.SAMPLE,
                                    appearance = PMButtonAppearance.OutlineNeutral,
                                    onClick = {
                                        app.store.loadSample()
                                        app.notify(Words.Home.SAMPLE_DONE)
                                    },
                                )
                            }
                        }
                    }
                } else {
                    Income(app, account, invoices)
                    Waiting(app, account, invoices)
                }
            }
        },
        secondary = {
            PMStack(gap = PMSpaceStep.S5) {
                if (!account.tasksHidden) FirstTasks(app, account)
                Allowance(app, account)
            }
        },
    )

    PMTour(
        steps = Words.Tour.STEPS.map { (id, title, body) -> PMTourStep(id = id, title = title, body = body) },
        open = tourOpen,
        onEnd = { end ->
            app.tourOpen.value = false
            app.store.setTour(if (end == PMTourEnd.Finished) TourState.Finished else TourState.Skipped)
            app.notify(if (end == PMTourEnd.Finished) Words.Tour.FINISHED else Words.Tour.SKIPPED)
        },
        messages = PMTourMessages(
            next = Words.Tour.NEXT,
            previous = Words.Tour.PREVIOUS,
            done = Words.Tour.DONE,
            close = Words.Tour.CLOSE,
            position = { position, count -> Words.Tour.position(position.toInt(), count.toInt()) },
        ),
    )
}

/** Opens a new invoice, or says the month's allowance is used. */
fun newInvoice(app: Fennel, clientId: String? = null) {
    if (app.store.invoiceRefusal() != null) {
        app.notify(Words.Invoice.LIMIT, Words.Home.UPGRADE) { app.router.show(Tab.Account, Destination.Plans) }
        return
    }
    app.router.show(Tab.Invoices, Destination.InvoiceEdit(clientId = clientId))
}

private fun stats(summary: Invoices.Summary, money: (Double) -> String): List<PMStatProps> {
    val change = summary.paidThisMonth - summary.paidLastMonth
    return listOf(
        PMStatProps(
            label = Words.Home.OUTSTANDING,
            value = money(summary.outstanding),
            icon = PMIconRole.Document,
            description = Words.plural(summary.outstandingCount, "invoice"),
        ),
        PMStatProps(
            label = Words.Home.PAID,
            value = money(summary.paidThisMonth),
            icon = PMIconRole.Confirm,
            delta = if (summary.paidLastMonth == 0.0 && summary.paidThisMonth == 0.0) {
                null
            } else {
                PMStatDelta(value = money(abs(change)), direction = if (change >= 0) PMDeltaDirection.Up else PMDeltaDirection.Down)
            },
            deltaLabel = { facts -> Words.Home.paidDelta((if (facts.direction == PMDeltaDirection.Up) "+" else "−") + facts.value) },
        ),
        PMStatProps(
            label = Words.Home.OVERDUE,
            value = money(summary.overdue),
            icon = PMIconRole.Warning,
            description = if (summary.overdueCount == 0) Words.Home.NOTHING_LATE else Words.plural(summary.overdueCount, "invoice"),
        ),
        PMStatProps(
            label = Words.Home.DAYS,
            value = summary.daysToPay?.toString() ?: "–",
            icon = PMIconRole.Time,
            description = if (summary.daysToPay == null) Words.Home.DAYS_NONE else Words.Home.DAYS_NOTE,
        ),
    )
}

@Composable
private fun Income(app: Fennel, account: Account, invoices: List<Invoice>) {
    val months = Invoices.incomeByMonth(invoices, app.store.now, app.store.zone, INCOME_MONTHS)
    PMCard(title = Words.Home.INCOME) {
        if (months.all { it.paid == 0.0 && it.waiting == 0.0 }) {
            PMEmptyState(title = Words.Home.INCOME_NONE, description = Words.Home.INCOME_NONE_BODY, icon = PMIconRole.Ledger)
        } else {
            PMBarChart(
                label = Words.Home.INCOME_LABEL,
                mode = PMBarChartMode.Stacked,
                data = months.map {
                    mapOf(
                        "month" to PMChartValue.Text(Dates.month(it.month.atDay(1))),
                        "paid" to PMChartValue.Number(it.paid.roundToInt().toDouble()),
                        "waiting" to PMChartValue.Number(it.waiting.roundToInt().toDouble()),
                    )
                },
                series = listOf(
                    PMChartSeries(key = "paid", label = Words.Home.INCOME_PAID, slot = PMChartSlot.Slot1),
                    PMChartSeries(key = "waiting", label = Words.Home.INCOME_WAITING, slot = PMChartSlot.Slot2),
                ),
                x = PMChartXAxis(key = "month"),
                y = PMChartYAxis(
                    format = PMValueFormat(style = PMValueFormatStyle.Currency, currency = account.business.currency.code, maximumFractionDigits = 0.0),
                ),
            )
        }
    }
}

@Composable
private fun Waiting(app: Fennel, account: Account, invoices: List<Invoice>) {
    val today = app.store.today
    val unpaid = invoices
        .filter { it.status == InvoiceStatus.Sent }
        .sortedBy { it.due }
    PMCard(title = Words.Home.WAITING) {
        if (unpaid.isEmpty()) {
            PMEmptyState(title = Words.Home.WAITING_NONE, description = Words.Home.WAITING_NONE_BODY, icon = PMIconRole.Confirm)
        } else {
            PMStack(gap = PMSpaceStep.S3) {
                PMList(label = Words.Home.WAITING_LABEL) {
                    unpaid.take(WAITING_SHOWN).forEach { invoice ->
                        val late = Invoices.daysLate(invoice, today)
                        PMListItem(
                            title = account.client(invoice.clientId)?.name.orEmpty(),
                            description = "${invoice.number} · ${if (late > 0) Words.Home.late(late) else Words.Home.dueIn(-late)}",
                            meta = account.money(Invoices.totalOf(invoice)),
                            onSelect = { app.router.show(Tab.Invoices, Destination.InvoiceView(invoice.id)) },
                        )
                    }
                }
                PMButton(
                    label = Words.Home.ALL,
                    appearance = PMButtonAppearance.GhostAccent,
                    trailingIcon = PMIconRole.Forward,
                    onClick = {
                        app.invoiceFilter.value = InvoiceFilter()
                        app.router.select(Tab.Invoices)
                    },
                )
            }
        }
    }
}

@Composable
private fun FirstTasks(app: Fennel, account: Account) {
    val tasks = Tasks.of(account)
    val done = tasks.count { it.done }
    PMCard(title = Words.Home.TASKS) {
        PMStack(gap = PMSpaceStep.S3) {
            PMProgress(value = done * 100.0 / tasks.size, label = Words.Home.progress(done, tasks.size))
            PMText(Words.Home.progress(done, tasks.size), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            if (done == tasks.size) {
                PMText(Words.Home.ALL_DONE, tone = PMTextTone.Secondary)
                PMButton(label = Words.Home.HIDE, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.store.hideTasks() })
            } else {
                PMList(label = Words.Home.TASKS) {
                    tasks.forEach { task ->
                        PMListItem(
                            title = Words.Home.TASK_LABELS.getValue(task.id),
                            description = if (task.done) null else Words.Home.TASK_ACTIONS.getValue(task.id),
                            onSelect = if (task.done) null else ({ doTask(app, task.id) }),
                            trailing = {
                                PMBadge(
                                    if (task.done) Words.Home.TASK_DONE else Words.Home.TASK_OPEN,
                                    tone = if (task.done) PMBadgeTone.Success else PMBadgeTone.Neutral,
                                    icon = if (task.done) PMIconRole.Confirm else null,
                                )
                            },
                        )
                    }
                }
            }
        }
    }
}

private fun doTask(app: Fennel, task: TaskId) {
    when (task) {
        TaskId.Setup -> app.setupLater.value = false
        TaskId.Send, TaskId.Paid -> app.router.select(Tab.Invoices)
        TaskId.Invite -> app.router.select(Tab.Account)
        TaskId.Tour -> app.tourOpen.value = true
    }
}

@Composable
private fun Allowance(app: Fennel, account: Account) {
    val plan = app.store.content.plan(account.plan)
    val allowance = Invoices.allowance(account, plan, app.store.now, app.store.zone)
    PMCard(title = Words.Home.ALLOWANCE) {
        PMStack(gap = PMSpaceStep.S3) {
            if (allowance != null) {
                PMMeter(
                    label = Words.Home.ALLOWANCE_LABEL,
                    value = allowance.used.toDouble(),
                    min = 0.0,
                    max = allowance.limit.toDouble(),
                    warning = allowance.limit - 1.0,
                    danger = allowance.limit.toDouble(),
                    valueText = Words.Home.allowance(allowance.used, allowance.limit),
                    messages = PMMeterMessages(warning = Words.Home.NEARLY, danger = Words.Home.USED_UP),
                )
                PMText(Words.Home.ALLOWANCE_NOTE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                PMButton(label = Words.Home.UPGRADE, appearance = PMButtonAppearance.OutlineAccent, onClick = { app.router.show(Tab.Account, Destination.Plans) })
            } else {
                PMText(Words.Home.unlimited(plan.name))
                Billing.renewsOn(account, app.store.zone)?.let { PMText(Words.Home.renews(Dates.day(it)), size = PMTextSize.Sm, tone = PMTextTone.Secondary) }
                PMButton(label = Words.Home.MANAGE, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.show(Tab.Account, Destination.Plans) })
            }
        }
    }
}
