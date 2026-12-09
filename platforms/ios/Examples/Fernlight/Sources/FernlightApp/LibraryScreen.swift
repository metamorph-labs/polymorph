// The library: every picture, as cards, behind a FilterBar that searches by
// name, tag or description, shows all, starred or recently deleted pictures,
// narrows by album and tags, and sorts. A card opens its picture; its overflow
// Menu and its long press hold the same acts; "Select" turns on ticking for
// the acts on many. The Lightbox opens over every picture the filter holds.

import PolymorphUI
import SwiftUI

struct LibraryScreen: View {
  @Environment(AppModel.self) private var app
  @State private var refresh = false
  @State private var selecting = false
  @State private var selection: Set<String> = []
  @State private var acting: Acting?
  @State private var large = false
  @State private var largeIndex = 0.0

  var body: some View {
    @Bindable var model = app
    let words = Words.Library.self
    let query = app.query
    let held = app.forced == .empty ? [] : app.pictures
    let found = Library.find(held, query)
    let page = Library.page(found, app.libraryPage, size: app.prefs.pageSize)
    let liveCount = held.filter { !$0.isDeleted }.count
    PMListPage(
      loadStatus: app.shown("library", found.isEmpty ? .empty : .ready),
      onRetry: { app.retry() },
      title: words.title,
      emptyState: emptyState(held: held),
      description: words.description(liveCount, app.albums.count),
      actions: {
        PMInline(gap: .s3, wrap: true) {
          PMButton(
            label: words.add, icon: .upload, onClick: { app.router.sheet = .add(album: nil) })
          if !found.isEmpty {
            PMButton(
              label: selecting ? words.done : words.select, appearance: .outlineNeutral,
              icon: selecting ? .confirm : .success,
              onClick: {
                selecting.toggle()
                selection = []
              }, pressed: selecting)
          }
        }
      },
      onRefresh: { refreshing($refresh, app) },
      refreshing: refresh,
      summary: {
        if selecting && !found.isEmpty { bulk(page.items, view: query.view) }
      },
      filters: { filters(held: held, found: found) },
      body: .bare
    ) {
      PMStack(gap: .s5) {
        PMGrid(columns: .columns3, gap: .s4) {
          ForEach(Array(page.items.enumerated()), id: \.element.id) { index, picture in
            card(picture, index: (page.page - 1) * app.prefs.pageSize + index)
          }
        }
        if page.count > 1 {
          PMPagination(
            page: Double(page.page), pageCount: Double(page.count),
            onPageChange: { app.libraryPage = Int($0) }, label: words.pages,
            messages: PMPaginationMessages(
              previous: words.previousPage, next: words.nextPage, page: { words.page(Int($0)) }))
        }
        ActingDialogs(acting: $acting, done: { selection = [] })
        PMLightbox(
          images: found.filter { !$0.isLost }.map {
            PMLightboxImage(src: app.src($0), alt: $0.alt.isEmpty ? $0.name : $0.alt)
          },
          label: words.lightbox, index: largeIndex, onIndexChange: { largeIndex = $0 },
          open: large, onOpenChange: { large = $0 },
          messages: PMLightboxMessages(
            close: words.close, previous: words.previous, next: words.next,
            position: { words.position(Int($0), Int($1)) }))
      }
    }
    .task { await app.visit("library") }
  }

  // MARK: Parts

