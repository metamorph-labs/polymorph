// The app's state and the changes made to it (`apps/sales/src/state/state.ts`). The reducer is the
// web's, case for case; the settings also hold the mode and pairing, which the web keeps in the
// theme engine's own store.

package dev.polymorph.examples.plumbline

enum class Density(override val key: String) : Keyed {
    System("system"), Compact("compact"), Standard("standard"), Comfortable("comfortable"),
}

/** How long a page pretends to load on its first visit. */
enum class LoadSpeed(override val key: String, val millis: Long) : Keyed {
    Off("off", 0), Normal("normal", 500), Slow("slow", 2600),
}

/** Light, dark, or the device's. */
enum class ModeChoice(override val key: String) : Keyed { System("system"), Light("light"), Dark("dark") }

data class Settings(
    val mode: ModeChoice = ModeChoice.System,
    /** `system/palette`, as `harbor/ember`. */
    val pairing: String = DEFAULT_PAIRING,
    val density: Density = Density.System,
    val load: LoadSpeed = LoadSpeed.Normal,
    /** The month the fiscal year begins, from 0, January. */
    val fiscalStart: Int = 0,
    /** An open deal with no activity for this many days needs attention. */
    val stalledDays: Int = 14,
) {
    companion object {
        /** Plumbline's own pairing, as the web's theme options name it. */
        const val DEFAULT_PAIRING = "harbor/ember"
    }
}

enum class PipelineLayout(override val key: String) : Keyed { Board("board"), Table("table") }

enum class Closing(override val key: String) : Keyed { Any("any"), Period("period"), Overdue("overdue") }

enum class Health(override val key: String) : Keyed { Any("any"), Attention("attention") }

/** What the pipeline shows, kept so that coming back finds it as it was left. */
data class PipelineView(
    val layout: PipelineLayout = PipelineLayout.Board,
    val query: String = "",
    val ownerId: String? = null,
    val region: Region? = null,
    val closing: Closing = Closing.Any,
    val health: Health = Health.Any,
    /** The stage the board shows on a phone, which has room for one column. */
    val stage: Stage = Stage.Lead,
)

enum class ForecastQuarter(override val key: String) : Keyed { This("this"), Next("next") }

data class AppState(
    /** The day the data was seeded: every seeded day is set from it. */
    val seedDay: Int,
    /** The person signed in, or `null`. */
    val accountId: String? = null,
    val people: List<Person>,
    val accounts: List<Account>,
    val contacts: List<Contact>,
    val deals: List<Deal>,
    val activities: List<Activity>,
    /** Counts the records made, so each takes an id nothing else has. */
    val serial: Int = 0,
    val settings: Settings = Settings(),
    val period: Period = Period(),
    val pipeline: PipelineView = PipelineView(),
    val forecast: ForecastQuarter = ForecastQuarter.This,
) {
    fun person(id: String?): Person? = people.firstOrNull { it.id == id }

    fun account(id: String?): Account? = accounts.firstOrNull { it.id == id }

    fun deal(id: String?): Deal? = deals.firstOrNull { it.id == id }

    /** The people who carry a quota. */
    val reps: List<Person> get() = people.filter { it.role == Role.Rep }

    /** The id the next deal made takes. */
    val nextDealId: String get() = "d-${2001 + serial}"
}

/** What the deal form holds. */
data class DealDraft(
    val name: String,
    val accountId: String,
    val ownerId: String,
    val value: Double,
    val stage: Stage,
    val forecast: Forecast,
    val close: Int,
    val source: Source,
    val nextStep: String,
    val nextStepDay: Int?,
)

sealed interface Action {
    data class SignIn(val accountId: String) : Action
    data object SignOut : Action
    data class SetSettings(val change: (Settings) -> Settings) : Action
    data class SetPeriod(val change: (Period) -> Period) : Action
    data class SetPipeline(val change: (PipelineView) -> PipelineView) : Action
    data class SetForecastQuarter(val value: ForecastQuarter) : Action
    data class CreateDeal(val draft: DealDraft, val today: Int) : Action
    data class EditDeal(val id: String, val draft: DealDraft, val today: Int) : Action
    data class Move(val ids: Set<String>, val stage: Stage, val today: Int) : Action
    data class Win(val id: String, val value: Double, val day: Int) : Action
    data class Lose(val id: String, val reason: LostReason, val note: String, val day: Int, val byId: String) : Action
    data class Delete(val ids: Set<String>) : Action

