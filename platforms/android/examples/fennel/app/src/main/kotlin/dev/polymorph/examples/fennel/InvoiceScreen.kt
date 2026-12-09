// One invoice, and the form that writes one. The invoice shows its status, its
// total, what to do next (send a draft, mark a sent one as paid), the rest in a
// menu, its details, its lines and what happened to it. The editor is a FormPage:
// the client by name or a new one, the two days, the lines, and a note.

package dev.polymorph.examples.fennel

import androidx.activity.compose.BackHandler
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
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCombobox
import dev.polymorph.ui.PMComboboxOption
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDatePicker
import dev.polymorph.ui.PMDatePickerMessages
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDetailPage
import dev.polymorph.ui.PMErrorSummary
import dev.polymorph.ui.PMErrorSummaryError
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMFormPage
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHeadingSize
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMInlineAlign
import dev.polymorph.ui.PMInlineJustify
import dev.polymorph.ui.PMInput
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMNumberFormat
import dev.polymorph.ui.PMNumberFormatStyle
import dev.polymorph.ui.PMNumberInput
import dev.polymorph.ui.PMSeparator
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMTable
import dev.polymorph.ui.PMTableBody
import dev.polymorph.ui.PMTableCell
import dev.polymorph.ui.PMTableHead
import dev.polymorph.ui.PMTableHeader
import dev.polymorph.ui.PMTableRow
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTextarea
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone
import java.time.LocalDate

/* One invoice ---------------------------------------------------------------- */

