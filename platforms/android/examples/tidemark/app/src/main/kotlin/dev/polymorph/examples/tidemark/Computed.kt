// A number or a report is read from tens of thousands of events, which takes longer than a frame
// on a phone. It is worked out off the main thread, and the screen keeps what it showed until the
// new answer is ready.

package dev.polymorph.examples.tidemark

import androidx.compose.runtime.Composable
import androidx.compose.runtime.produceState
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** What a query depends on besides its own definition: a change elsewhere in the state does not run it again. */
fun Session.queryKey(): List<Any?> =
    listOf(data, state.segments, state.annotations, state.settings.preferences)

/** `compute` worked out off the main thread whenever a key changes; null until the first answer. */
@Composable
fun <T> computed(vararg keys: Any?, compute: () -> T): T? {
    val state = produceState<T?>(initialValue = null, *keys) {
        value = withContext(Dispatchers.Default) { compute() }
    }
    return state.value
}

/** A report's result, or its fault: what a pin and the report screen draw. */
sealed interface Run {
    data class Done(val result: Result) : Run
    data class Broken(val fault: String) : Run
}

@Composable
fun rememberRun(session: Session, def: ReportDef): Run? {
    val context = session.context
    return computed(def, session.queryKey()) {
        Reports.fault(def)?.let { Run.Broken(it) } ?: Run.Done(Reports.run(def, context))
    }
}
