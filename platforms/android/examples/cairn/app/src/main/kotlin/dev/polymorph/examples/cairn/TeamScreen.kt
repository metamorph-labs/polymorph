// Team: the people of Fernhill and what each is carrying, narrowed to one team
// when asked. A person's profile opens in a drawer with their numbers, their
// open issues and the way to see them all in Issues.

package dev.polymorph.examples.cairn

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMDescriptionList
import dev.polymorph.ui.PMDescriptionListItem
import dev.polymorph.ui.PMDrawer
import dev.polymorph.ui.PMDrawerSide
import dev.polymorph.ui.PMEmptyStateProps
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMListPage
import dev.polymorph.ui.PMListPageBody
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMSelect
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextTone

private const val EVERYONE = "everyone"

/** The open points a person carries beyond which the meter warns, and beyond which it is over. */
private const val LOAD_WARNING = 20.0
private const val LOAD_DANGER = 30.0
private const val LOAD_MAX = 40.0

@Composable
fun TeamRoute(app: Cairn) {
    val state by app.tracker.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    var team by rememberSaveable { mutableStateOf(EVERYONE) }
    var profile by rememberSaveable { mutableStateOf<String?>(null) }
    val today = app.today
    val loads = Logic.workload(state.issues, state.people, today).associateBy { it.person.id }
    val teams = state.people.map { it.team }.distinct().sorted()
    val people = state.people.filter { team == EVERYONE || it.team == team }.sortedWith(compareBy({ it.team }, { it.name }))

    PMListPage(
        loadStatus = loadStatus(app, "team", empty = people.isEmpty()),
        onRetry = { app.loads.retry("team") },
        title = Words.Team.TITLE,
        description = Words.Team.DESCRIPTION,
        backLabel = Words.More.TITLE,
        onBack = { app.router.back() },
        onRefresh = app::refresh,
        refreshing = refreshing,
        body = PMListPageBody.Bare,
        emptyState = PMEmptyStateProps(
            title = Words.Team.EMPTY_TITLE,
            description = Words.Team.EMPTY_BODY,
            icon = PMIconRole.Team,
            action = { PMButton(label = Words.Team.EVERYONE, appearance = PMButtonAppearance.OutlineNeutral, onClick = { team = EVERYONE }) },
        ),
        filters = {
            PMSelect(
                options = listOf(option(EVERYONE, Words.Team.EVERYONE)) + teams.map { option(it, it) },
                value = team,
                ariaLabel = Words.Team.TEAM_FILTER,
                onChange = { team = it ?: EVERYONE },
            )
        },
    ) {
        PMList(label = Words.Team.TITLE) {
            people.forEach { person ->
                val load = loads[person.id]
                PMListItem(
                    title = if (person.id == state.accountId) Words.Team.named(person.name) else person.name,
                    description = "${person.role} · ${person.team}",
                    meta = Words.Team.loadText(load?.points ?: 0, load?.open ?: 0),
                    onSelect = { profile = person.id },
                    leading = { PMAvatar(name = person.name, size = PMControlSize.Md) },
                )
            }
        }
    }

    val person = state.person(profile)
    PMDrawer(
        title = person?.let { Words.Team.profileOf(it.name) } ?: Words.Team.TITLE,
        side = PMDrawerSide.Bottom,
        open = person != null,
        onOpenChange = { if (!it) profile = null },
        closeLabel = Words.Team.CLOSE,
        footer = person?.let {
            {
                PMButton(
                    label = Words.Team.seeIssues(it.name),
                    icon = PMIconRole.ListBulleted,
                    appearance = PMButtonAppearance.SolidAccent,
                    onClick = {
                        profile = null
                        app.tracker.setFilters(Filters(status = OPEN, assigneeId = if (it.id == state.accountId) Assignee.ME else it.id))
                        app.router.show(Tab.Issues)
                    },
                )
            }
        },
    ) {
        if (person != null) Profile(app, state, person, loads[person.id])
    }
}

@Composable
private fun Profile(app: Cairn, state: TrackerState, person: Person, load: Logic.Load?) {
    val open = state.issues.filter { it.assigneeId == person.id && it.open }.sortedWith(compareBy({ it.priority.ordinal }, { it.id }))
    val projects = app.seed.projects.filter { person.id in it.memberIds }
    PMStack(gap = PMSpaceStep.S5) {
        PMStack(gap = PMSpaceStep.S3) {
            PMAvatar(name = person.name, size = PMControlSize.Lg)
            PMHeading(children = person.name, level = PMHeadingLevel.Level2)
            PMText(person.about, tone = PMTextTone.Secondary)
        }
        PMMeter(
            label = Words.Team.load(person.firstName),
            value = (load?.points ?: 0).toDouble(),
            min = 0.0,
            max = LOAD_MAX,
            warning = LOAD_WARNING,
            danger = LOAD_DANGER,
            valueText = Words.Team.loadText(load?.points ?: 0, load?.open ?: 0),
        )
        PMDescriptionList(
            items = listOf(
                PMDescriptionListItem(term = Words.Team.ROLE, detail = { PMText(person.role) }),
                PMDescriptionListItem(term = Words.Team.TEAM, detail = { PMText(person.team) }),
                PMDescriptionListItem(term = Words.Team.PLACE, detail = { PMText(person.place) }),
                PMDescriptionListItem(term = Words.Team.EMAIL, detail = { PMText(person.email) }),
                PMDescriptionListItem(term = Words.Team.PROJECTS, detail = { PMText(projects.joinToString(", ") { it.name }) }),
                PMDescriptionListItem(term = Words.Team.OPEN, detail = { PMText((load?.open ?: 0).toString()) }),
                PMDescriptionListItem(term = Words.Team.REVIEW, detail = { PMText((load?.inReview ?: 0).toString()) }),
                PMDescriptionListItem(term = Words.Team.OVERDUE, detail = { PMText((load?.overdue ?: 0).toString()) }),
            ),
        )
        PMStack(gap = PMSpaceStep.S3) {
            PMHeading(children = Words.Team.THEIR_ISSUES, level = PMHeadingLevel.Level3)
            if (open.isEmpty()) {
                PMText(Words.Team.NOTHING, tone = PMTextTone.Secondary)
            } else {
                PMList(label = Words.Team.THEIR_ISSUES) {
                    open.take(8).forEach { issue ->
                        PMListItem(
                            title = issue.title,
                            meta = issue.id,
                            onSelect = { app.router.open(Destination.IssueDetail(issue.id)) },
                            trailing = { StatusBadge(issue.status) },
                        )
                    }
                }
            }
        }
    }
}
