// A person's profile, the archive and help. The profile is a Dashboard of
// what the person wrote, with their pages and their recent activity in Tabs;
// the archive is a ListPage whose rows restore or delete; help is a
// DetailPage of questions in an Accordion and the three marks worth knowing.

import PolymorphUI
import SwiftUI

// MARK: - A person

struct PersonScreen: View {
  @Environment(AppModel.self) private var app
  let id: String
  @State private var tab = "pages"

  var body: some View {
    Group {
      if let person = app.person(id) {
        screen(person)
      } else {
        PMDetailPage(loadStatus: .ready, title: Words.People.missingTitle) {
          PMEmptyState(
            title: Words.People.missingTitle, icon: .user, description: Words.People.missingBody)
        }
      }
    }
    .task(id: id) { await app.visit("person") }
  }

  private func screen(_ person: Person) -> some View {
    let pages = app.live.filter { Search.contributors($0).contains(person.id) }
      .sorted { $0.updatedAt > $1.updatedAt }
    let edits = app.live.flatMap(\.versions).filter { $0.by == person.id }.count
    let comments = app.threads.flatMap(\.comments).filter { $0.by == person.id }.count
    let events = app.events.filter { $0.by == person.id }.prefix(12)
    return PMDashboard(
      loadStatus: app.shown("person", .ready),
      onRetry: { app.retry() },
      title: person.name,
      primary: {
        PMStack(gap: .s5) {
          PMInline(gap: .s4, align: .center) {
            PMAvatar(name: person.name, size: .lg)
            PMStack(gap: .s1) {
              PMText("\(person.role), \(person.team)")
              PMText(person.place, size: .sm, tone: .secondary)
            }
          }
          PMText(person.bio, tone: .secondary)
          PMDescriptionList(items: [
            fact(Words.People.role, person.role),
            fact(Words.People.teamFact, person.team),
            fact(Words.People.place, person.place),
            fact(Words.People.joined, app.clock.dayText(person.joined)),
          ])
          if person.id == app.meId {
            PMInline(gap: .s2, wrap: true) {
              PMBadge(Words.People.you, variant: .soft, tone: .accent)
              PMButton(
                label: Words.People.settings, appearance: .outlineNeutral, size: .sm,
                icon: .settings, onClick: { app.router.open(.settings) })
            }
          } else {
            PMInline {
              PMButton(
                label: Words.People.searchTheirs, appearance: .outlineNeutral, size: .sm,
                icon: .search,
                onClick: {
                  app.search = Query(authorId: person.id)
                  app.searchPage = 1
                  app.router.show(.search)
                })
            }
          }
          PMTabs(
            tabs: [
              PMTabDescriptor(value: "pages", label: Words.People.pagesTab, count: Double(pages.count)),
              PMTabDescriptor(value: "activity", label: Words.People.activityTab),
            ], value: tab, onChange: { tab = $0 }
          ) {
            PMTabs.Content(value: "pages") {
              if pages.isEmpty {
                PMEmptyState(
                  title: Words.People.noPagesTitle, icon: .document,
                  description: Words.People.noPagesBody(person.firstName))
              } else {
                PMList(label: Words.People.pagesLabel(person.firstName)) {
                  ForEach(pages) { page in
                    PMList.Item(
                      title: page.title, description: app.space(page.spaceId)?.name,
                      meta: app.clock.ago(page.updatedAt),
                      onSelect: { app.router.open(.page(page.id)) })
                  }
                }
              }
            }
            PMTabs.Content(value: "activity") {
              if events.isEmpty {
                PMText(Words.People.noActivity, tone: .secondary)
              } else {
                PMList(label: Words.People.activityLabel(person.firstName)) {
                  ForEach(Array(events)) { event in
                    PMList.Item(
                      title: app.page(event.pageId)?.title ?? "",
                      description: app.eventLine(event), meta: app.clock.ago(event.at),
                      onSelect: { app.router.open(.page(event.pageId)) })
                  }
                }
              }
            }
          }
        }
      },
      stats: [
        PMStatProps(label: Words.People.statPages, value: String(pages.count), numeric: true),
        PMStatProps(label: Words.People.statEdits, value: String(edits), numeric: true),
        PMStatProps(label: Words.People.statComments, value: String(comments), numeric: true),
      ])
  }
}

