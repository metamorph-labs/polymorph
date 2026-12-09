// What the workspace keeps, and every way it changes. It is the web's `state/state.ts`, with the
// two choices a phone keeps beside it: the pairing and the mode.

package dev.polymorph.examples.tidemark

const val STATE_VERSION = 3

data class Folder(val id: String, val name: String, val parentId: String?)

data class SavedReport(
    val id: String,
    val name: String,
    val description: String,
    val folderId: String?,
    val tags: List<String>,
    val def: ReportDef,
    val ownerId: String,
    /** Milliseconds since 1970. */
    val createdAt: Long,
    val updatedAt: Long,
)

data class Pin(
    val reportId: String,
    /** Whether the pin takes the dashboard's full width. */
    val wide: Boolean,
)

data class Settings(
    val preferences: Preferences = Preferences(),
    val density: Density = Density.System,
    val load: LoadSpeed = LoadSpeed.Normal,
    /** `system/palette`, a pairing the token package carries. */
    val pairing: String = DEFAULT_PAIRING,
    val mode: ModeChoice = ModeChoice.System,
) {
    companion object {
        const val DEFAULT_PAIRING = "flint/cobalt"
    }
}

data class Home(val range: Preset = Preset.D30, val segmentId: String? = null)

data class Goals(val signups: Int = 420, val activationRate: Double = 0.7)

data class AppState(
    val version: Int,
    /** When the demo data was made, in milliseconds. The event stream ends the day before. */
    val seededAt: Long,
    val accountId: String?,
    val reports: List<SavedReport>,
    val folders: List<Folder>,
    val pins: List<Pin>,
    val segments: List<Segment>,
    val annotations: List<Annotation>,
    /** Definitions being edited and not yet saved, by report id, or `new:<kind>`. */
    val drafts: Map<String, ReportDef>,
    /** The accounts the Accounts page is narrowed to, from a mark someone clicked. */
    val drill: Drill?,
    val home: Home,
    val goals: Goals,
    val settings: Settings,
    /** The number the next id is made from. */
    val serial: Int,
) {
    /** The day the stream is made from: it ends the day before. */
    val seedDay: Int get() = Time.dayOfMs(seededAt)

    fun report(id: String): SavedReport? = reports.firstOrNull { it.id == id }

    fun segment(id: String?): Segment? = segments.firstOrNull { it.id == id }

    fun isPinned(id: String): Boolean = pins.any { it.reportId == id }

    val workspace: Workspace
        get() = Workspace(settings.preferences.weekStart, Formats.zoneOffset(settings.preferences.zone))
}

data class ReportDetails(val name: String, val description: String, val folderId: String?, val tags: List<String>)

sealed interface Action {
    data class SignIn(val accountId: String) : Action
    data object SignOut : Action
    /** Keeps a definition being edited, or drops it with null. */
    data class Draft(val key: String, val def: ReportDef?) : Action
    data class CreateReport(val id: String, val details: ReportDetails, val def: ReportDef, val from: String, val at: Long) : Action
    data class UpdateReport(val id: String, val def: ReportDef, val at: Long) : Action
    /** Changes a report's details; a null field stays as it is. */
    data class DescribeReport(
        val id: String,
        val name: String? = null,
        val description: String? = null,
        val folderId: String? = null,
        val moveFolder: Boolean = false,
        val tags: List<String>? = null,
        val at: Long,
    ) : Action
    data class DuplicateReport(val id: String, val newId: String, val name: String, val at: Long) : Action
    data class DeleteReports(val ids: List<String>) : Action
    data class PinReport(val reportId: String) : Action
    data class Unpin(val reportId: String) : Action
    data class MovePin(val reportId: String, val by: Int) : Action
    data class WidenPin(val reportId: String, val wide: Boolean) : Action
    data class AddFolder(val id: String, val name: String, val parentId: String?) : Action
    data class SaveSegment(val segment: Segment) : Action
    data class DeleteSegment(val id: String) : Action
    data class SaveAnnotation(val annotation: Annotation) : Action
    data class DeleteAnnotation(val id: String) : Action
    data class SetDrill(val drill: Drill?) : Action
    data class SetHome(val range: Preset? = null, val segmentId: String? = null, val clearSegment: Boolean = false) : Action
    data class SetGoals(val signups: Int? = null, val activationRate: Double? = null) : Action
    data class SetSettings(val change: (Settings) -> Settings) : Action
    data class SetPreferences(val change: (Preferences) -> Preferences) : Action
    /** Puts slices back as they were: what Undo does after a delete. A null slice stays as it is. */
    data class Restore(
        val reports: List<SavedReport>? = null,
        val pins: List<Pin>? = null,
        val segments: List<Segment>? = null,
        val annotations: List<Annotation>? = null,
        val drafts: Map<String, ReportDef>? = null,
    ) : Action
    /** Puts back the seed made at `at`, keeping who is signed in and the settings. */
    data class Reset(val at: Long) : Action
}

