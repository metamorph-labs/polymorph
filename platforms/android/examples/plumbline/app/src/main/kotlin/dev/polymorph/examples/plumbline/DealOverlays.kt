// What can be done to a deal from any screen (`parts/DealActions.tsx`, `parts/DealForm.tsx`): the
// form in a drawer, winning, losing and deleting. Each change says what it did in a toast that can
// undo it, by putting back the deals as they were.

package dev.polymorph.examples.plumbline

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTextarea

@Composable
fun DealOverlays(store: PlumblineStore, state: AppState) {
    val overlay by store.overlay.collectAsState()
    val close = store::closeOverlay
    when (val open = overlay) {
        is Overlay.Form -> key(open) { DealForm(store, state, open, close) }
        is Overlay.Win -> state.deal(open.dealId)?.let { deal -> key(open) { WinDialog(store, deal, close) } }
        is Overlay.Lose -> state.deal(open.dealId)?.let { deal -> key(open) { LoseDialog(store, state, deal, close) } }
        else -> Unit
    }
    val removing = (overlay as? Overlay.Remove)?.dealIds.orEmpty().mapNotNull(state::deal)
    PMConfirmDialog(
        open = overlay is Overlay.Remove,
        onOpenChange = { if (!it) close() },
        tone = PMConfirmDialogTone.Danger,
        title = Words.Remove.title(removing.size, removing.firstOrNull()?.name ?: ""),
        description = Words.Remove.BODY,
        confirmLabel = Words.Remove.CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        onConfirm = {
            val ids = removing.map { it.id }.toSet()
            val said = if (removing.size == 1) Words.Deal.Said.deleted(removing.first().name) else Words.Deal.Said.deletedMany(removing.size)
            store.change(Action.Delete(ids), said)
            // A deleted deal's page closes; Undo brings the deal back on the list it was found on.
            store.router.close { it is Destination.Deal && it.dealId in ids }
            close()
        },
    )
}

private data class Faults(val name: String? = null, val account: String? = null, val value: String? = null, val close: String? = null) {
    val any: Boolean get() = listOfNotNull(name, account, value, close).isNotEmpty()
}

