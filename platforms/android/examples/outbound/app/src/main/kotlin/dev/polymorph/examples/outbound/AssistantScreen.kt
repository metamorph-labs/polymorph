// The assistant, written by hand: a thread of turns over the composer. A
// screen spec cannot write a turn for each message, or the parts a turn has
// only when the script gives them.

package dev.polymorph.examples.outbound

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMChatMessage
import dev.polymorph.ui.PMChatMessageRole
import dev.polymorph.ui.PMChatMessageStatus
import dev.polymorph.ui.PMChatThread
import dev.polymorph.ui.PMCitationSource
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMConversationPage
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMInline
import dev.polymorph.ui.PMJSONValue
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMarkdown
import dev.polymorph.ui.PMPlan
import dev.polymorph.ui.PMPlanStatus
import dev.polymorph.ui.PMPlanStep
import dev.polymorph.ui.PMPromptInput
import dev.polymorph.ui.PMReasoningDisclosure
import dev.polymorph.ui.PMScrollArea
import dev.polymorph.ui.PMScrollAreaOrientation
import dev.polymorph.ui.PMSourceList
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone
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
                // The member draws `empty` only when it has no children at all.
                children = if (state.messages.isEmpty()) {
                    null
                } else {
                    {
                        state.messages.forEach { message ->
                            if (message.fromPerson) {
                                PMChatMessage(author = session.name, role = PMChatMessageRole.User) { PMText(message.text) }
                            } else {
                                AssistantTurn(app, message)
                            }
                        }
                    }
                },
            )
        },
        composer = {
            PMStack(gap = PMSpaceStep.S3) {
                // One row that scrolls sideways: a phone has no room for three rows above the composer.
                if (state.messages.isNotEmpty()) {
                    PMScrollArea(label = AppWords.SUGGESTIONS, orientation = PMScrollAreaOrientation.Horizontal) {
                        PMInline(gap = PMSpaceStep.S2, wrap = false) { Suggestions(app, state.streaming) }
                    }
                }
                PMPromptInput(
                    label = words.composerLabel,
                    placeholder = words.composerPlaceholder,
                    value = draft,
                    onChange = { draft = it },
                    onSubmit = { text ->
                        app.assistant.send(text)
                        draft = ""
                    },
                    streaming = state.streaming,
                    onStop = app.assistant::stop,
                )
            }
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
                // ApprovalCard's tones are warning and danger. Booking a table is neither, so the
                // question is a Card with the two answers.
                PMCard {
                    PMStack(gap = PMSpaceStep.S3) {
                        PMHeading(children = approval.title, level = PMHeadingLevel.Level4)
                        PMText(approval.summary, tone = PMTextTone.Secondary)
                        when (message.decision) {
                            ApprovalDecision.Approved -> PMText(approval.approved)
                            ApprovalDecision.Declined -> PMText(approval.declined)
                            null -> PMInline(gap = PMSpaceStep.S2, wrap = true) {
                                PMButton(label = words.approve, onClick = { app.assistant.approve(message.id) })
                                PMButton(
                                    label = words.decline,
                                    appearance = PMButtonAppearance.OutlineNeutral,
                                    onClick = { app.assistant.decline(message.id) },
                                )
                            }
                        }
                    }
                }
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

/** The script's suggested prompts, each a Button that sends it. */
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
