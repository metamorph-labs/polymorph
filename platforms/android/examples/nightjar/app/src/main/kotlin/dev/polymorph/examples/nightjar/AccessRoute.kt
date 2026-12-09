// Access: the API tokens, who made each and what it may do, and the ways to see,
// replace or end one. Written by hand: each row's menu, the typed confirm that
// revokes and the dialog that shows a secret once take state the spec format
// has no form for.

package dev.polymorph.examples.nightjar

import androidx.activity.compose.BackHandler
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCodeBlock
import dev.polymorph.ui.PMConfirmDialog
import dev.polymorph.ui.PMConfirmDialogTone
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCopyButton
import dev.polymorph.ui.PMDialog
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMFormField
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMMenu
import dev.polymorph.ui.PMMenuAlign
import dev.polymorph.ui.PMMenuEntry
import dev.polymorph.ui.PMMenuItemEntry
import dev.polymorph.ui.PMMenuItemEntryTone
import dev.polymorph.ui.PMPasswordInput
import dev.polymorph.ui.PMPopover
import dev.polymorph.ui.PMPopoverAlign
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMToastTone

/** When a token stops working, in words. */
private fun expiry(token: Token, now: Long): String {
    val at = token.expiresAt ?: return Words.Access.NEVER_EXPIRES
    return if (at <= now) Words.Access.EXPIRED else Words.Access.expiresIn(Format.span(at - now))
}

@Composable
fun AccessRoute(app: Nightjar) {
    val state by app.console.state.collectAsState()
    val live by app.live.collectAsState()
    var rotatingId by rememberSaveable { mutableStateOf<String?>(null) }
    var revokingId by rememberSaveable { mutableStateOf<String?>(null) }
    BackHandler { app.router.back() }
    val now = live.now
    val tokens = state.tokens.unlessHeldEmpty(app)
    val rotating = rotatingId?.let(state::token)
    val revoking = revokingId?.let(state::token)
    fun revoke(token: Token) {
        val (removed, index) = app.console.revoke(token.id) ?: return
        app.tick()
        app.notify(Words.Access.revoked(removed.name), PMToastTone.Success, Words.Common.UNDO) {
            app.now { restoreToken(removed, index) }
            app.notify(Words.Access.restored(removed.name))
        }
    }
    PMListPage(
        loadStatus = loadStatus(app, "access", empty = tokens.isEmpty()),
        onRetry = { app.loads.retry("access") },
        title = Words.Access.TITLE,
        description = Words.Access.DESCRIPTION,
        backLabel = Words.Nav.MORE,
        onBack = { app.router.back() },
        actions = {
            PMPopover(
                label = Words.Access.SCOPES,
                align = PMPopoverAlign.End,
                trigger = { PMButton(label = Words.Access.SCOPES, appearance = PMButtonAppearance.GhostNeutral, icon = PMIconRole.Info) },
            ) {
                PMList(label = Words.Access.SCOPES) {
                    app.catalog.scopes.forEach { PMListItem(title = it.value, description = it.label) }
                }
            }
            PMButton(label = Words.Access.CREATE, appearance = PMButtonAppearance.SolidAccent, icon = PMIconRole.Add, onClick = { app.startToken() })
        },
        emptyState = PMEmptyStateProps(
            icon = PMIconRole.Key,
            title = Words.Access.EMPTY_TITLE,
            description = Words.Access.EMPTY_BODY,
            action = { PMButton(label = Words.Access.CREATE, appearance = PMButtonAppearance.SoftAccent, onClick = { app.startToken() }) },
        ),
    ) {
        PMStack(gap = PMSpaceStep.S5) {
            PMList(label = Words.Access.LABEL) {
                tokens.forEach { token ->
                    PMListItem(
                        title = token.name,
                        description = Words.Access.row(
                            token.prefix,
                            app.console.nameOf(token.createdById),
                            token.lastUsedAt?.let { Words.Access.used(Format.ago(it, now)) } ?: Words.Access.NEVER_USED,
                            expiry(token, now),
                        ) + " · " + token.scopes.joinToString(", "),
                        trailing = {
                            PMMenu(
                                align = PMMenuAlign.End,
                                trigger = {
                                    PMButton(label = Words.Access.menu(token.name), appearance = PMButtonAppearance.GhostNeutral, size = PMControlSize.Sm, icon = PMIconRole.Overflow, iconOnly = true)
                                },
                                items = listOf(
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Access.REVEAL, icon = PMIconRole.Key) { app.secretShown.value = SecretShown(token.id, SecretShown.Kind.Revealed) }),
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Access.ROTATE, icon = PMIconRole.Refresh) { rotatingId = token.id }),
                                    PMMenuEntry.Separator,
                                    PMMenuEntry.Item(PMMenuItemEntry(label = Words.Access.REVOKE, icon = PMIconRole.Delete, tone = PMMenuItemEntryTone.Danger) { revokingId = token.id }),
                                ),
                            )
                        },
                    )
                }
            }
            PMCard(title = Words.Access.CLI_TITLE) {
                PMStack(gap = PMSpaceStep.S3) {
                    PMText(text = Words.Access.CLI_BODY, tone = PMTextTone.Secondary)
                    PMCodeBlock(children = Words.Access.SETUP, label = Words.Access.CLI_LABEL, copyable = true, copyLabel = Words.Access.CLI_COPY, copiedLabel = Words.Common.COPIED)
                }
            }
        }
    }
    PMConfirmDialog(
        open = rotating != null,
        onOpenChange = { if (!it) rotatingId = null },
        tone = PMConfirmDialogTone.Accent,
        title = Words.Access.rotateTitle(rotating?.name ?: ""),
        description = Words.Access.ROTATE_BODY,
        confirmLabel = Words.Access.ROTATE_CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        onConfirm = {
            rotating?.let {
                app.now { rotate(it.id) }
                app.secretShown.value = SecretShown(it.id, SecretShown.Kind.Rotated)
            }
            rotatingId = null
        },
    )
    PMConfirmDialog(
        open = revoking != null,
        onOpenChange = { if (!it) revokingId = null },
        tone = PMConfirmDialogTone.Danger,
        title = Words.Access.revokeTitle(revoking?.name ?: ""),
        description = Words.Access.REVOKE_BODY,
        confirmLabel = Words.Access.REVOKE_CONFIRM,
        cancelLabel = Words.Common.CANCEL,
        confirmWith = revoking?.name,
        confirmWithLabel = revoking?.let { Words.Access.revokeWith(it.name) },
        confirmWithError = Words.Access.REVOKE_WITH_ERROR,
        onConfirm = {
            revoking?.let(::revoke)
            revokingId = null
        },
    )
}

