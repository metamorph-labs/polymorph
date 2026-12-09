// The first-run setup, full screen before the product: five steps, each saved
// when the person continues, so leaving and coming back opens the step reached.
// "Finish later" leaves for Home, which offers to resume. A paid plan in the last
// step passes through the checkout, which asks for no card and says so.

package dev.polymorph.examples.fennel

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import dev.polymorph.ui.PMAlert
import dev.polymorph.ui.PMAlertTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCheckbox
import dev.polymorph.ui.PMCheckedState
import dev.polymorph.ui.PMChoiceCard
import dev.polymorph.ui.PMChoiceCardOption
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDescriptionListOrientation
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMNumberFormat
import dev.polymorph.ui.PMNumberFormatStyle
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMRadioGroup
import dev.polymorph.ui.PMRadioOption
import dev.polymorph.ui.PMSegmentedControl
import dev.polymorph.ui.PMSegmentedControlOption
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStep
import dev.polymorph.ui.PMStepper
import dev.polymorph.ui.PMStepperOrientation
import dev.polymorph.ui.PMStepperSpokenState
import dev.polymorph.ui.PMTagInput
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/** The font scale from which the setup steps stand in a column. */
private const val LARGE_TEXT = 1.3f

private data class Fault(val id: String, val label: String)

@Composable
fun SetupRoute(app: Fennel) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val content = app.store.content
    var step by rememberSaveable { mutableIntStateOf(minOf(account.setup.step, Store.SETUP_LAST)) }
    var submitted by rememberSaveable { mutableStateOf(false) }

    var name by rememberSaveable { mutableStateOf(account.name) }
    var role by rememberSaveable { mutableStateOf(account.role) }

    var business by rememberSaveable { mutableStateOf(account.business.name) }
    var kind by rememberSaveable { mutableStateOf(account.business.kind) }
    var country by rememberSaveable { mutableStateOf<String?>(account.business.country) }
    var currency by rememberSaveable { mutableStateOf(account.business.currency) }
    var terms by rememberSaveable { mutableIntStateOf(account.business.terms) }

    val first = account.invoice(Store.FIRST_INVOICE_ID)
    var client by rememberSaveable { mutableStateOf(account.client(first?.clientId)?.name.orEmpty()) }
    var work by rememberSaveable { mutableStateOf(first?.lines?.firstOrNull()?.description.orEmpty()) }
    var amount by rememberSaveable { mutableStateOf(first?.lines?.firstOrNull()?.rate) }

    var invites by rememberSaveable { mutableStateOf(account.invites) }

    var plan by rememberSaveable { mutableStateOf(if (account.plan != PlanId.Free) account.plan else account.setup.pendingPlan ?: PlanId.Free) }
    var period by rememberSaveable { mutableStateOf(account.period) }
    var paying by rememberSaveable { mutableStateOf(false) }

    fun faultsOf(at: Int): List<Fault> = buildList {
        if (at == 0) {
            if (name.isBlank()) add(Fault("setup-name", Words.Setup.NAME_MISSING))
            if (role.isBlank()) add(Fault("setup-role", Words.Setup.ROLE_MISSING))
        }
        if (at == 1) {
            if (business.isBlank()) add(Fault("setup-business", Words.Setup.BUSINESS_MISSING))
            if (country == null) add(Fault("setup-country", Words.Setup.COUNTRY_MISSING))
        }
        if (at == 2) {
            if (client.isBlank()) add(Fault("setup-client", Words.Setup.CLIENT_MISSING))
            if (work.isBlank()) add(Fault("setup-work", Words.Setup.WORK_MISSING))
            if ((amount ?: 0.0) <= 0.0) add(Fault("setup-amount", Words.Setup.AMOUNT_MISSING))
        }
    }
    val faults = if (submitted) faultsOf(step) else emptyList()
    fun faultOf(id: String): String? = faults.firstOrNull { it.id == id }?.label

    /** Writes the current step to the account. Returns false when the step has faults. */
    fun save(): Boolean {
        if (faultsOf(step).isNotEmpty()) {
            submitted = true
            return false
        }
        when (step) {
            0 -> app.store.saveYou(name, role)
            1 -> app.store.saveBusiness(Business(business, kind, country ?: account.business.country, currency, terms))
            2 -> app.store.saveFirstInvoice(client, work, amount ?: 0.0)
            3 -> app.store.saveInvites(invites)
        }
        submitted = false
        return true
    }

    fun finish() {
        app.store.finishSetup()
        app.setupLater.value = false
        app.router.reset(Tab.Home)
        app.notify(Words.Toasts.SETUP_DONE)
    }

    if (paying) {
        CheckoutScreen(app, plan, period, onDone = ::finish, onCancel = { paying = false })
        return
    }

    val submit = {
        if (step < Store.SETUP_LAST) {
            if (save()) step += 1
        } else if (plan == account.plan && (plan == PlanId.Free || period == account.period)) {
            finish()
        } else if (plan == PlanId.Free) {
            app.store.changePlan(PlanId.Free, Period.Monthly)
            finish()
        } else {
            paying = true
        }
    }
    val later = {
        if (step < Store.SETUP_LAST && faultsOf(step).isEmpty()) save()
        app.setupLater.value = true
        app.router.reset(Tab.Home)
        app.notify(Words.Toasts.SETUP_LATER)
    }

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Setup.TITLE,
        description = Words.Setup.DESCRIPTION,
        onSubmit = submit,
        leadingAction = { PMButton(label = Words.Setup.LATER, appearance = PMButtonAppearance.GhostNeutral, onClick = later) },
        actions = {
            PMButton(label = if (step == Store.SETUP_LAST) Words.Setup.FINISH else Words.Setup.NEXT, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
            if (step == 2 || step == 3) {
                PMButton(
                    label = Words.Setup.SKIP,
                    appearance = PMButtonAppearance.OutlineNeutral,
                    onClick = {
                        app.store.reachStep(step + 1)
                        submitted = false
                        step += 1
                    },
                )
            }
            if (step > 0) {
                PMButton(
                    label = Words.Setup.BACK,
                    appearance = PMButtonAppearance.GhostNeutral,
                    icon = PMIconRole.Back,
                    onClick = {
                        submitted = false
                        step -= 1
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMStepper(
                steps = Words.Setup.STEPS.mapIndexed { index, (label, description) ->
                    PMStep(label = label, description = description, error = submitted && index == step && faults.isNotEmpty())
                },
                activeIndex = step.toDouble(),
                // Five steps side by side break their words at large text, so they stand in a column there.
                orientation = if (LocalDensity.current.fontScale >= LARGE_TEXT) PMStepperOrientation.Vertical else PMStepperOrientation.Horizontal,
                onStepSelect = { index ->
                    if (index.toInt() <= maxOf(account.setup.step, step)) {
                        submitted = false
                        step = index.toInt()
                    }
                },
                spoken = { facts ->
                    val word = when (facts.state) {
                        PMStepperSpokenState.Completed -> Words.Setup.COMPLETE
                        PMStepperSpokenState.Active -> Words.Setup.CURRENT
                        PMStepperSpokenState.Upcoming -> Words.Setup.UPCOMING
                        PMStepperSpokenState.Error -> Words.Setup.ERROR
                    }
                    Words.Setup.spoken(facts.position.toInt(), facts.count.toInt(), word)
                },
            )
            if (faults.size > 1) {
                PMErrorSummary(title = Words.Setup.summary(faults.size), errors = faults.map { PMErrorSummaryError(it.label, it.id) })
            }
            when (step) {
                0 -> PMCard(title = Words.Setup.YOU_TITLE) {
                    PMStack(gap = PMSpaceStep.S5) {
                        PMFormField(label = Words.Setup.NAME, description = Words.Setup.NAME_HELP, required = true, error = faultOf("setup-name"), id = "setup-name") {
                            PMInput(value = name, onChange = { name = it }, autoComplete = "name", invalid = faultOf("setup-name") != null)
                        }
                        PMFormField(label = Words.Setup.ROLE, description = Words.Setup.ROLE_HELP, required = true, error = faultOf("setup-role"), id = "setup-role") {
                            PMInput(value = role, onChange = { role = it }, autoComplete = "organization-title", invalid = faultOf("setup-role") != null)
                        }
                    }
                }
                1 -> PMCard(title = Words.Setup.BUSINESS_TITLE) {
                    PMStack(gap = PMSpaceStep.S5) {
                        PMFormField(label = Words.Setup.BUSINESS, description = Words.Setup.BUSINESS_HELP, required = true, error = faultOf("setup-business"), id = "setup-business") {
                            PMInput(value = business, onChange = { business = it }, autoComplete = "organization", invalid = faultOf("setup-business") != null)
                        }
                        PMFormField(label = Words.Setup.KIND) {
                            PMRadioGroup(
                                options = Words.Setup.KINDS.map { (value, label) -> PMRadioOption(value.id, label) },
                                value = kind.id,
                                onChange = { value -> BusinessKind.of(value)?.let { kind = it } },
                            )
                        }
                        PMFormField(label = Words.Setup.COUNTRY, description = Words.Setup.COUNTRY_HELP, required = true, error = faultOf("setup-country"), id = "setup-country") {
                            PMCombobox(
                                options = content.countries.map { PMComboboxOption(it.code, it.name) },
                                value = country,
                                onChange = { value ->
                                    country = value
                                    content.country(value)?.let { currency = it.currency }
                                },
                                placeholder = Words.Setup.COUNTRY_PLACEHOLDER,
                                emptyMessage = Words.Setup.COUNTRY_EMPTY,
                                invalid = faultOf("setup-country") != null,
                            )
                        }
                        PMFormField(label = Words.Setup.CURRENCY, description = Words.Setup.CURRENCY_HELP) {
                            PMSelect(
                                options = Currency.entries.map { option(it.code, "${it.code} (${it.symbol})") },
                                value = currency.code,
                                onChange = { value -> Currency.of(value)?.let { currency = it } },
                            )
                        }
                        PMFormField(label = Words.Setup.TERMS, description = Words.Setup.TERMS_HELP) {
                            PMSelect(
                                options = Words.Setup.TERM_DAYS.map { option(it.toString(), Words.Setup.days(it)) },
                                value = terms.toString(),
                                onChange = { value -> value?.toIntOrNull()?.let { terms = it } },
                            )
                        }
                    }
                }
                2 -> PMCard(title = Words.Setup.INVOICE_TITLE) {
                    PMStack(gap = PMSpaceStep.S5) {
                        PMText(Words.Setup.INVOICE_LEDE, tone = PMTextTone.Secondary)
                        if (first != null) PMAlert(text = Words.Setup.made(first.number), tone = PMAlertTone.Success)
                        PMFormField(label = Words.Setup.CLIENT, description = Words.Setup.CLIENT_HELP, required = true, error = faultOf("setup-client"), id = "setup-client") {
                            PMInput(value = client, onChange = { client = it }, invalid = faultOf("setup-client") != null)
                        }
                        PMFormField(label = Words.Setup.WORK, description = Words.Setup.WORK_HELP, required = true, error = faultOf("setup-work"), id = "setup-work") {
                            PMInput(value = work, onChange = { work = it }, invalid = faultOf("setup-work") != null)
                        }
                        PMFormField(label = Words.Setup.AMOUNT, required = true, error = faultOf("setup-amount"), id = "setup-amount") {
                            PMNumberInput(
                                value = amount,
                                onChange = { amount = it },
                                min = 0.0,
                                step = 50.0,
                                format = PMNumberFormat(style = PMNumberFormatStyle.Currency, currency = account.business.currency.code),
                                invalid = faultOf("setup-amount") != null,
                            )
                        }
                    }
                }
                3 -> PMCard(title = Words.Setup.TEAM_TITLE) {
                    PMStack(gap = PMSpaceStep.S5) {
                        PMText(Words.Setup.TEAM_LEDE, tone = PMTextTone.Secondary)
                        PMFormField(label = Words.Setup.EMAILS, description = Words.Setup.EMAILS_HELP) {
                            InviteInput(invites, account.email) { invites = it }
                        }
                        val chosen = content.plan(plan)
                        PMText(Words.Setup.seats(chosen.name, chosen.seats), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    }
                }
                else -> PMCard(title = Words.Setup.PLAN_TITLE) {
                    PMStack(gap = PMSpaceStep.S5) {
                        PMText(Words.Setup.PLAN_LEDE, tone = PMTextTone.Secondary)
                        PMInline {
                            PMSegmentedControl(
                                label = Words.Setup.PERIOD,
                                value = period.id,
                                onChange = { value -> Period.of(value)?.let { period = it } },
                                options = listOf(
                                    PMSegmentedControlOption(Period.Monthly.id, Words.Setup.MONTHLY),
                                    PMSegmentedControlOption(Period.Yearly.id, Words.Setup.YEARLY),
                                ),
                            )
                        }
                        PMChoiceCard(
                            label = Words.Setup.PLAN,
                            value = plan.id,
                            onChange = { value -> PlanId.of(value)?.let { plan = it } },
                            options = content.plans.map { each ->
                                PMChoiceCardOption(
                                    value = each.id.id,
                                    label = if (each.monthly == 0.0) each.name else "${each.name}, ${Words.Setup.price(Money.price(Billing.monthlyPrice(each, period)))}",
                                    description = Words.Setup.DESCRIBE[each.id],
                                )
                            },
                        )
                    }
                }
            }
        }
    }
}

/** The invites field: addresses in lower case, refusing text that is not one, and the person's own. */
@Composable
fun InviteInput(invites: List<String>, own: String, onChange: (List<String>) -> Unit) {
    PMTagInput(
        value = invites,
        onChange = onChange,
        placeholder = Words.Setup.EMAILS_PLACEHOLDER,
        validate = { raw -> Checks.normalEmail(raw).takeIf { Checks.isEmail(raw) && it != own } },
        removeLabel = Words.Setup::remove,
        countLabel = { Words.Setup.addresses(it.count.toInt()) },
        removedLabel = { email, count -> Words.Setup.removed(email, count.toInt()) },
    )
}

/* The checkout ------------------------------------------------------------------- */

@Composable
fun CheckoutRoute(app: Fennel, plan: PlanId, period: Period, inSetup: Boolean) {
    CheckoutScreen(
        app = app,
        plan = plan,
        period = period,
        onDone = {
            app.router.back()
            if (!inSetup) app.router.back()
        },
        onCancel = { app.router.back() },
    )
}

/**
 * Starting a paid plan: what it costs and when, the statement that no card is asked for, and a box
 * to tick that says nothing is charged. A first paid plan starts with 30 days at no charge.
 */
@Composable
fun CheckoutScreen(app: Fennel, plan: PlanId, period: Period, onDone: () -> Unit, onCancel: () -> Unit) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val chosen = app.store.content.plan(plan)
    val trial = Billing.hasTrial(account)
    val charge = Billing.chargeFor(chosen, period)
    var agreed by rememberSaveable { mutableStateOf(false) }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var working by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val today = app.store.today
    val first = if (trial) today.plusDays(30) else today
    val price = Money.price(charge)
    val per = if (period == Period.Yearly) Words.Checkout.PER_YEAR else Words.Checkout.PER_MONTH
    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = Words.Checkout.title(chosen.name),
        description = Words.Checkout.DESCRIPTION,
        backLabel = Words.Shell.BACK,
        onBack = onCancel,
        onSubmit = submit@{
            submitted = true
            if (!agreed || working) return@submit
            working = true
            scope.launch {
                delay(WORK_MILLIS)
                app.store.changePlan(plan, period)
                working = false
                app.notify(Words.Checkout.started(chosen.name))
                onDone()
            }
        },
        actions = {
            PMButton(label = Words.Checkout.start(chosen.name), appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit, loading = working)
            PMButton(label = Words.Checkout.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onCancel)
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMAlert(text = Words.Checkout.NO_CARD_BODY, title = Words.Checkout.NO_CARD_TITLE, tone = PMAlertTone.Info)
            PMDescriptionList(
                orientation = PMDescriptionListOrientation.Horizontal,
                items = listOf(
                    PMDescriptionListItem(Words.Checkout.PLAN) { PMText(chosen.name) },
                    PMDescriptionListItem(Words.Checkout.PERIOD) { PMText(if (period == Period.Yearly) Words.Checkout.YEARLY else Words.Checkout.MONTHLY) },
                    PMDescriptionListItem(Words.Checkout.TODAY) { PMText(Money.price(if (trial) 0.0 else charge)) },
                    PMDescriptionListItem(Words.Checkout.THEN) { PMText("$price $per") },
                    PMDescriptionListItem(Words.Checkout.RENEWS) { PMText(Dates.day(first)) },
                ),
            )
            PMStack(gap = PMSpaceStep.S2) {
                PMCheckbox(
                    label = Words.Checkout.AGREE,
                    checked = if (agreed) PMCheckedState.Checked else PMCheckedState.Unchecked,
                    onCheckedChange = { agreed = it == PMCheckedState.Checked },
                    invalid = submitted && !agreed,
                )
                if (submitted && !agreed) PMText(Words.Checkout.AGREE_MISSING, size = PMTextSize.Sm)
            }
        }
    }
}
