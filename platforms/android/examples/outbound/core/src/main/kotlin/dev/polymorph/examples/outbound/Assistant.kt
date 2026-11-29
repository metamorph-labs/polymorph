// The scripted assistant: a player that streams a turn from `data.json` a
// piece at a time, as a model's answer arrives, and can be stopped.

package dev.polymorph.examples.outbound

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

enum class ApprovalDecision { Approved, Declined }

/** A tool call as the thread shows it: running until its result arrives. */
data class ToolCallState(val call: ScriptToolCall, val done: Boolean)

data class AssistantMessage(
    val id: Int,
    val fromPerson: Boolean,
    val text: String = "",
    /** The trip a scripted turn is about. */
    val tripId: String? = null,
    val reasoning: String? = null,
    val reasoningStreaming: Boolean = false,
    val plan: ScriptPlan? = null,
    val toolCalls: List<ToolCallState> = emptyList(),
    /** True while this turn is still arriving. */
    val streaming: Boolean = false,
    /** True when the person stopped the turn before its end. */
    val stopped: Boolean = false,
    val approval: ScriptApproval? = null,
    val decision: ApprovalDecision? = null,
    val sources: List<ScriptSource> = emptyList(),
)

data class AssistantState(val messages: List<AssistantMessage> = emptyList(), val streaming: Boolean = false)

/**
 * Plays the script. `scope` runs the stream, and `tickMillis` is the wait between two pieces of
 * text; a tool call takes eight ticks to answer.
 */
class AssistantStore(
    private val data: OutboundData,
    private val trips: TripsStore,
    private val scope: CoroutineScope,
    private val tickMillis: Long = 45,
) {
    private val mutable = MutableStateFlow(AssistantState())
    val state: StateFlow<AssistantState> = mutable.asStateFlow()
    private var stream: Job? = null
    private var nextId = 1

    /** Sends what the person typed. A suggested prompt gets its turn, anything else the fallback. */
    fun send(text: String) {
        val prompt = text.trim()
        if (prompt.isEmpty() || mutable.value.streaming) return
        val suggestion = data.assistant.suggestions.firstOrNull { it.prompt.equals(prompt, ignoreCase = true) }
        val turn = suggestion?.let { data.assistant.turns[it.id] } ?: data.assistant.fallback
        val reply = nextId + 1
        mutable.update {
            it.copy(
                messages = it.messages +
                    AssistantMessage(id = nextId, fromPerson = true, text = prompt) +
                    AssistantMessage(id = reply, fromPerson = false, tripId = turn.tripId, streaming = true),
                streaming = true,
            )
        }
        nextId += 2
        stream = scope.launch { play(reply, turn) }
    }

    /** Stops the turn that is arriving. What has arrived stays. */
    fun stop() {
        val running = stream ?: return
        stream = null
        running.cancel()
        mutable.update { state ->
            state.copy(
                streaming = false,
                messages = state.messages.map {
                    if (it.streaming) it.copy(streaming = false, reasoningStreaming = false, stopped = true) else it
                },
            )
        }
    }

    /** Approves a turn's request: the booking joins the trip's itinerary and its spending. */
    fun approve(messageId: Int) = decide(messageId, ApprovalDecision.Approved)

    fun decline(messageId: Int) = decide(messageId, ApprovalDecision.Declined)

    private fun decide(messageId: Int, decision: ApprovalDecision) {
        val message = mutable.value.messages.firstOrNull { it.id == messageId } ?: return
        val approval = message.approval ?: return
        if (message.decision != null) return
        if (decision == ApprovalDecision.Approved && message.tripId != null) {
            trips.addItem(message.tripId, approval.adds, approval.spends)
        }
        change(messageId) { it.copy(decision = decision) }
    }

    private suspend fun play(id: Int, turn: ScriptTurn) {
        turn.reasoning?.let { reasoning ->
            change(id) { it.copy(reasoning = "", reasoningStreaming = true) }
            for (piece in pieces(reasoning)) {
                delay(tickMillis)
                change(id) { it.copy(reasoning = it.reasoning.orEmpty() + piece) }
            }
            change(id) { it.copy(reasoningStreaming = false) }
        }
        turn.plan?.let { plan ->
            delay(tickMillis * 4)
            change(id) { it.copy(plan = plan) }
        }
        for (call in turn.toolCalls) {
            delay(tickMillis * 4)
            change(id) { it.copy(toolCalls = it.toolCalls + ToolCallState(call, done = false)) }
            delay(tickMillis * 8)
            change(id) { message ->
                message.copy(toolCalls = message.toolCalls.map { if (it.call == call) it.copy(done = true) else it })
            }
        }
        for (piece in pieces(turn.text)) {
            delay(tickMillis)
            change(id) { it.copy(text = it.text + piece) }
        }
        change(id) { it.copy(streaming = false, approval = turn.approval, sources = turn.sources) }
        mutable.update { it.copy(streaming = false) }
        stream = null
    }

    private fun change(id: Int, change: (AssistantMessage) -> AssistantMessage) = mutable.update { state ->
        state.copy(messages = state.messages.map { if (it.id == id) change(it) else it })
    }

    companion object {
        /** A text as the pieces it streams in: each word with the white space after it. */
        fun pieces(text: String): List<String> = Regex("\\S+\\s*").findAll(text).map { it.value }.toList()
    }
}