@Composable
fun InvoiceRoute(app: Fennel, id: String) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val invoice = account.invoice(id)
    var deleting by rememberSaveable { mutableStateOf(false) }
    if (invoice == null) {
        Missing(Words.Invoice.MISSING_TITLE, Words.Invoice.MISSING_BODY, Words.Invoice.MISSING_ACTION) { app.router.back() }
        return
    }
    val today = app.store.today
    val invoiceState = Invoices.stateOf(invoice, today)
    val client = account.client(invoice.clientId)
    val clientName = client?.name.orEmpty()
    val status = loadStatus(app, "invoice")
    val menu = buildList {
        if (invoiceState == InvoiceState.Draft) add(item(Words.Invoice.EDIT, PMIconRole.Edit) { app.router.open(Destination.InvoiceEdit(invoiceId = invoice.id)) })
        if (invoiceState == InvoiceState.Sent || invoiceState == InvoiceState.Overdue) {
            add(
                item(Words.Invoice.REMIND, PMIconRole.Notification) {
                    app.store.remind(invoice.id)
                    app.notify(Words.Invoice.reminded(clientName))
                },
            )
            add(
                item(Words.Invoice.UNSEND, PMIconRole.Undo) {
                    app.store.unsend(invoice.id)
                    app.notify(Words.Invoice.UNSENT)
                },
            )
        }
        if (invoiceState == InvoiceState.Paid) {
            add(
                item(Words.Invoice.REOPEN, PMIconRole.Undo) {
                    app.store.reopen(invoice.id)
                    app.notify(Words.Invoice.REOPENED)
                },
            )
        }
        add(
            item(Words.Invoice.DUPLICATE, PMIconRole.Duplicate) {
                if (app.store.invoiceRefusal() != null) {
                    app.notify(Words.Invoice.LIMIT, Words.Home.UPGRADE) { app.router.show(Tab.Account, Destination.Plans) }
                } else {
                    app.store.duplicate(invoice.id)?.let { copy ->
                        app.router.replace(Destination.InvoiceView(copy.id))
                        app.notify(Words.Invoice.duplicated(copy.number))
                    }
                }
            },
        )
        if (invoiceState == InvoiceState.Draft) {
            add(PMMenuEntry.Separator)
            add(PMMenuEntry.Item(PMMenuItemEntry(label = Words.Invoice.DELETE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger, onSelect = { deleting = true })))
        }
    }
    PMDetailPage(
        loadStatus = status,
        onRetry = { app.loads.retry("invoice") },
        title = Words.Invoice.title(invoice.number),
        backLabel = Words.Invoice.BACK,
        onBack = { app.router.back() },
        meta = {
            PMInline(gap = PMSpaceStep.S3, align = PMInlineAlign.Center, wrap = true) {
                StatusBadge(invoiceState)
                PMText("$clientName · ${account.money(Invoices.totalOf(invoice))}", tone = PMTextTone.Secondary)
            }
        },
        actions = {
            when (invoiceState) {
                InvoiceState.Draft -> PMButton(
                    label = Words.Invoice.SEND,
                    icon = PMIconRole.Send,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        app.store.send(invoice.id)
                        app.notify(Words.Invoice.sent(clientName))
                    },
                )
                InvoiceState.Sent, InvoiceState.Overdue -> PMButton(
                    label = Words.Invoice.PAID,
                    icon = PMIconRole.Confirm,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        app.store.markPaid(invoice.id)
                        app.notify(Words.Invoice.PAID_DONE, Words.Shell.UNDO) { app.store.reopen(invoice.id) }
                    },
                )
                InvoiceState.Paid -> {}
            }
            PMMenu(
                trigger = { PMButton(label = Words.Invoice.MORE, icon = PMIconRole.Overflow, iconOnly = true, appearance = PMButtonAppearance.OutlineNeutral) },
                items = menu,
            )
        },
    ) {
        PMStack(gap = PMSpaceStep.S6) {
            if (invoiceState == InvoiceState.Overdue) {
                PMAlert(text = Words.Invoice.overdue(Invoices.daysLate(invoice, today)), title = Words.Invoice.OVERDUE_TITLE, tone = PMAlertTone.Warning)
            }
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(Words.Invoice.DETAILS, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md)
                PMDescriptionList(
                    items = listOf(
                        PMDescriptionListItem(Words.Invoice.CLIENT) { Text(clientName) },
                        PMDescriptionListItem(Words.Invoice.CONTACT) { Text(listOfNotNull(client?.contact?.ifBlank { null }, client?.email?.ifBlank { null }).joinToString(" · ").ifEmpty { Words.Account.NOT_SET }) },
                        PMDescriptionListItem(Words.Invoice.ISSUED) { Text(Dates.day(invoice.issued)) },
                        PMDescriptionListItem(Words.Invoice.DUE) { Text(Dates.day(invoice.due)) },
                        PMDescriptionListItem(Words.Invoice.SENT_ON) { Text(invoice.sentAt?.let(Dates::day) ?: Words.Invoice.NOT_YET) },
                        PMDescriptionListItem(Words.Invoice.PAID_ON) { Text(invoice.paidAt?.let(Dates::day) ?: Words.Invoice.NOT_YET) },
                    ),
                )
            }
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(Words.Invoice.LINES, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md)
                PMTable(caption = Words.Invoice.LINES_CAPTION, label = Words.Invoice.LINES_CAPTION) {
                    PMTableHead {
                        PMTableRow {
                            PMTableHeader { Text(Words.Invoice.DESCRIPTION) }
                            PMTableHeader(numeric = true) { Text(Words.Invoice.QUANTITY) }
                            PMTableHeader(numeric = true) { Text(Words.Invoice.AMOUNT) }
                        }
                    }
                    PMTableBody {
                        invoice.lines.forEach { line ->
                            PMTableRow {
                                PMTableCell { Text(line.description) }
                                PMTableCell(numeric = true) { Text(Words.quantity(line.quantity)) }
                                PMTableCell(numeric = true) { Text(account.money(line.quantity * line.rate)) }
                            }
                        }
                        PMTableRow {
                            PMTableHeader { Text(Words.Invoice.TOTAL) }
                            PMTableCell(numeric = true) { Text("") }
                            PMTableCell(numeric = true) { Text(account.money(Invoices.totalOf(invoice))) }
                        }
                    }
                }
            }
            if (invoice.note.isNotBlank()) {
                PMCard(title = Words.Invoice.NOTE) { PMText(invoice.note) }
            }
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading(Words.Invoice.HISTORY, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md)
                PMTimeline(
                    label = Words.Invoice.HISTORY_LABEL,
                    events = invoice.events.sortedByDescending { it.at }.map { event ->
                        PMTimelineEvent(
                            title = Words.Invoice.EVENTS.getValue(event.kind),
                            time = Dates.moment(event.at),
                            icon = when (event.kind) {
                                EventKind.Created -> PMIconRole.Add
                                EventKind.Edited -> PMIconRole.Edit
                                EventKind.Sent -> PMIconRole.Send
                                EventKind.Reminded -> PMIconRole.Notification
                                EventKind.Paid -> PMIconRole.Confirm
                                EventKind.Reopened -> PMIconRole.Undo
                            },
                            tone = when (event.kind) {
                                EventKind.Paid -> PMTimelineTone.Success
                                EventKind.Sent -> PMTimelineTone.Accent
                                EventKind.Reminded -> PMTimelineTone.Warning
                                else -> PMTimelineTone.Neutral
                            },
                        )
                    },
                )
            }
        }
    }
    PMConfirmDialog(
        title = Words.Invoice.deleteTitle(invoice.number),
        description = Words.Invoice.DELETE_BODY,
        confirmLabel = Words.Invoice.DELETE,
        cancelLabel = Words.Invoice.CANCEL,
        tone = PMConfirmDialogTone.Danger,
        open = deleting,
        onOpenChange = { deleting = it },
        onConfirm = {
            deleting = false
            app.store.deleteDraft(invoice.id)?.let { removed ->
                app.router.back()
                app.notify(Words.Invoice.deleted(invoice.number), Words.Shell.UNDO) { app.store.restore(removed) }
            }
        },
    )
}