/** A token's secret, shown after it is created or rotated, or when asked for, over whatever screen is open. */
@Composable
fun SecretDialog(app: Nightjar) {
    val shown by app.secretShown.collectAsState()
    val state by app.console.state.collectAsState()
    val token = shown?.let { state.token(it.tokenId) }
    val close = { app.secretShown.value = null }
    PMDialog(
        open = token != null,
        onOpenChange = { if (!it) close() },
        title = when {
            token == null -> ""
            shown?.kind == SecretShown.Kind.Created -> Words.Access.createdTitle(token.name)
            shown?.kind == SecretShown.Kind.Rotated -> Words.Access.rotatedTitle(token.name)
            else -> Words.Access.secretTitle(token.name)
        },
        description = Words.Access.SECRET_DESCRIPTION,
        closeLabel = Words.Common.CLOSE,
        footer = { PMButton(label = Words.Access.DONE, appearance = PMButtonAppearance.SoftAccent, onClick = close) },
    ) {
        if (token != null) {
            PMStack(gap = PMSpaceStep.S4) {
                PMFormField(label = Words.Access.SECRET) {
                    PMPasswordInput(toggleLabel = Words.Access.SECRET_TOGGLE, value = token.secret, readOnly = true)
                }
                PMCopyButton(value = token.secret, label = Words.Access.SECRET_COPY, copiedLabel = Words.Common.COPIED)
                PMStack(gap = PMSpaceStep.S2) {
                    PMText(text = Words.Access.USAGE, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                    PMCodeBlock(
                        children = Words.Access.usage("${token.prefix}…"),
                        label = Words.Access.USAGE_LABEL,
                        copyable = true,
                        copyLabel = Words.Access.COPY_USAGE,
                        copiedLabel = Words.Common.COPIED,
                    )
                }
            }
        }
    }
}
