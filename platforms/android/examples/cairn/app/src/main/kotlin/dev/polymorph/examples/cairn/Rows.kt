// The app's own types the screen specs name: a row of an issue, a project's
// card, a row of More, and the words a form or the settings read. Each is built
// from the store already written in words.

package dev.polymorph.examples.cairn

import dev.polymorph.ui.PMBadgeTone
import dev.polymorph.ui.PMBadgeVariant
import dev.polymorph.ui.PMIconRole

/** One issue as a list row: its key, its title, a line of detail, its status and priority as badges. */
data class IssueRow(
    val id: String,
    val title: String,
    val detail: String,
    val status: String,
    val statusTone: PMBadgeTone,
    val statusVariant: PMBadgeVariant,
    val priority: String,
    val priorityTone: PMBadgeTone,
    val priorityVariant: PMBadgeVariant,
)

fun statusLook(status: Status): Pair<PMBadgeTone, PMBadgeVariant> = when (status) {
    Status.Backlog -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
    Status.Todo -> PMBadgeTone.Neutral to PMBadgeVariant.Soft
    Status.InProgress -> PMBadgeTone.Info to PMBadgeVariant.Soft
    Status.InReview -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    Status.Done -> PMBadgeTone.Success to PMBadgeVariant.Soft
    Status.Cancelled -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
}

fun priorityLook(priority: Priority): Pair<PMBadgeTone, PMBadgeVariant> = when (priority) {
    Priority.Urgent -> PMBadgeTone.Danger to PMBadgeVariant.Solid
    Priority.High -> PMBadgeTone.Warning to PMBadgeVariant.Soft
    Priority.Medium -> PMBadgeTone.Neutral to PMBadgeVariant.Soft
    Priority.Low, Priority.None -> PMBadgeTone.Neutral to PMBadgeVariant.Outline
}

/** The row of an issue, with `detail` as the caller writes it. */
fun issueRow(issue: Issue, detail: String): IssueRow {
    val (statusTone, statusVariant) = statusLook(issue.status)
    val (priorityTone, priorityVariant) = priorityLook(issue.priority)
    return IssueRow(
        id = issue.id,
        title = issue.title,
        detail = detail,
        status = Words.status(issue.status),
        statusTone = statusTone,
        statusVariant = statusVariant,
        priority = Words.priority(issue.priority),
        priorityTone = priorityTone,
        priorityVariant = priorityVariant,
    )
}

/** One project as its card shows it. */
data class ProjectCard(
    val id: String,
    val href: String,
    /** What the card says as a link: "Open Mobile app". */
    val label: String,
    val name: String,
    val key: String,
    val summary: String,
    /** The share of its issues done, 0 to 100. */
    val percent: Double,
    val progressLabel: String,
    /** "41 open, 19 done", or that it has none. */
    val counts: String,
    val leadName: String,
    val lead: String,
)

/** A row of More: a place, or a saved view. */
data class MoreRow(val id: String, val title: String, val detail: String, val icon: PMIconRole)

/** The words Settings reads. */
data class SettingsWords(
    val profile: String = Words.Settings.PROFILE,
    val name: String = Words.Settings.NAME,
    val nameLabel: String = Words.Settings.NAME_LABEL,
    val role: String = Words.Settings.ROLE,
    val email: String = Words.Settings.EMAIL,
    val appearance: String = Words.Settings.APPEARANCE,
    val theme: String = Words.Settings.THEME,
    val themeHelp: String = Words.Settings.THEME_HELP,
    val mode: String = Words.Settings.MODE,
    val density: String = Words.Settings.DENSITY,
    val densityHelp: String = Words.Settings.DENSITY_HELP,
    val preferences: String = Words.Settings.PREFERENCES,
    val startPage: String = Words.Settings.START_PAGE,
    val startPageHelp: String = Words.Settings.START_PAGE_HELP,
    val perPage: String = Words.Settings.PER_PAGE,
    val perPageHelp: String = Words.Settings.PER_PAGE_HELP,
    val notifications: String = Words.Settings.NOTIFICATIONS,
    val notifyAssigned: String = Words.Settings.NOTIFY_ASSIGNED,
    val notifyMentions: String = Words.Settings.NOTIFY_MENTIONS,
    val notifyStatus: String = Words.Settings.NOTIFY_STATUS,
    val data: String = Words.Settings.DATA,
    val reset: String = Words.Settings.RESET,
    val resetHelp: String = Words.Settings.RESET_HELP,
    val resetAction: String = Words.Settings.RESET_ACTION,
    val resetTitle: String = Words.Settings.RESET_TITLE,
    val resetBody: String = Words.Settings.RESET_BODY,
    val resetConfirm: String = Words.Settings.RESET_CONFIRM,
    val resetCancel: String = Words.Settings.RESET_CANCEL,
    val account: String = Words.Settings.ACCOUNT,
    val signOut: String = Words.Settings.SIGN_OUT,
    val signOutTitle: String = Words.Settings.SIGN_OUT_TITLE,
    val signOutBody: String = Words.Settings.SIGN_OUT_BODY,
    val signOutConfirm: String = Words.Settings.SIGN_OUT_CONFIRM,
    val signOutCancel: String = Words.Settings.SIGN_OUT_CANCEL,
)

/** The words the new-issue form reads. */
data class NewIssueWords(
    val back: String = Words.Create.BACK,
    val discard: String = Words.Create.DISCARD,
    val submit: String = Words.Create.SUBMIT,
    val restored: String = Words.Create.RESTORED,
    val title: String = Words.Create.F_TITLE,
    val titlePlaceholder: String = Words.Create.F_TITLE_PLACEHOLDER,
    val project: String = Words.Create.F_PROJECT,
    val projectPlaceholder: String = Words.Create.F_PROJECT_PLACEHOLDER,
    val status: String = Words.Create.F_STATUS,
    val priority: String = Words.Create.F_PRIORITY,
    val assignee: String = Words.Create.F_ASSIGNEE,
    val assigneePlaceholder: String = Words.Create.F_ASSIGNEE_PLACEHOLDER,
    val noPeople: String = Words.Create.NO_PEOPLE,
    val description: String = Words.Create.F_DESCRIPTION,
    val descriptionHint: String = Words.Create.F_DESCRIPTION_HINT,
    val labels: String = Words.Create.F_LABELS,
    val labelsHint: String = Words.Create.F_LABELS_HINT,
    val estimate: String = Words.Create.F_ESTIMATE,
    val estimateSuffix: String = Words.Create.F_ESTIMATE_SUFFIX,
    val due: String = Words.Create.F_DUE,
    val cycle: String = Words.Create.F_CYCLE,
    val noCycle: String = Words.Create.NO_CYCLE,
    val component: String = Words.Create.F_COMPONENT,
    val componentTree: String = Words.Create.F_COMPONENT_TREE,
    val noComponent: String = Words.Create.NO_COMPONENT,
    val chooseProjectFirst: String = Words.Create.CHOOSE_PROJECT_FIRST,
    val discardTitle: String = Words.Create.DISCARD_TITLE,
    val discardBody: String = Words.Create.DISCARD_BODY,
    val discardConfirm: String = Words.Create.DISCARD_CONFIRM,
    val discardCancel: String = Words.Create.DISCARD_CANCEL,
)