  private func filters(held: [Picture], found: [Picture]) -> some View {
    let words = Words.Library.self
    let query = app.query
    let total = held.filter { query.view == .deleted ? $0.isDeleted : !$0.isDeleted }.count
    return PMFilterBar(
      isFiltered: query.isNarrowed,
      onClear: clear,
      search: {
        PMSearchInput(
          value: query.text, onChange: { text in change { $0.text = text } },
          placeholder: words.search, ariaLabel: words.searchLabel)
      },
      resultCount: PMFilterResultCount(shown: Double(found.count), total: Double(total)),
      fold: .narrow,
      messages: PMFilterBarMessages(
        clear: words.Empty.clear, resultCount: { words.results(Int($0.shown)) },
        filters: words.filters)
    ) {
      PMSegmentedControl(
        options: LibraryView.allCases.map {
          PMSegmentedControlOption(value: $0.rawValue, label: words.views[$0] ?? $0.rawValue)
        },
        label: words.viewLabel, value: query.view.rawValue,
        onChange: { value in
          change { $0.view = LibraryView(rawValue: value) ?? .all }
          selection = []
        })
      PMSelect(
        options: [option(Query.unsorted, words.noAlbum)]
          + app.albums.map { option($0.id, $0.name) },
        emptyOption: words.anyAlbum, value: query.album,
        onChange: { value in change { $0.album = value } }, ariaLabel: words.album)
      PMMultiSelect(
        options: Library.tags(held).map {
          PMMultiSelectOption(value: $0.tag, label: $0.tag, description: words.results($0.count))
        },
        value: query.tags, onChange: { tags in change { $0.tags = tags } },
        emptyMessage: words.noTag, placeholder: words.anyTag, ariaLabel: words.tags)
      PMSelect(
        options: LibrarySort.allCases.map { option($0.rawValue, words.sorts[$0] ?? $0.rawValue) },
        value: query.sort.rawValue,
        onChange: { value in
          change { $0.sort = value.flatMap(LibrarySort.init(rawValue:)) ?? .newest }
        },
        ariaLabel: words.sort)
    }
  }

  /// The acts on the pictures ticked, over the cards while selecting.
  private func bulk(_ shown: [Picture], view: LibraryView) -> some View {
    let words = Words.Library.self
    let ids = Array(selection)
    let none = ids.isEmpty
    let allStarred = !none && ids.allSatisfy { app.picture($0)?.starred == true }
    let pageIds = Set(shown.map(\.id))
    let pageState: PMCheckedState =
      pageIds.isSubset(of: selection)
      ? .checked : pageIds.isDisjoint(with: selection) ? .unchecked : .indeterminate
    return PMStack(gap: .s3) {
      PMInline(gap: .s3, align: .center, justify: .between, wrap: true) {
        PMCheckbox(
          label: words.selectPage, checked: pageState,
          onCheckedChange: { next in
            if next == .checked {
              selection.formUnion(pageIds)
            } else {
              selection.subtract(pageIds)
            }
          })
        PMText(words.selected(ids.count), size: .sm, tone: .secondary)
      }
      PMInline(gap: .s2, wrap: true) {
        if view == .deleted {
          PMButton(
            label: words.restore, appearance: .outlineNeutral, size: .sm, icon: .undo,
            disabled: none,
            onClick: {
              app.restore(ids)
              selection = []
            })
          PMButton(
            label: words.purge, appearance: .outlineDanger, size: .sm, icon: .delete,
            disabled: none, onClick: { acting = .purge(ids) })
        } else {
          PMButton(
            label: allStarred ? words.unstar : words.star, appearance: .outlineNeutral, size: .sm,
            icon: .favorite, disabled: none, onClick: { app.star(ids, !allStarred) })
          PMButton(
            label: words.move, appearance: .outlineNeutral, size: .sm, icon: .folder,
            disabled: none, onClick: { acting = .move(ids) })
          PMButton(
            label: words.tag, appearance: .outlineNeutral, size: .sm, icon: .tag, disabled: none,
            onClick: { acting = .tag(ids) })
          PMButton(
            label: words.delete, appearance: .outlineDanger, size: .sm, icon: .delete,
            disabled: none,
            onClick: {
              if app.prefs.confirmDelete {
                acting = .trash(ids)
              } else {
                app.trash(ids)
                selection = []
              }
            })
        }
      }
    }
  }

  private func card(_ picture: Picture, index: Int) -> some View {
    PictureCard(
      picture: picture, selecting: selecting, selected: selection.contains(picture.id),
      onSelectedChange: { on in
        if on { selection.insert(picture.id) } else { selection.remove(picture.id) }
      },
      entries: app.entries(
        for: picture, acting: $acting,
        large: {
          let shown = app.found.filter { !$0.isLost }
          largeIndex = Double(shown.firstIndex { $0.id == picture.id } ?? 0)
          large = true
        }))
  }