    /** Puts back the deals and activity as they were, which is what Undo does. */
    data class Restore(val deals: List<Deal>, val activities: List<Activity>) : Action
    data class SetForecast(val id: String, val forecast: Forecast) : Action
    data class NextStep(val id: String, val text: String, val day: Int?) : Action
    data class Log(val dealId: String, val kind: ActivityKind, val text: String, val day: Int, val byId: String) : Action
    data class Quotas(val quotas: Map<String, Double>) : Action

    /** The seeded state again, keeping who is signed in and the settings. */
    data class Reset(val seeded: AppState) : Action
}

private fun AppState.change(id: String, edit: (Deal) -> Deal): AppState =
    copy(deals = deals.map { if (it.id == id) edit(it) else it })

/** A deal in a new stage on a day. A deal already in the stage is left as it is. */
private fun staged(deal: Deal, stage: Stage, day: Int): Deal =
    if (deal.stage == stage) deal else deal.copy(stage = stage, history = deal.history + StageChange(stage, day))

fun reduce(state: AppState, action: Action): AppState = when (action) {
    is Action.SignIn -> {
        // A rep's pipeline opens on the rep's own deals.
        val person = state.person(action.accountId)
        val ownerId = if (person?.role == Role.Rep) person.id else null
        state.copy(accountId = action.accountId, pipeline = state.pipeline.copy(ownerId = ownerId))
    }
    Action.SignOut -> state.copy(accountId = null)
    is Action.SetSettings -> state.copy(settings = action.change(state.settings))
    is Action.SetPeriod -> state.copy(period = action.change(state.period))
    is Action.SetPipeline -> state.copy(pipeline = action.change(state.pipeline))
    is Action.SetForecastQuarter -> state.copy(forecast = action.value)
    is Action.CreateDeal -> {
        val draft = action.draft
        val deal = Deal(
            id = state.nextDealId,
            name = draft.name,
            accountId = draft.accountId,
            ownerId = draft.ownerId,
            value = draft.value,
            stage = draft.stage,
            forecast = draft.forecast,
            created = action.today,
            close = draft.close,
            source = draft.source,
            nextStep = draft.nextStep,
            nextStepDay = draft.nextStepDay,
            contactIds = state.contacts.filter { it.accountId == draft.accountId }.take(1).map { it.id },
            lostReason = null,
            history = listOf(StageChange(draft.stage, action.today)),
        )
        state.copy(serial = state.serial + 1, deals = listOf(deal) + state.deals)
    }
    is Action.EditDeal -> state.change(action.id) { deal ->
        val draft = action.draft
        val moved = deal.accountId != draft.accountId
        staged(
            deal.copy(
                name = draft.name,
                accountId = draft.accountId,
                ownerId = draft.ownerId,
                value = draft.value,
                forecast = draft.forecast,
                close = draft.close,
                source = draft.source,
                nextStep = draft.nextStep,
                nextStepDay = draft.nextStepDay,
                contactIds = if (moved) emptyList() else deal.contactIds,
            ),
            draft.stage,
            action.today,
        )
    }
    is Action.Move -> state.copy(
        deals = state.deals.map { if (it.id in action.ids) staged(it, action.stage, action.today).copy(lostReason = null) else it },
    )
    is Action.Win -> state.change(action.id) {
        staged(it, Stage.Won, action.day).copy(value = action.value, close = action.day, forecast = Forecast.Commit, lostReason = null)
    }
    is Action.Lose -> {
        val next = state.change(action.id) { staged(it, Stage.Lost, action.day).copy(close = action.day, lostReason = action.reason) }
        if (action.note.isBlank()) next else reduce(next, Action.Log(action.id, ActivityKind.Note, action.note.trim(), action.day, action.byId))
    }
    is Action.Delete -> state.copy(
        deals = state.deals.filterNot { it.id in action.ids },
        activities = state.activities.filterNot { it.dealId in action.ids },
    )
    is Action.Restore -> state.copy(deals = action.deals, activities = action.activities)
    is Action.SetForecast -> state.change(action.id) { it.copy(forecast = action.forecast) }
    is Action.NextStep -> state.change(action.id) { it.copy(nextStep = action.text, nextStepDay = action.day) }
    is Action.Log -> state.copy(
        serial = state.serial + 1,
        activities = state.activities + Activity("v-n${state.serial + 1}", action.dealId, action.day, action.kind, action.text, action.byId),
    )
    is Action.Quotas -> state.copy(people = state.people.map { person -> action.quotas[person.id]?.let { person.copy(quota = it) } ?: person })
    is Action.Reset -> action.seeded.copy(accountId = state.accountId, settings = state.settings)
}
