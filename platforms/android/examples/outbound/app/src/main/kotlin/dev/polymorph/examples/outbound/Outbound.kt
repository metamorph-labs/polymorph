// The app's state in one place: the bundled data with its dates resolved at
// launch, the stores, the router and the toast. A ViewModel holds it, so a
// rotation keeps the session.

package dev.polymorph.examples.outbound

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import java.time.LocalDate
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/** A notice the app shows once, over whichever screen is drawn. */
data class Notice(val id: Int, val title: String, val success: Boolean)

class Outbound(today: LocalDate, val scope: CoroutineScope) {
    val data: OutboundData = OutboundDataReader.bundled(today)
    val session = SessionStore(data, defaultPairing = Pairings.DEFAULT)
    val explore = ExploreStore(data)
    val trips = TripsStore(data)
    val booking = BookingStore(data, trips)
    val assistant = AssistantStore(data, trips, scope)
    val router = Router()
    val loads = LoadsStore()

    private val mutableNotice = MutableStateFlow<Notice?>(null)
    val notice: StateFlow<Notice?> = mutableNotice.asStateFlow()
    private var notices = 0

    fun notify(title: String, success: Boolean = true) {
        notices += 1
        mutableNotice.value = Notice(notices, title, success)
    }

    fun clearNotice() {
        mutableNotice.value = null
    }

    /** Signs out, and shows the first tab at the next sign-in. */
    fun signOut() {
        assistant.stop()
        booking.close()
        router.reset()
        session.signOut()
    }
}

class OutboundViewModel : ViewModel() {
    val app = Outbound(LocalDate.now(), viewModelScope)
}