  private func emptyState(held: [Picture]) -> PMEmptyStateProps {
    let words = Words.Library.Empty.self
    if held.filter({ !$0.isDeleted }).isEmpty && app.query.view != .deleted && !app.query.isNarrowed
    {
      return PMEmptyStateProps(
        title: words.libraryTitle, icon: .upload, description: words.libraryBody,
        action: AnyView(
          PMButton(
            label: Words.Library.add, appearance: .softAccent, icon: .upload,
            onClick: { app.router.sheet = .add(album: nil) })))
    }
    if app.query.isNarrowed {
      return PMEmptyStateProps(
        title: words.noneTitle, icon: .search, description: words.noneBody,
        action: AnyView(PMButton(label: words.clear, appearance: .softAccent, onClick: clear)))
    }
    let all = AnyView(
      PMButton(
        label: words.showAll, appearance: .softAccent, onClick: { change { $0.view = .all } }))
    return app.query.view == .starred
      ? PMEmptyStateProps(
        title: words.starredTitle, icon: .favorite, description: words.starredBody, action: all)
      : PMEmptyStateProps(
        title: words.deletedTitle, icon: .delete, description: words.deletedBody, action: all)
  }

  /// A change to the query starts again from its first page.
  private func change(_ edit: (inout Query) -> Void) {
    edit(&app.query)
    app.libraryPage = 1
  }

  private func clear() {
    change { query in
      query.text = ""
      query.album = nil
      query.tags = []
    }
  }
}

/// One picture as a card: the picture, its name and what is true of it, the
/// overflow Menu, and while selecting a Checkbox. A press opens the picture;
/// a long press opens the same acts as the Menu.
struct PictureCard: View {
  @Environment(AppModel.self) private var app
  let picture: Picture
  var selecting = false
  var selected = false
  var onSelectedChange: (Bool) -> Void = { _ in }
  let entries: [PMMenuEntry]

  var body: some View {
    let words = Words.Library.self
    PMContextMenu(entries: entries) {
      // No `href`: a linked card's link covers its trailing part, and the Menu and the Checkbox
      // must take their own presses. The picture and the name open it, as on the web.
      PMCard(media: { picturePart }) { body(words) }
    }
  }

  private var picturePart: some View {
    let open: (() -> Void)? = picture.isDeleted ? nil : press
    return PMImage(
      src: app.src(picture), alt: picture.alt, aspectRatio: 4.0 / 3, fit: .cover, onClick: open)
  }

  private func body(_ words: Words.Library.Type) -> some View {
    PMStack(gap: .s2) {
      PMInline(gap: .s2, align: .center, justify: .between) {
        PMInline(gap: .s2, align: .center) {
          if selecting {
            PMCheckbox(
              checked: selected ? .checked : .unchecked,
              onCheckedChange: { onSelectedChange($0 == .checked) },
              ariaLabel: words.selectOne(picture.name))
          }
          if picture.isDeleted {
            PMText(picture.name)
          } else {
            PMLink(
              picture.name, href: "/photos/\(picture.id)", onNavigate: { _ in press() },
              variant: .standalone)
          }
        }
        PMMenu(
          trigger: {
            PMButton(
              label: words.more(picture.name), appearance: .ghostNeutral, size: .sm,
              icon: .overflow, iconOnly: true)
          }, items: entries)
      }
      PMText(meta, size: .sm, tone: .secondary)
      if !badges.isEmpty {
        PMInline(gap: .s2, wrap: true) {
          ForEach(badges, id: \.0) { badge in
            PMBadge(badge.0, tone: badge.1, icon: badge.2)
          }
        }
      }
    }
  }

  /// Opens the picture, or while selecting adds it to the selection or takes it out.
  private func press() {
    if selecting { onSelectedChange(!selected) } else { app.router.open(.photo(picture.id)) }
  }

  /// The card's line: its album and when it was added.
  private var meta: String {
    let album = app.album(picture.albumId)?.name ?? Words.Library.noAlbum
    return "\(album) · \(Format.day(picture.addedAt))"
  }

  private var badges: [(String, PMBadgeTone, PMIconRole?)] {
    let words = Words.Library.self
    var out: [(String, PMBadgeTone, PMIconRole?)] = []
    if picture.isDeleted { out.append((words.deleted, .danger, .delete)) }
    if picture.isLost { out.append((words.missing, .warning, .warning)) }
    if picture.starred { out.append((words.starred, .accent, .favorite)) }
    if picture.versions.count > 1 {
      out.append((words.versions(picture.versions.count), .neutral, nil))
    }
    return out
  }
}
