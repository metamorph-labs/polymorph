// Home: the studio at a glance. The counts, the newest pictures in a carousel,
// the next release with its countdown, the episodes in the works with their
// checklists, the room added files take, the team and what the team did lately.
// Written by hand: a dashboard of panels, each built from the studio's records.

package dev.polymorph.examples.fernlight

import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import dev.polymorph.ui.PMAvatar
import dev.polymorph.ui.PMButton
import dev.polymorph.ui.PMButtonAppearance
import dev.polymorph.ui.PMCard
import dev.polymorph.ui.PMCarousel
import dev.polymorph.ui.PMCarouselSlide
import dev.polymorph.ui.PMControlSize
import dev.polymorph.ui.PMCountdown
import dev.polymorph.ui.PMCountdownLargestUnit
import dev.polymorph.ui.PMCursorPagination
import dev.polymorph.ui.PMCursorPaginationMessages
import dev.polymorph.ui.PMDashboard
import dev.polymorph.ui.PMEmptyState
import dev.polymorph.ui.PMHeading
import dev.polymorph.ui.PMHeadingLevel
import dev.polymorph.ui.PMHeadingSize
import dev.polymorph.ui.PMIconRole
import dev.polymorph.ui.PMImage
import dev.polymorph.ui.PMImageFit
import dev.polymorph.ui.PMList
import dev.polymorph.ui.PMListItem
import dev.polymorph.ui.PMLoadStatus
import dev.polymorph.ui.PMMeter
import dev.polymorph.ui.PMProgress
import dev.polymorph.ui.PMSpaceStep
import dev.polymorph.ui.PMStack
import dev.polymorph.ui.PMStatProps
import dev.polymorph.ui.PMText
import dev.polymorph.ui.PMTextSize
import dev.polymorph.ui.PMTextTone
import dev.polymorph.ui.PMTimeline
import dev.polymorph.ui.PMTimelineEvent
import dev.polymorph.ui.PMTimelineTone

/** How many of the newest pictures the carousel holds. */
private const val RECENT = 8

@Composable
fun HomeRoute(app: Fernlight) {
    val state by app.studio.state.collectAsState()
    val refreshing by app.refreshing.collectAsState()
    val shown by app.activityShown.collectAsState()
    val empty = heldEmpty(app)
    val status = loadStatus(app, "home")
    val me = state.person(state.me)
    // Under the launch's empty hold the studio reads as a new one: no pictures, albums or episodes.
    val live = if (empty) emptyList() else state.pictures.filterNot { it.deleted }
    val albums = if (empty) 0 else state.albums.size
    val episodes = if (empty) emptyList() else state.episodes
    val published = episodes.filter { it.state == EpisodeState.Published }
    val works = episodes.filter { it.state != EpisodeState.Published }.sortedBy { it.number }
    val scheduled = works.count { it.state == EpisodeState.Scheduled }
    val next = Episodes.nextRelease(episodes, app.now)
    PMDashboard(
        loadStatus = status,
        onRetry = { app.loads.retry("home") },
        title = Words.Home.title(me?.name?.substringBefore(' ') ?: ""),
        description = Words.Home.DESCRIPTION,
        onRefresh = app::refresh,
        refreshing = refreshing,
        actions = {
            PMButton(label = Words.Home.ADD, icon = PMIconRole.Upload, appearance = PMButtonAppearance.SolidAccent, onClick = { app.router.show(Tab.Library, Destination.Add()) })
            PMButton(label = Words.Home.NEW_EPISODE, icon = PMIconRole.Add, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.show(Tab.Episodes, Destination.NewEpisode) })
        },
        stats = listOf(
            PMStatProps(label = Words.Home.PICTURES, value = Words.number(live.size), icon = PMIconRole.Folder, description = Words.Home.picturesAbout(live.count { it.starred })),
            PMStatProps(label = Words.Home.ALBUMS, value = Words.number(albums), icon = PMIconRole.Archive, description = Words.Home.albumsAbout(live.count { it.albumId == null })),
            PMStatProps(label = Words.Home.PUBLISHED, value = Words.number(published.size), icon = PMIconRole.Volume, description = Words.Home.publishedAbout(Words.number(published.sumOf { it.plays }))),
            PMStatProps(label = Words.Home.WORKS, value = Words.number(works.size), icon = PMIconRole.Edit, description = Words.Home.worksAbout(scheduled)),
        ),
        primary = {
            PMStack(gap = PMSpaceStep.S5) {
                Recent(app, live.sortedByDescending { it.addedAt }.take(RECENT))
                NextOut(app, next)
                InTheWorks(app, works)
                Activity(app, state, if (empty) emptyList() else state.activity, shown)
            }
        },
        secondary = {
            PMStack(gap = PMSpaceStep.S5) {
                Storage(app, state)
                Team(state)
            }
        },
    )
}

