// The assistant, written by hand: a thread of turns over the composer. A
// turn's parts are there only when the script gives them, and each is drawn
// from the script's own types.

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMApprovalCard
import dev.polymorph.ui.PMApprovalCardDecision
import dev.polymorph.ui.PMApprovalCardMessages
import dev.polymorph.ui.PMApprovalCardTone
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMChatMessage
import dev.polymorph.ui.PMChatMessageRole
import dev.polymorph.ui.PMChatMessageStatus
import dev.polymorph.ui.PMChatThread
import dev.polymorph.ui.PMCitationSource
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMConversationPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMarkdown
import dev.polymorph.ui.PMPlan
import dev.polymorph.ui.PMPlanStatus
import dev.polymorph.ui.PMPlanStep
import dev.polymorph.ui.PMPromptInput
import dev.polymorph.ui.PMReasoningDisclosure
import dev.polymorph.ui.PMSourceList
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStackAlign
import dev.polymorph.ui.PMToolCall
import dev.polymorph.ui.PMToolCallStatus

@Composable
fun AssistantRoute(app: Outbound) {
    val state by app.assistant.state.collectAsState()
    val session by app.session.state.collectAsState()
    val words = app.data.words.assistant
    var draft by rememberSaveable { mutableStateOf("") }

    PMConversationPage(
        loadStatus = PMLoadStatus.Ready,
        title = words.title,
        thread = {
            PMChatThread(
                label = words.title,
                streaming = state.streaming,
                // The suggested prompts stand in the empty conversation, and move above the
                // composer once it has a turn.
                empty = {
                    PMEmptyState(
                        title = words.emptyTitle,
                        description = words.emptyBody,
                        icon = PMIconRole.Model,
                        action = {
                            PMStack(gap = PMSpaceStep.S2, align = PMStackAlign.Center) { Suggestions(app, state.streaming) }
                        },
                    )
                },
            ) {
                state.messages.forEach { message ->
                    if (message.fromPerson) {
                        PMChatMessage(author = session.name, role = PMChatMessageRole.User) { PMText(message.text) }
                    } else {
                        AssistantTurn(app, message)
                    }
                }
            }
        },
        composer = {
            PMPromptInput(
                onSubmit = { text ->
                    app.assistant.send(text)
                    draft = ""
                },
                label = words.composerLabel,
                value = draft,
                onChange = { draft = it },
                onStop = app.assistant::stop,
                streaming = state.streaming,
                placeholder = words.composerPlaceholder,
                // Once the conversation has a turn, the suggestions are the row above the composer.
                suggestedPrompts = app.data.assistant.suggestions.map { it.prompt }.takeIf { state.messages.isNotEmpty() },
            )
        },
    )
}

@Composable
private fun AssistantTurn(app: Outbound, message: AssistantMessage) {
    val words = app.data.words.assistant
    PMChatMessage(
        author = words.title,
        role = PMChatMessageRole.Assistant,
        status = when {
            message.streaming -> PMChatMessageStatus.Streaming
            message.stopped -> PMChatMessageStatus.Stopped
            else -> PMChatMessageStatus.Complete
        },
        statusMessage = AppWords.STOPPED.takeIf { message.stopped },
    ) {
        PMStack(gap = PMSpaceStep.S3) {
            message.reasoning?.let { reasoning ->
                PMReasoningDisclosure(label = AppWords.REASONING, streaming = message.reasoningStreaming) {
                    PMText(reasoning)
                }
            }
            message.plan?.let { plan ->
                PMPlan(
                    label = plan.title,
                    steps = plan.steps.mapIndexed { index, step ->
                        PMPlanStep(
                            id = "${message.id}-$index",
                            title = step.title,
                            status = when (step.status) {
                                "done" -> PMPlanStatus.Done
                                "active" -> PMPlanStatus.Running
                                else -> PMPlanStatus.Pending
                            },
                        )
                    },
                )
            }
            message.toolCalls.forEach { tool ->
                PMToolCall(
                    name = tool.call.name,
                    status = when {
                        tool.done -> PMToolCallStatus.Done
                        message.stopped -> PMToolCallStatus.Denied
                        else -> PMToolCallStatus.Running
                    },
                    summary = tool.call.input,
                    input = PMJSONValue.Text(tool.call.input),
                    output = if (tool.done) {
                        { PMText(tool.call.result) }
                    } else {
                        null
                    },
                )
            }
            if (message.text.isNotEmpty()) {
                PMMarkdown(children = message.text, streaming = message.streaming)
            }
            message.approval?.let { approval ->
                PMApprovalCard(
                    title = approval.title,
                    onApprove = { app.assistant.approve(message.id) },
                    onDeny = { app.assistant.decline(message.id) },
                    description = approval.summary,
                    tone = PMApprovalCardTone.Neutral,
                    decision = when (message.decision) {
                        ApprovalDecision.Approved -> PMApprovalCardDecision.Approved
                        ApprovalDecision.Declined -> PMApprovalCardDecision.Denied
                        null -> null
                    },
                    approveLabel = words.approve,
                    denyLabel = words.decline,
                    messages = PMApprovalCardMessages(approved = approval.approved, denied = approval.declined),
                )
            }
            if (message.sources.isNotEmpty()) {
                PMSourceList(
                    label = AppWords.SOURCES,
                    sources = message.sources.map {
                        PMCitationSource(title = it.title, href = "https://${it.site}", domain = it.site)
                    },
                )
            }
        }
    }
}

/** The script's suggested prompts in the empty conversation, each a Button that sends it. */
@Composable
private fun Suggestions(app: Outbound, streaming: Boolean) {
    app.data.assistant.suggestions.forEach { suggestion ->
        PMButton(
            label = suggestion.prompt,
            size = PMControlSize.Sm,
            appearance = PMButtonAppearance.OutlineNeutral,
            disabled = streaming,
            onClick = { app.assistant.send(suggestion.prompt) },
        )
    }
}