fun reduce(state: AppState, action: Action): AppState {
    val bump = state.serial + 1
    return when (action) {
        is Action.SignIn -> state.copy(accountId = action.accountId)
        Action.SignOut -> state.copy(accountId = null)
        is Action.Draft ->
            state.copy(drafts = if (action.def == null) state.drafts - action.key else state.drafts + (action.key to action.def))
        is Action.CreateReport -> {
            val report = SavedReport(
                id = action.id,
                name = action.details.name,
                description = action.details.description,
                folderId = action.details.folderId,
                tags = action.details.tags,
                def = action.def,
                ownerId = state.accountId ?: "noor",
                createdAt = action.at,
                updatedAt = action.at,
            )
            state.copy(serial = bump, drafts = state.drafts - action.from, reports = listOf(report) + state.reports)
        }
        is Action.UpdateReport -> state.copy(
            drafts = state.drafts - action.id,
            reports = state.reports.map { if (it.id == action.id) it.copy(def = action.def, updatedAt = action.at) else it },
        )
        is Action.DescribeReport -> state.copy(
            reports = state.reports.map {
                if (it.id != action.id) {
                    it
                } else {
                    it.copy(
                        name = action.name ?: it.name,
                        description = action.description ?: it.description,
                        folderId = if (action.moveFolder) action.folderId else it.folderId,
                        tags = action.tags ?: it.tags,
                        updatedAt = action.at,
                    )
                }
            },
        )
        is Action.DuplicateReport -> {
            val source = state.report(action.id) ?: return state
            val copy = source.copy(
                id = action.newId,
                name = action.name,
                def = state.drafts[action.id] ?: source.def,
                ownerId = state.accountId ?: source.ownerId,
                createdAt = action.at,
                updatedAt = action.at,
            )
            state.copy(serial = bump, reports = listOf(copy) + state.reports)
        }
        is Action.DeleteReports -> {
            val gone = action.ids.toSet()
            state.copy(
                drafts = state.drafts - gone,
                reports = state.reports.filter { it.id !in gone },
                pins = state.pins.filter { it.reportId !in gone },
            )
        }
        is Action.PinReport ->
            if (state.isPinned(action.reportId)) state else state.copy(pins = state.pins + Pin(action.reportId, false))
        is Action.Unpin -> state.copy(pins = state.pins.filter { it.reportId != action.reportId })
        is Action.MovePin -> {
            val from = state.pins.indexOfFirst { it.reportId == action.reportId }
            val to = from + action.by
            if (from < 0 || to < 0 || to >= state.pins.size) return state
            val pins = state.pins.toMutableList()
            val moved = pins.removeAt(from)
            pins.add(to, moved)
            state.copy(pins = pins)
        }
        is Action.WidenPin -> state.copy(pins = state.pins.map { if (it.reportId == action.reportId) it.copy(wide = action.wide) else it })
        is Action.AddFolder -> state.copy(serial = bump, folders = state.folders + Folder(action.id, action.name, action.parentId))
        is Action.SaveSegment -> {
            val exists = state.segments.any { it.id == action.segment.id }
            state.copy(
                serial = bump,
                segments = if (exists) state.segments.map { if (it.id == action.segment.id) action.segment else it } else state.segments + action.segment,
            )
        }
        is Action.DeleteSegment -> state.copy(segments = state.segments.filter { it.id != action.id })
        is Action.SaveAnnotation -> {
            val exists = state.annotations.any { it.id == action.annotation.id }
            state.copy(
                serial = bump,
                annotations = if (exists) {
                    state.annotations.map { if (it.id == action.annotation.id) action.annotation else it }
                } else {
                    state.annotations + action.annotation
                },
            )
        }
        is Action.DeleteAnnotation -> state.copy(annotations = state.annotations.filter { it.id != action.id })
        is Action.SetDrill -> state.copy(drill = action.drill)
        is Action.SetHome -> state.copy(
            home = state.home.copy(
                range = action.range ?: state.home.range,
                segmentId = if (action.clearSegment) null else action.segmentId ?: state.home.segmentId,
            ),
        )
        is Action.SetGoals -> state.copy(
            goals = state.goals.copy(
                signups = action.signups ?: state.goals.signups,
                activationRate = action.activationRate ?: state.goals.activationRate,
            ),
        )
        is Action.SetSettings -> state.copy(settings = action.change(state.settings))
        is Action.SetPreferences -> state.copy(settings = state.settings.copy(preferences = action.change(state.settings.preferences)))
        is Action.Restore -> state.copy(
            reports = action.reports ?: state.reports,
            pins = action.pins ?: state.pins,
            segments = action.segments ?: state.segments,
            annotations = action.annotations ?: state.annotations,
            drafts = action.drafts ?: state.drafts,
        )
        is Action.Reset -> Seed.seedState(action.at).copy(accountId = state.accountId, settings = state.settings)
    }
}

/** The folders under a folder, itself included. */
fun folderWithin(folders: List<Folder>, id: String): Set<String> {
    val within = linkedSetOf(id)
    var grew = true
    while (grew) {
        grew = false
        for (folder in folders) {
            if (folder.parentId != null && folder.parentId in within && folder.id !in within) {
                within.add(folder.id)
                grew = true
            }
        }
    }
    return within
}

/** A folder's path in words: `Growth / Acquisition`. */
fun folderPath(folders: List<Folder>, id: String?): String {
    val names = ArrayList<String>()
    var at = folders.firstOrNull { it.id == id }
    while (at != null) {
        names.add(0, at.name)
        val parent = at.parentId
        at = folders.firstOrNull { it.id == parent }
    }
    return names.joinToString(" / ")
}

/** A folder and the folders under it, each level in name order, as a tree member takes them. */
data class FolderNode(val id: String, val label: String, val children: List<FolderNode>)

fun folderTree(folders: List<Folder>, parentId: String? = null): List<FolderNode> =
    folders.filter { it.parentId == parentId }
        .sortedWith(compareBy(String.CASE_INSENSITIVE_ORDER) { it.name })
        .map { FolderNode(it.id, it.name, folderTree(folders, it.id)) }