@Composable
private fun Recent(app: Fernlight, pictures: List<Picture>) {
    PMCard(title = Words.Home.RECENT) {
        if (pictures.isEmpty()) {
            PMStack(gap = PMSpaceStep.S3) {
                PMText(Words.Home.RECENT_EMPTY, tone = PMTextTone.Secondary)
                PMButton(label = Words.Home.ADD, icon = PMIconRole.Upload, appearance = PMButtonAppearance.OutlineNeutral, onClick = { app.router.show(Tab.Library, Destination.Add()) })
            }
        } else {
            PMStack(gap = PMSpaceStep.S3) {
                PMCarousel(
                    slides = pictures.map { picture ->
                        PMCarouselSlide(id = picture.id, label = picture.name) {
                            PMStack(gap = PMSpaceStep.S2) {
                                PMImage(
                                    src = Pictures.src(picture, full = true),
                                    alt = picture.alt,
                                    aspectRatio = 3.0 / 2.0,
                                    fit = PMImageFit.Cover,
                                    onClick = { app.router.show(Tab.Library, Destination.Photo(picture.id)) },
                                )
                                PMText("${picture.name} · ${Dates.ago(picture.addedAt, app.now)}", size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                            }
                        }
                    },
                    label = Words.Home.RECENT_LABEL,
                    previousLabel = Words.Home.RECENT_PREVIOUS,
                    nextLabel = Words.Home.RECENT_NEXT,
                )
                PMButton(label = Words.Home.RECENT_ALL, appearance = PMButtonAppearance.GhostAccent, trailingIcon = PMIconRole.Forward, onClick = { app.router.select(Tab.Library) })
            }
        }
    }
}

@Composable
private fun NextOut(app: Fernlight, next: Episode?) {
    val at = next?.publishAt
    PMCard(title = Words.Home.NEXT) {
        if (next == null || at == null) {
            PMStack(gap = PMSpaceStep.S3) {
                PMText(Words.Home.NONE_SCHEDULED, tone = PMTextTone.Secondary)
                PMButton(label = Words.Home.SEE_DRAFTS, appearance = PMButtonAppearance.OutlineNeutral, onClick = {
                    app.episodesFilter.value = EpisodeState.Draft.id
                    app.router.select(Tab.Episodes)
                })
            }
        } else {
            PMStack(gap = PMSpaceStep.S3) {
                PMHeading("${next.number}. ${next.title}", level = PMHeadingLevel.Level3, size = PMHeadingSize.Md)
                PMText(Words.Home.goesOut(Dates.moment(at)), size = PMTextSize.Sm, tone = PMTextTone.Secondary)
                PMCountdown(until = at.toString(), label = Words.Home.COUNTDOWN, largestUnit = PMCountdownLargestUnit.Day)
                PMButton(label = Words.Home.OPEN_EPISODE, appearance = PMButtonAppearance.OutlineNeutral, trailingIcon = PMIconRole.Forward, onClick = {
                    app.router.show(Tab.Episodes, Destination.EpisodeView(next.id))
                })
            }
        }
    }
}

@Composable
private fun InTheWorks(app: Fernlight, works: List<Episode>) {
    PMCard(title = Words.Home.WORKS) {
        if (works.isEmpty()) {
            PMText(Words.Home.ALL_OUT, tone = PMTextTone.Secondary)
        } else {
            PMList(label = Words.Home.WORKS_LABEL) {
                works.forEach { episode ->
                    PMListItem(
                        title = "${episode.number}. ${episode.title.ifBlank { Words.Episode.number(episode.number) }}",
                        description = Words.Episodes.STATE.getValue(episode.state),
                        meta = "${Episodes.progressOf(episode)}%",
                        onSelect = { app.router.show(Tab.Episodes, Destination.EpisodeView(episode.id)) },
                        trailing = { PMProgress(value = Episodes.progressOf(episode).toDouble(), label = Words.Home.ready(episode.title), size = PMControlSize.Sm) },
                    )
                }
            }
        }
    }
}

@Composable
private fun Activity(app: Fernlight, state: StudioState, all: List<Activity>, shown: Int) {
    PMCard(title = Words.Home.ACTIVITY) {
        if (all.isEmpty()) {
            PMEmptyState(title = Words.Home.ACTIVITY, description = Words.Home.ACTIVITY_EMPTY, icon = PMIconRole.Time)
        } else {
            PMStack(gap = PMSpaceStep.S4) {
                PMTimeline(
                    events = all.take(shown).map { act ->
                        PMTimelineEvent(
                            title = Words.Home.line(state.nameOf(act.by), act.verb, act.subject),
                            time = Dates.ago(act.at, app.now),
                            icon = iconOf(act.verb),
                            tone = toneOf(act.verb),
                            href = act.href?.takeIf { reachable(state, it) },
                        )
                    },
                    label = Words.Home.ACTIVITY_LABEL,
                    onNavigate = { href -> app.router.follow(href) },
                )
                PMCursorPagination(
                    hasPrevious = false,
                    hasNext = shown < all.size,
                    onNext = { app.activityShown.value = shown + Fernlight.ACTIVITY_PAGE },
                    label = Words.Home.ACTIVITY_PAGES,
                    messages = PMCursorPaginationMessages(previous = Words.Home.ACTIVITY_PREVIOUS, next = Words.Home.ACTIVITY_NEXT, more = Words.Home.ACTIVITY_MORE, end = Words.Home.ACTIVITY_END),
                    mode = dev.polymorph.ui.PMCursorPaginationMode.Append,
                )
            }
        }
    }
}

/** Whether an address in the activity still leads somewhere: the record it names is in the studio. */
private fun reachable(state: StudioState, href: String): Boolean {
    val parts = href.split('/').filter { it.isNotEmpty() }
    return when (parts.getOrNull(0)) {
        "photos" -> state.picture(parts.getOrNull(1)) != null
        "albums" -> parts.size == 1 || state.album(parts.getOrNull(1)) != null
        "episodes" -> parts.size == 1 || state.episode(parts.getOrNull(1)) != null
        else -> true
    }
}

private fun iconOf(verb: Verb): PMIconRole = when (verb) {
    Verb.Added -> PMIconRole.Upload
    Verb.Edited -> PMIconRole.Edit
    Verb.Deleted -> PMIconRole.Delete
    Verb.Restored -> PMIconRole.Undo
    Verb.Starred -> PMIconRole.Favorite
    Verb.Moved -> PMIconRole.Folder
    Verb.Album -> PMIconRole.Archive
    Verb.Published -> PMIconRole.Send
    Verb.Scheduled -> PMIconRole.Calendar
    Verb.Drafted -> PMIconRole.Document
    Verb.Recorded -> PMIconRole.Record
    Verb.Episode -> PMIconRole.Add
}

private fun toneOf(verb: Verb): PMTimelineTone = when (verb) {
    Verb.Published -> PMTimelineTone.Success
    Verb.Deleted -> PMTimelineTone.Danger
    Verb.Scheduled -> PMTimelineTone.Info
    else -> PMTimelineTone.Neutral
}

@Composable
private fun Storage(app: Fernlight, state: StudioState) {
    val stored = Library.storedBytes(state)
    PMCard(title = Words.Home.STORAGE) {
        PMStack(gap = PMSpaceStep.S3) {
            PMMeter(
                label = Words.Home.STORAGE_LABEL,
                value = stored / 1_000_000.0,
                max = STORAGE_ROOM_MB,
                warning = 35.0,
                danger = 45.0,
                valueText = Words.Home.storageValue(Words.size(stored), "${STORAGE_ROOM_MB.toInt()} MB"),
            )
            PMText(Words.Home.STORAGE_ABOUT, size = PMTextSize.Sm, tone = PMTextTone.Secondary)
            PMButton(label = Words.Home.MANAGE, appearance = PMButtonAppearance.GhostAccent, trailingIcon = PMIconRole.Forward, onClick = { app.router.select(Tab.Settings) })
        }
    }
}

@Composable
private fun Team(state: StudioState) {
    PMCard(title = Words.Home.TEAM) {
        PMList(label = Words.Home.TEAM) {
            state.people.forEach { person ->
                PMListItem(
                    title = person.name,
                    description = person.role,
                    meta = if (person.id == state.me) Words.Home.YOU else null,
                    leading = { PMAvatar(name = person.name, size = PMControlSize.Sm) },
                )
            }
        }
    }
}