private fun item(label: String, icon: PMIconRole, onSelect: () -> Unit) = PMMenuEntry.Item(PMMenuItemEntry(label = label, icon = icon, onSelect = onSelect))

/* The editor ------------------------------------------------------------------ */

/** A line as the form holds it: text the person typed, turned into numbers on save. */
private data class Draft(val description: String, val quantity: Double?, val rate: Double?)

@Composable
fun EditorRoute(app: Fennel, dest: Destination.InvoiceEdit) {
    val state by app.store.state.collectAsState()
    val account = state.me ?: return
    val existing = dest.invoiceId?.let(account::invoice)
    if (dest.invoiceId != null && existing == null) {
        Missing(Words.Invoice.MISSING_TITLE, Words.Invoice.MISSING_BODY, Words.Invoice.MISSING_ACTION) { app.router.back() }
        return
    }
    val today = app.store.today
    val startClient = account.client(existing?.clientId ?: dest.clientId)
    var clientId by rememberSaveable { mutableStateOf(startClient?.id) }
    var clientText by rememberSaveable { mutableStateOf(startClient?.name.orEmpty()) }
    var issued by rememberSaveable { mutableStateOf((existing?.issued ?: today).toString()) }
    var due by rememberSaveable { mutableStateOf((existing?.due ?: today.plusDays(account.business.terms.toLong())).toString()) }
    var lines by remember { mutableStateOf(existing?.lines?.map { Draft(it.description, it.quantity, it.rate) } ?: listOf(Draft("", 1.0, null))) }
    var note by rememberSaveable { mutableStateOf(existing?.note.orEmpty()) }
    var submitted by rememberSaveable { mutableStateOf(false) }
    var discarding by rememberSaveable { mutableStateOf(false) }
    val issuedDay = LocalDate.parse(issued)
    val dueDay = LocalDate.parse(due)
    val startLines = existing?.lines?.map { Draft(it.description, it.quantity, it.rate) } ?: listOf(Draft("", 1.0, null))
    val changed = clientText != startClient?.name.orEmpty() || lines != startLines || note != existing?.note.orEmpty() ||
        issuedDay != (existing?.issued ?: today) || dueDay != (existing?.due ?: today.plusDays(account.business.terms.toLong()))

    val faults = buildList {
        if (clientText.isBlank()) add(PMErrorSummaryError(Words.Editor.CLIENT_MISSING, "editor-client"))
        if (dueDay.isBefore(issuedDay)) add(PMErrorSummaryError(Words.Editor.DUE_EARLY, "editor-due"))
        lines.forEachIndexed { index, line ->
            if (line.description.isBlank()) add(PMErrorSummaryError(Words.Editor.lineMissing(index + 1), "editor-line-$index"))
            else if ((line.quantity ?: 0.0) <= 0.0 || (line.rate ?: 0.0) <= 0.0) add(PMErrorSummaryError(Words.Editor.lineZero(index + 1), "editor-line-$index"))
        }
    }
    val shown = if (submitted) faults else emptyList()
    fun faultOf(id: String) = shown.firstOrNull { it.fieldId == id }?.label
    val total = Invoices.totalOf(lines.map { Line(it.description, it.quantity ?: 0.0, it.rate ?: 0.0) })
    val leave: () -> Unit = { if (changed) discarding = true else app.router.back() }
    BackHandler(enabled = changed) { discarding = true }
    val format = PMNumberFormat(style = PMNumberFormatStyle.Currency, currency = account.business.currency.code)

    PMFormPage(
        loadStatus = PMLoadStatus.Ready,
        title = existing?.let { Words.Editor.edit(it.number) } ?: Words.Editor.NEW,
        description = Words.Editor.DESCRIPTION,
        backLabel = Words.Shell.BACK,
        onBack = leave,
        onSubmit = submit@{
            submitted = true
            if (faults.isNotEmpty()) return@submit
            val client = clientId?.let(account::client)?.takeIf { it.name == clientText } ?: app.store.clientNamed(clientText)
            val saved = app.store.saveInvoice(
                Invoice(
                    id = existing?.id ?: app.store.id("inv"),
                    number = existing?.number ?: Invoices.nextNumber(account.invoices, today),
                    clientId = client.id,
                    issued = issuedDay,
                    due = dueDay,
                    lines = lines.map { Line(it.description.trim(), it.quantity ?: 0.0, it.rate ?: 0.0) },
                    note = note.trim(),
                    status = existing?.status ?: InvoiceStatus.Draft,
                    sentAt = existing?.sentAt,
                    paidAt = existing?.paidAt,
                    events = existing?.events.orEmpty(),
                ),
            )
            if (existing == null) {
                app.router.replace(Destination.InvoiceView(saved.id))
                app.notify(Words.Invoice.created(saved.number))
            } else {
                app.router.back()
                app.notify(Words.Invoice.SAVED)
            }
        },
        actions = {
            PMButton(label = if (existing == null) Words.Editor.SAVE else Words.Editor.SAVE_CHANGES, appearance = PMButtonAppearance.SolidAccent, type = PMButtonType.Submit)
            PMButton(label = Words.Editor.CANCEL, appearance = PMButtonAppearance.GhostNeutral, onClick = leave)
        },
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            if (shown.size > 1) PMErrorSummary(title = Words.Editor.summary(shown.size), errors = shown)
            PMFormField(label = Words.Editor.CLIENT, description = Words.Editor.CLIENT_HELP, required = true, error = faultOf("editor-client"), id = "editor-client") {
                PMCombobox(
                    options = account.clients.sortedBy { it.name }.map { PMComboboxOption(it.id, it.name) },
                    value = clientId,
                    onChange = { value ->
                        clientId = value
                        clientText = account.client(value)?.name.orEmpty()
                    },
                    inputValue = clientText,
                    onInputChange = {
                        clientText = it
                        if (account.client(clientId)?.name != it) clientId = null
                    },
                    allowsCustomValue = true,
                    placeholder = Words.Editor.CLIENT_PLACEHOLDER,
                    emptyMessage = Words.Editor.CLIENT_EMPTY,
                    invalid = faultOf("editor-client") != null,
                )
            }
            PMFormField(label = Words.Editor.ISSUED, required = true) {
                PMDatePicker(value = issuedDay.calendar(), onChange = { it?.let { day -> issued = day.local().toString() } }, messages = dateWords())
            }
            PMFormField(label = Words.Editor.DUE, required = true, error = faultOf("editor-due"), id = "editor-due") {
                PMDatePicker(
                    value = dueDay.calendar(),
                    onChange = { it?.let { day -> due = day.local().toString() } },
                    minValue = issuedDay.calendar(),
                    invalid = faultOf("editor-due") != null,
                    messages = dateWords(),
                )
            }
            PMSeparator()
            PMHeading(Words.Editor.LINES, level = PMHeadingLevel.Level2, size = PMHeadingSize.Md)
            lines.forEachIndexed { index, line ->
                val fault = faultOf("editor-line-$index")
                val set = { next: Draft -> lines = lines.toMutableList().also { it[index] = next } }
                PMCard(title = Words.Editor.line(index + 1), size = dev.polymorph.ui.PMCardSize.Sm) {
                    PMStack(gap = PMSpaceStep.S4) {
                        PMFormField(label = Words.Editor.LINE_DESCRIPTION, required = true, error = fault, id = "editor-line-$index") {
                            PMInput(value = line.description, onChange = { set(line.copy(description = it)) }, invalid = fault != null)
                        }
                        PMFormField(label = Words.Editor.QUANTITY) {
                            PMNumberInput(value = line.quantity, onChange = { set(line.copy(quantity = it)) }, min = 0.0, step = 1.0)
                        }
                        PMFormField(label = Words.Editor.RATE) {
                            PMNumberInput(value = line.rate, onChange = { set(line.copy(rate = it)) }, min = 0.0, step = 50.0, format = format)
                        }
                        if (lines.size > 1) {
                            PMInline(justify = PMInlineJustify.End) {
                                PMButton(
                                    label = Words.Editor.remove(index + 1),
                                    icon = PMIconRole.Delete,
                                    appearance = PMButtonAppearance.GhostDanger,
                                    size = PMControlSize.Sm,
                                    onClick = { lines = lines.filterIndexed { at, _ -> at != index } },
                                )
                            }
                        }
                    }
                }
            }
            PMInline {
                PMButton(label = Words.Editor.ADD, icon = PMIconRole.Add, appearance = PMButtonAppearance.OutlineNeutral, onClick = { lines = lines + Draft("", 1.0, null) })
            }
            PMInline(justify = PMInlineJustify.Between, align = PMInlineAlign.Center) {
                PMText(Words.Editor.TOTAL, tone = PMTextTone.Secondary)
                PMHeading(account.money(total), level = PMHeadingLevel.Level3, size = PMHeadingSize.Md)
            }
            PMFormField(label = Words.Editor.NOTE, description = Words.Editor.NOTE_HELP) {
                PMTextarea(value = note, onChange = { note = it }, rows = 3.0)
            }
        }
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

/** The date picker's words. */
fun dateWords() = PMDatePickerMessages(
    previousMonth = Words.Dates.PREVIOUS_MONTH,
    nextMonth = Words.Dates.NEXT_MONTH,
    showCalendar = Words.Editor.DATE_MESSAGES_OPEN,
    clear = Words.Dates.CLEAR,
    chooseDate = Words.Editor.DATE_MESSAGES_OPEN,
)