/** The deal form, in a drawer so the screen behind stays where it was. It checks on save and names every fault at the top. */
@Composable
private fun DealForm(store: PlumblineStore, state: AppState, open: Overlay.Form, onClose: () -> Unit) {
    val words = Words.Form
    val deal = state.deal(open.dealId)
    val today = store.today()
    val me = state.person(state.accountId)
    val reps = state.reps
    var name by rememberSaveable { mutableStateOf(deal?.name ?: open.accountId?.let { state.account(it)?.name?.let { n -> "$n: " } } ?: "") }
    var accountId by rememberSaveable { mutableStateOf(deal?.accountId ?: open.accountId) }
    var ownerId by rememberSaveable {
        mutableStateOf(deal?.ownerId ?: open.accountId?.let { state.account(it)?.ownerId } ?: if (me?.role == Role.Rep) me.id else reps.first().id)
    }
    var value by rememberSaveable { mutableStateOf(deal?.value) }
    var stage by rememberSaveable { mutableStateOf(if (deal != null && deal.isOpen) deal.stage else open.stage ?: Stage.Lead) }
    var forecast by rememberSaveable { mutableStateOf(deal?.forecast ?: Forecast.Pipeline) }
    var closeDay by rememberSaveable { mutableStateOf(deal?.close ?: (today + 45)) }
    var source by rememberSaveable { mutableStateOf(deal?.source ?: Source.Inbound) }
    var nextStep by rememberSaveable { mutableStateOf(deal?.nextStep ?: "") }
    var nextStepDay by rememberSaveable { mutableStateOf(deal?.nextStepDay) }
    // The faults as the last attempt to save found them. They change on the next attempt and not
    // while a field is corrected, so the save button does not move under the press that follows.
    var shown by remember { mutableStateOf(Faults()) }
    val closedDeal = deal != null && !deal.isOpen

    val save = {
        val faults = Faults(
            name = if (name.isBlank()) words.ERROR_NAME else null,
            account = if (accountId == null) words.ERROR_ACCOUNT else null,
            value = if ((value ?: 0.0) <= 0) words.ERROR_VALUE else null,
        )
        shown = faults
        val account = accountId
        val amount = value
        if (!faults.any && account != null && amount != null) {
            val draft = DealDraft(name.trim(), account, ownerId, amount, stage, forecast, closeDay, source, nextStep.trim(), nextStepDay)
            if (deal == null) {
                val id = state.nextDealId
                store.change(Action.CreateDeal(draft, today), Words.Deal.Said.created(draft.name))
                store.router.open(Destination.Deal(id))
            } else {
                store.change(Action.EditDeal(deal.id, draft, today), Words.Deal.Said.saved(draft.name))
            }
            onClose()
        }
    }

    PMDrawer(
        open = true,
        onOpenChange = { if (!it) onClose() },
        size = PMControlSize.Lg,
        title = if (deal == null) words.CREATE_TITLE else words.EDIT_TITLE,
        description = words.DESCRIPTION,
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Common.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(label = if (deal == null) words.CREATE else words.SAVE, appearance = PMButtonAppearance.SolidAccent, onClick = save)
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            if (shown.any) {
                PMErrorSummary(
                    title = words.ERRORS_TITLE,
                    errors = listOfNotNull(
                        shown.account?.let { PMErrorSummaryError(it, "deal-account") },
                        shown.name?.let { PMErrorSummaryError(it, "deal-name") },
                        shown.value?.let { PMErrorSummaryError(it, "deal-value") },
                    ),
                )
            }
            PMFormField(id = "deal-account", label = words.ACCOUNT, error = shown.account, required = true) {
                PMCombobox(
                    options = state.accounts.map { PMComboboxOption(value = it.id, label = it.name, description = it.city) },
                    value = accountId,
                    onChange = { next ->
                        accountId = next
                        val account = state.account(next)
                        // A new deal takes its account's name and owner until the person writes their own.
                        if (account != null && deal == null) {
                            if (name.isBlank()) name = "${account.name}: "
                            ownerId = account.ownerId
                        }
                    },
                    placeholder = words.ACCOUNT_PLACEHOLDER,
                    emptyMessage = words.ACCOUNT_EMPTY,
                )
            }
            PMFormField(id = "deal-name", label = words.NAME, error = shown.name, required = true) {
                PMInput(value = name, onChange = { name = it }, placeholder = words.NAME_PLACEHOLDER)
            }
            PMFormField(id = "deal-value", label = words.VALUE, error = shown.value, required = true) {
                PMNumberInput(value = value, onChange = { value = it }, min = 0.0, step = 500.0, prefix = "$")
            }
            PMFormField(id = "deal-close", label = words.CLOSE, required = true) {
                PMDatePicker(
                    value = calendarDate(closeDay),
                    onChange = { next -> if (next != null) closeDay = next.day() },
                    locale = Format.LOCALE,
                )
            }
            if (!closedDeal) {
                PMFormField(label = words.STAGE) {
                    PMSelect(
                        options = options(Stage.OPEN.map { it.key to Words.stage(it) }),
                        value = stage.key,
                        onChange = { next -> keyOf<Stage>(next)?.let { stage = it } },
                    )
                }
                PMFormField(label = words.FORECAST) {
                    PMSelect(
                        options = options(Forecast.entries.map { it.key to Words.forecast(it) }),
                        value = forecast.key,
                        onChange = { next -> keyOf<Forecast>(next)?.let { forecast = it } },
                    )
                }
            }
            PMFormField(label = words.OWNER) {
                PMSelect(options = options(reps.map { it.id to it.name }), value = ownerId, onChange = { next -> if (next != null) ownerId = next })
            }
            PMFormField(label = words.SOURCE) {
                PMSelect(
                    options = options(Source.entries.map { it.key to Words.source(it) }),
                    value = source.key,
                    onChange = { next -> keyOf<Source>(next)?.let { source = it } },
                )
            }
            if (!closedDeal) {
                PMFormField(label = words.NEXT_STEP) {
                    PMInput(value = nextStep, onChange = { nextStep = it })
                }
                PMFormField(label = words.NEXT_STEP_DAY) {
                    PMDatePicker(
                        value = nextStepDay?.let(::calendarDate),
                        onChange = { next -> nextStepDay = next?.day() },
                        locale = Format.LOCALE,
                        clearable = true,
                    )
                }
            }
        }
    }
}