// MARK: - The archive

struct ArchiveScreen: View {
  @Environment(AppModel.self) private var app
  @State private var deleting: String?

  var body: some View {
    let pages = app.forced == .empty ? [] : app.archived
    PMListPage(
      loadStatus: app.shown("archive", pages.isEmpty ? .empty : .ready),
      onRetry: { app.retry() },
      title: Words.Archive.title,
      emptyState: PMEmptyStateProps(
        title: Words.Archive.emptyTitle, icon: .archive, description: Words.Archive.emptyBody),
      description: Words.Archive.description
    ) {
      PMList(label: Words.Archive.label) {
        ForEach(pages) { page in
          PMList.Item(
            title: page.title,
            description: Words.Archive.line(
              app.space(page.spaceId)?.name ?? "", app.clock.dayText(page.archivedAt ?? Date())),
            onSelect: { app.router.open(.page(page.id)) },
            trailing: {
              PMMenu(
                trigger: {
                  PMButton(
                    label: Words.Archive.actions(page.title), appearance: .ghostNeutral, size: .sm,
                    icon: .overflow, iconOnly: true)
                },
                items: [
                  .item(
                    PMMenuItemEntry(
                      label: Words.Archive.restore, icon: .undo,
                      onSelect: { app.unarchive(page.id) })),
                  .item(
                    PMMenuItemEntry(
                      label: Words.Archive.remove, icon: .delete, tone: .danger,
                      onSelect: { deleting = page.id })),
                ])
            })
        }
      }
      PMConfirmDialog(
        title: Words.Page.deleteTitle(app.page(deleting)?.title ?? ""),
        confirmLabel: Words.Page.deleteConfirm,
        onConfirm: {
          if let deleting { app.delete(deleting) }
          deleting = nil
        }, description: Words.Page.deleteBody, tone: .danger, cancelLabel: Words.Page.deleteCancel,
        open: deleting != nil, onOpenChange: { if !$0 { deleting = nil } })
    }
    .task { await app.visit("archive") }
  }
}

// MARK: - Help

struct HelpScreen: View {
  @Environment(AppModel.self) private var app

  var body: some View {
    PMDetailPage(loadStatus: .ready, title: Words.Help.title) {
      PMStack(gap: .s8) {
        PMText(Words.Help.description, tone: .secondary)
        PMStack(gap: .s3) {
          PMHeading(Words.Help.questions, level: .level2, size: .md)
          PMAccordion(
            items: Words.Help.items.map { item in
              PMAccordionItem(value: item.0, label: item.1, content: PMContent(PMText(item.2)))
            })
        }
        PMStack(gap: .s4) {
          PMHeading(Words.Help.writing, level: .level2, size: .md)
          PMText(Words.Help.writingIntro, tone: .secondary)
          PMStack(gap: .s2) {
            PMHeading(Words.Help.tableTitle, level: .level3, size: .md)
            PMText(Words.Help.tableBody)
            PMCodeBlock(
              Words.Help.tableExample, label: Words.Help.tableLabel, copyable: true,
              copyLabel: Words.Help.copy, copiedLabel: Words.Help.copied)
          }
          PMStack(gap: .s2) {
            PMHeading(Words.Help.calloutTitle, level: .level3, size: .md)
            PMText(Words.Help.calloutBody)
            PMAlert(Words.Help.calloutExample, tone: .success, title: Words.callouts["Tip"])
          }
          PMStack(gap: .s2) {
            PMHeading(Words.Help.citeTitle, level: .level3, size: .md)
            PMText(Words.Help.citeBody)
          }
        }
        PMStack(gap: .s3) {
          PMHeading(Words.Help.demo, level: .level2, size: .md)
          PMText(Words.Help.demoBody)
          PMInline {
            PMButton(
              label: Words.Help.demoAction, appearance: .outlineNeutral, icon: .settings,
              onClick: { app.router.open(.settings) })
          }
        }
      }
    }
  }
}
