// The plan and the password, both reached from Account. The plan screen shows
// the three plans priced for the chosen period, each with what changing to it
// means, the month's use on Starter, and the receipts. Moving up passes through
// the checkout; moving down asks first and applies at once.

package dev.polymorph.examples.fennel

import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMCopyButtonSize
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHeadingSize
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMMeterMessages
import dev.polymorph.ui.PMPasswordInput
import dev.polymorph.ui.PMPasswordInputAutoComplete
import dev.polymorph.ui.PMPricingTable
import dev.polymorph.ui.PMPricingTableHeadingLevel
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack

@Composable
fun PlansRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val content = app.store.content
    val empty = heldEmpty(app)
    var period by rememberSaveable { mutableStateOf(account.period) }
    var down by rememberSaveable { mutableStateOf<PlanId?>(null) }
    val current = content.plan(account.plan)
    val allowance = Invoices.allowance(account, current, app.store.now, app.store.zone)
    val receipts = if (empty) emptyList() else account.receipts.sortedByDescending { it.at }
    val label = { plan: PlanId ->
        when {
            plan == account.plan && (plan == PlanId.Free || period == account.period) -> null
            plan == account.plan -> Words.Plans.switchPeriod(if (period == Period.Yearly) Words.Plans.YEARLY.lowercase() else Words.Plans.MONTHLY.lowercase())
            Billing.isUpgrade(account.plan, plan) -> Words.Plans.upgrade(content.plan(plan).name)
            else -> Words.Plans.downgrade(content.plan(plan).name)
        }
    }
    PMDetailPage(
        loadStatus = loadStatus(app, "plans"),
        onRetry = { app.loads.retry("plans") },
        title = Words.Plans.TITLE,
        backLabel = Words.Account.TITLE,
        onBack = { app.router.back() },
        meta = { Text(Words.Plans.DESCRIPTION) },
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            PMAlert(text = Words.Plans.on(current.name), title = Words.Plans.CURRENT, tone = PMAlertTone.Info)
            if (allowance != null) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMHeading(Words.Plans.USAGE, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md)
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
                }
            }
            PMInline {
                PMSegmentedControl(
                    label = Words.Plans.PERIOD,
                    value = period.id,
                    onChange = { value -> Period.of(value)?.let { period = it } },
                    options = listOf(
                        PMSegmentedControlOption(Period.Monthly.id, Words.Plans.MONTHLY),
                        PMSegmentedControlOption(Period.Yearly.id, Words.Plans.YEARLY),
                    ),
                )
            }
            PMPricingTable(
                label = Words.Welcome.PLANS_LABEL,
                excludedLabel = Words.Welcome.EXCLUDED,
                headingLevel = PMPricingTableHeadingLevel.HeadingLevel3,
                plans = pricingPlans(content, period, current = account.plan, action = label) { plan ->
                    when {
                        plan != account.plan && !Billing.isUpgrade(account.plan, plan) -> down = plan
                        else -> app.router.open(Destination.Checkout(plan, period))
                    }
                },
            )
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(Words.Plans.RECEIPTS, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md)
                if (receipts.isEmpty()) {
                    PMEmptyState(title = Words.Plans.RECEIPTS_NONE, description = Words.Plans.RECEIPTS_NONE_BODY, icon = PMIconRole.Ledger)
                } else {
                    PMList(label = Words.Plans.RECEIPTS_LABEL) {
                        receipts.forEach { receipt ->
                            val plan = content.plan(receipt.plan)
                            PMListItem(
                                title = if (receipt.period == Period.Yearly) Words.Plans.yearlyLabel(plan.name) else Words.Plans.monthlyLabel(plan.name),
                                description = "${Dates.day(receipt.at)} · ${receipt.id}" + if (receipt.amount == 0.0) " · ${Words.Plans.TRIAL}" else "",
                                meta = Money.price(receipt.amount),
                                trailing = {
                                    PMCopyButton(value = receipt.id, label = Words.Plans.copy(receipt.id), copiedLabel = Words.Plans.COPIED, size = PMCopyButtonSize.Sm)
                                },
                            )
                        }
                    }
                }
            }
        }
    }
    val target = down?.let(content::plan)
    PMConfirmDialog(
        title = Words.Plans.downTitle(target?.name.orEmpty()),
        description = Words.Plans.downBody(if (down == PlanId.Free) Words.Plans.TO_FREE else Words.Plans.TO_SOLO),
        confirmLabel = Words.Plans.DOWN_CONFIRM,
        cancelLabel = Words.Invoice.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = down != null,
        onOpenChange = { if (!it) down = null },
        onConfirm = {
            val plan = down ?: return@PMConfirmDialog
            down = null
            app.store.changePlan(plan, if (plan == PlanId.Free) Period.Monthly else period)
            app.notify(Words.Account.on(content.plan(plan).name))
        },
    )
}

@Composable
fun PasswordRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val adding = account.secret == null
    var current by remember { mutableStateOf("") }
    var next by remember { mutableStateOf("") }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var wrong by rememberSaveable { mutableStateOf<PasswordChange?>(null) }
    val currentError = when {
        adding || !submitted -> null
        current.isEmpty() -> Words.PasswordScreen.CURRENT_MISSING
        wrong == PasswordChange.Wrong -> Words.PasswordScreen.CURRENT_WRONG
        else -> null
    }
    val nextError = when {
        !submitted -> null
        next.isEmpty() -> Words.SignUp.PASSWORD_MISSING
        next.length < Passwords.MIN_LENGTH -> Words.SignUp.PASSWORD_SHORT
        Passwords.strengthOf(next).score < 2 -> Words.SignUp.PASSWORD_WEAK
        wrong == PasswordChange.Same -> Words.PasswordScreen.SAME
        else -> null
    }
    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.PasswordScreen.TITLE,
        backLabel = Words.Account.TITLE,
        onBack = { app.router.back() },
        onSubmit = submit@{
            submitted = true
            wrong = null
            if ((!adding && current.isEmpty()) || next.length < Passwords.MIN_LENGTH || Passwords.strengthOf(next).score < 2) return@submit
            when (val result = app.store.changePassword(current, next)) {
                PasswordChange.Ok -> {
                    app.router.back()
                    app.notify(Words.PasswordScreen.CHANGED)
                }
                else -> wrong = result
            }
        },
        actions = {
            PMButton(label = if (adding) Words.PasswordScreen.ADD else Words.PasswordScreen.CHANGE, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
            PMButton(label = Words.PasswordScreen.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = { app.router.back() })
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (adding) {
                PMAlert(text = Words.PasswordScreen.PROVIDER_BODY, title = Words.PasswordScreen.PROVIDER_TITLE, tone = PMAlertTone.Info)
            } else {
                PMFormField(label = Words.PasswordScreen.CURRENT, required = true, error = currentError) {
                    PMPasswordInput(
                        toggleLabel = Words.Password.SHOW,
                        value = current,
                        onChange = {
                            current = it
                            wrong = null
                        },
                        autoComplete = PMPasswordInputAutoComplete.CurrentPassword,
                        invalid = currentError != null,
                    )
                }
            }
            PasswordField(Words.PasswordScreen.NEXT, next, { next = it }, nextError)
        }
    }
}