@Composable
private fun WinDialog(store: PlumblineStore, deal: Deal, onClose: () -> Unit) {
    val words = Words.Win
    val today = store.today()
    var value by rememberSaveable { mutableStateOf<Double?>(deal.value) }
    var day by rememberSaveable { mutableStateOf<Int?>(today) }
    var shownValue by rememberSaveable { mutableStateOf<String?>(null) }
    var shownDay by rememberSaveable { mutableStateOf<String?>(null) }
    PMDialog(
        open = true,
        onOpenChange = { if (!it) onClose() },
        title = words.title(deal.name),
        description = words.DESCRIPTION,
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Common.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(
                    label = words.CONFIRM,
                    icon = PMIconRole.Confirm,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        val amount = value
                        val closed = day
                        shownValue = if (amount == null || amount <= 0) words.VALUE_ERROR else null
                        shownDay = if (closed == null) words.DAY_ERROR else null
                        if (amount != null && amount > 0 && closed != null) {
                            store.change(Action.Win(deal.id, amount, closed), Words.Deal.Said.won(deal.name, Format.money(amount)))
                            onClose()
                        }
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = words.VALUE, error = shownValue, required = true) {
                PMNumberInput(value = value, onChange = { value = it }, min = 0.0, step = 500.0, prefix = "$")
            }
            PMFormField(label = words.DAY, error = shownDay, required = true) {
                PMDatePicker(
                    value = day?.let(::calendarDate),
                    onChange = { next -> day = next?.day() },
                    maxValue = calendarDate(today),
                    locale = Format.LOCALE,
                )
            }
        }
    }
}

@Composable
private fun LoseDialog(store: PlumblineStore, state: AppState, deal: Deal, onClose: () -> Unit) {
    val words = Words.Lose
    var reason by rememberSaveable { mutableStateOf<LostReason?>(null) }
    var note by rememberSaveable { mutableStateOf("") }
    var tried by rememberSaveable { mutableStateOf(false) }
    PMDialog(
        open = true,
        onOpenChange = { if (!it) onClose() },
        title = words.title(deal.name),
        description = words.DESCRIPTION,
        closeLabel = Words.Common.CLOSE,
        footer = {
            PMInline(gap = PMSpaceStep.S2, justify = PMInlineJustify.End) {
                PMButton(label = Words.Common.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = onClose)
                PMButton(
                    label = words.CONFIRM,
                    appearance = PMButtonAppearance.SolidDanger,
                    onClick = {
                        tried = true
                        val chosen = reason
                        if (chosen != null) {
                            store.change(Action.Lose(deal.id, chosen, note, store.today(), state.accountId ?: ""), Words.Deal.Said.lost(deal.name))
                            onClose()
                        }
                    },
                )
            }
        },
    ) {
        PMStack(gap = PMSpaceStep.S4) {
            PMFormField(label = words.REASON, error = if (tried && reason == null) words.REASON_ERROR else null, required = true) {
                PMSelect(
                    options = options(LostReason.entries.map { it.key to Words.reason(it) }),
                    placeholder = words.REASON_PLACEHOLDER,
                    value = reason?.key,
                    onChange = { reason = keyOf<LostReason>(it) },
                )
            }
            PMFormField(label = words.NOTE) {
                PMTextarea(value = note, onChange = { note = it }, placeholder = words.NOTE_PLACEHOLDER, rows = 3.0)
            }
        }
    }
}
