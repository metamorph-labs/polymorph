// One client: a form with their details, and for a client who exists, what has
// been invoiced and is owed, their invoices, a new invoice for them, and delete,
// which a client named by invoices cannot take.

package dev.polymorph.examples.fennel

import androidx.activity.compose.BackHandler
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMButtonType
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMInputType
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone

@Composable
fun ClientRoute(app: Fennel, clientId: String?) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val client = clientId?.let(account::client)
    if (clientId != null && client == null) {
        Missing(Words.ClientEditor.MISSING_TITLE, Words.ClientEditor.MISSING_BODY, Words.ClientEditor.MISSING_ACTION) { app.router.back() }
        return
    }
    var name by rememberSaveable { mutableStateOf(client?.name.orEmpty()) }
    var contact by rememberSaveable { mutableStateOf(client?.contact.orEmpty()) }
    var email by rememberSaveable { mutableStateOf(client?.email.orEmpty()) }
    var city by rememberSaveable { mutableStateOf(client?.city.orEmpty()) }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var deleting by rememberSaveable { mutableStateOf(false) }
    var discarding by rememberSaveable { mutableStateOf(false) }
    val nameFault = if (submitted) app.store.clientNameFault(name, client?.id) else null
    val emailFault = if (submitted && email.isNotBlank() && !Checks.isEmail(email)) Words.ClientEditor.EMAIL_INVALID else null
    val changed = name != client?.name.orEmpty() || contact != client?.contact.orEmpty() || email != client?.email.orEmpty() || city != client?.city.orEmpty()
    val leave: () -> Unit = { if (changed) discarding = true else app.router.back() }
    BackHandler(enabled = changed) { discarding = true }
    val totals = client?.let { each -> Invoices.clientTotals(account).firstOrNull { it.client.id == each.id } }

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = client?.let { Words.ClientEditor.edit(it.name) } ?: Words.ClientEditor.NEW,
        description = Words.ClientEditor.DESCRIPTION,
        backLabel = Words.Shell.BACK,
        onBack = leave,
        onSubmit = submit@{
            submitted = true
            if (app.store.clientNameFault(name, client?.id) != null || (email.isNotBlank() && !Checks.isEmail(email))) return@submit
            app.store.saveClient(Client(client?.id ?: app.store.id("cl"), name, contact.trim(), Checks.normalEmail(email), city.trim()))
            app.router.back()
            app.notify(Words.ClientList.SAVED)
        },
        actions = {
            PMButton(label = Words.ClientEditor.SAVE, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
            PMButton(label = Words.ClientEditor.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = leave)
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMFormField(label = Words.ClientEditor.NAME, required = true, error = nameFault) {
                PMInput(value = name, onChange = { name = it }, autoComplete = "organization", invalid = nameFault != null)
            }
            PMFormField(label = Words.ClientEditor.CONTACT) {
                PMInput(value = contact, onChange = { contact = it }, autoComplete = "name")
            }
            PMFormField(label = Words.ClientEditor.EMAIL, description = Words.ClientEditor.EMAIL_HELP, error = emailFault) {
                PMInput(value = email, onChange = { email = it }, type = PMInputType.Email, autoComplete = "email", invalid = emailFault != null)
            }
            PMFormField(label = Words.ClientEditor.CITY) {
                PMInput(value = city, onChange = { city = it }, autoComplete = "address-level2")
            }
            if (client != null && totals != null) {
                PMCard(title = Words.ClientEditor.TOTALS) {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMDescriptionList(
                            items = listOf(
                                PMDescriptionListItem(Words.ClientEditor.INVOICED) { Text(account.money(totals.invoiced)) },
                                PMDescriptionListItem(Words.ClientEditor.OUTSTANDING) { Text(account.money(totals.outstanding)) },
                            ),
                        )
                        if (totals.count > 0) {
                            PMButton(
                                label = Words.ClientEditor.invoices(totals.count),
                                appearance = PMButtonAppearance.OutlineNeutral,
                                trailingIcon = PMIconRole.Forward,
                                onClick = {
                                    app.invoiceFilter.value = InvoiceFilter(client = client.id)
                                    app.router.select(Tab.Invoices)
                                },
                            )
                        }
                        PMButton(label = Words.ClientEditor.NEW_INVOICE, icon = PMIconRole.Add, appearance = PMButtonAppearance.OutlineAccent, onClick = { newInvoice(app, client.id) })
                    }
                }
                PMStack(gap = PMSpaceStep.S2) {
                    PMButton(
                        label = Words.ClientEditor.DELETE,
                        icon = PMIconRole.Delete,
                        appearance = PMButtonAppearance.OutlineDanger,
                        disabled = totals.count > 0,
                        onClick = { deleting = true },
                    )
                    if (totals.count > 0) PMText(Words.ClientEditor.LOCKED, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                }
            }
        }
    }
    if (client != null) {
        PMConfirmDialog(
            title = Words.ClientEditor.deleteTitle(client.name),
            description = Words.ClientEditor.DELETE_BODY,
            confirmLabel = Words.ClientEditor.DELETE,
            cancelLabel = Words.ClientEditor.CANCEL,
            tone = PMConfirmDialogTone.Danger,
            open = deleting,
            onOpenChange = { deleting = it },
            onConfirm = {
                deleting = false
                app.store.deleteClient(client.id)?.let { removed ->
                    app.router.back()
                    app.notify(Words.ClientList.deleted(client.name), Words.Shell.UNDO) { app.store.restoreClient(removed) }
                }
            },
        )
    }
    PMConfirmDialog(
        title = Words.Editor.DISCARD_TITLE,
        description = Words.Editor.DISCARD_BODY,
        confirmLabel = Words.Editor.DISCARD,
        cancelLabel = Words.Editor.KEEP,
        tone = PMConfirmDialogTone.Danger,
        open = discarding,
        onOpenChange = { discarding = it },
        onConfirm = {
            discarding = false
            app.router.back()
        },
    )
}
