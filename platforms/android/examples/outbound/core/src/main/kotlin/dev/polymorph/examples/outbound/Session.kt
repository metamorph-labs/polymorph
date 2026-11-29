// Who is using the app and how they have set it: the sign-in, the name, the
// pairing and mode, the notification switches and the currency. It lasts for
// the session; the app stores nothing.

package dev.polymorph.examples.outbound

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class SignInStep { Phone, Code }

/** What a refused sign-in step lacks. */
enum class SignInFault { Phone, Code }

enum class ModeChoice { System, Light, Dark }

data class SessionState(
    val signedIn: Boolean,
    val step: SignInStep,
    val phone: String,
    val code: String,
    /** Set by a refused step, and cleared by the next edit. */
    val fault: SignInFault? = null,
    val name: String,
    /** The pairing worn, as `system/palette`. */
    val pairing: String,
    val mode: ModeChoice,
    val notifyDelays: Boolean,
    val notifyReminders: Boolean,
    val notifyOffers: Boolean,
    val currencyCode: String,
)

class SessionStore(private val data: OutboundData, private val defaultPairing: String) {
    private val initial = SessionState(
        signedIn = false,
        step = SignInStep.Phone,
        phone = "",
        code = "",
        name = data.person.name,
        pairing = defaultPairing,
        mode = ModeChoice.System,
        notifyDelays = true,
        notifyReminders = true,
        notifyOffers = false,
        currencyCode = data.person.currency,
    )
    private val mutable = MutableStateFlow(initial)
    val state: StateFlow<SessionState> = mutable.asStateFlow()

    val currency: Currency get() = data.currency(mutable.value.currencyCode)

    fun setPhone(phone: String) = mutable.update { it.copy(phone = phone, fault = null) }

    /** Moves to the code step once a number of seven digits or more has been typed. */
    fun sendCode() = mutable.update {
        if (it.phone.count(Char::isDigit) < MIN_PHONE_DIGITS) it.copy(fault = SignInFault.Phone)
        else it.copy(step = SignInStep.Code, code = "", fault = null)
    }

    fun setCode(code: String) = mutable.update { it.copy(code = code, fault = null) }

    fun backToPhone() = mutable.update { it.copy(step = SignInStep.Phone, code = "", fault = null) }

    /** Any six digits sign in. */
    fun verify() = mutable.update { if (isCode(it.code)) it.copy(signedIn = true, fault = null) else it.copy(fault = SignInFault.Code) }

    /** A provider button signs in at once. */
    fun signInWithProvider() = mutable.update { it.copy(signedIn = true) }

    /** Signs out and keeps the settings, so the next sign-in finds the app as it was left. */
    fun signOut() = mutable.update { it.copy(signedIn = false, step = SignInStep.Phone, phone = "", code = "") }

    fun setName(name: String) = mutable.update { if (name.isBlank()) it else it.copy(name = name.trim()) }

    fun setPairing(pairing: String) = mutable.update { it.copy(pairing = pairing) }

    fun setMode(mode: ModeChoice) = mutable.update { it.copy(mode = mode) }

    fun setNotifyDelays(on: Boolean) = mutable.update { it.copy(notifyDelays = on) }

    fun setNotifyReminders(on: Boolean) = mutable.update { it.copy(notifyReminders = on) }

    fun setNotifyOffers(on: Boolean) = mutable.update { it.copy(notifyOffers = on) }

    fun setCurrency(code: String) = mutable.update {
        if (data.currencies.any { currency -> currency.code == code }) it.copy(currencyCode = code) else it
    }

    companion object {
        const val MIN_PHONE_DIGITS = 7

        fun isCode(code: String): Boolean = code.length == 6 && code.all(Char::isDigit)
    }
}
