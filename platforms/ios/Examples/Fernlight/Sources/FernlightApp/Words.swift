// Every word Fernlight shows that is not in a screen spec. They are the web
// app's (`apps/fernlight/src/words/`), with "this browser" read as "this phone"
// and the words for a keyboard, a disk and an address left out, because a
// phone has none of them.

import Foundation

enum Words {
  static let product = "Fernlight"
  static let team = "Saltmarsh Collective"
  static let someone = "Someone who left"
  static let failure = "The studio could not be reached. Nothing you changed is lost."
  static let retry = "Try again"

  enum Tabs {
    static let home = "Home"
    static let library = "Library"
    static let albums = "Albums"
    static let episodes = "Episodes"
    static let settings = "Settings"
  }

  enum SignIn {
    static let artAlt = "A cove seen from the coast path, with kelp dark under clear water"
    static let about: [String: String] = [
      "mara": "Producer. Schedules the show and tidies the library.",
      "jun": "Host. Records takes and writes the show notes.",
      "tessa": "Photographer. Adds most of the pictures.",
      "dev": "Sound editor. Trims takes and sets the chapters.",
      "wren": "Designer. Crops covers and keeps the albums.",
    ]
    static let signedOut = "Signed out. See you at the next tide."
  }

  enum Toasts {
    static let undo = "Undo"
    static let undone = "Put back as it was."
  }

  enum Missing {
    static let title = "There is nothing here"
    static let body = "The picture, album or episode may have been deleted for good."
    static let action = "Go to the studio"
  }

  // MARK: Home

  enum Home {
    static func title(_ name: String) -> String { "Hello, \(name)" }
    static let description =
      "What is in the library, what the show is doing, and what the team did lately."
    static let add = "Add pictures"
    static let newEpisode = "New episode"
    static let pictures = "Pictures"
    static func picturesAbout(_ starred: Int) -> String { "\(starred) starred" }
    static let albums = "Albums"
    static func albumsAbout(_ loose: Int) -> String {
      loose == 0 ? "Every picture is in one" : "\(loose) pictures in none"
    }
    static let published = "Episodes out"
    static func publishedAbout(_ plays: String) -> String { "\(plays) plays" }
    static let works = "In the works"
    static func worksAbout(_ scheduled: Int) -> String {
      scheduled == 0 ? "Nothing scheduled" : "\(scheduled) scheduled"
    }
    static let recent = "Added lately"
    static let recentLabel = "The newest pictures"
    static let newer = "Newer picture"
    static let older = "Older picture"
    static func open(_ name: String) -> String { "Open \(name)" }
    static let recentEmptyTitle = "The library is empty"
    static let recentEmptyBody = "Add a few pictures and the newest appear here."
    static let allPictures = "Open the library"
    static let next = "Next out"
    static let countdown = "Time until the next episode goes out"
    static func goesOut(_ when: String) -> String { "Goes out \(when)" }
    static let openEpisode = "Open the episode"
    static let noneScheduled = "Nothing is scheduled."
    static let seeDrafts = "See the drafts"
    static let worksLabel = "Episodes that are not out yet"
    static func ready(_ title: String) -> String { "Production checklist for \(title)" }
    static let allOut = "Every episode is out."
    static let storage = "This phone"
    static let storageLabel = "Room used by added files"
    static func storageValue(_ held: String, _ room: String) -> String { "\(held) of \(room)" }
    static let storageAbout =
      "Pictures you add, edits you save and takes you record are kept on this phone only."
    static let manage = "Manage the data"
    static let activity = "Lately in the studio"
    static let activityLabel = "What the team did, newest first"
    static let earlier = "Show earlier"
    static let activityEmptyTitle = "Nothing has happened yet"
    static let activityEmptyBody = "What the team adds, edits and publishes is listed here."
    static let verbs: [Verb: String] = [
      .added: "added", .edited: "edited", .deleted: "deleted", .restored: "restored",
      .starred: "starred", .moved: "moved", .album: "made the album", .published: "published",
      .scheduled: "scheduled", .drafted: "moved back to draft", .recorded: "recorded a take for",
      .episode: "started the episode",
    ]
    static func line(_ who: String, _ verb: String, _ subject: String) -> String {
      "\(who) \(verb) \(subject)"
    }
    static let emptyTitle = "A new studio"
    static let emptyBody = "Nothing is in the library or the show yet. Add pictures to begin."
  }

  // MARK: Library

  enum Library {
    static let title = "Library"
    static func description(_ live: Int, _ albums: Int) -> String {
      "\(live) pictures in \(albums) albums. Everything the studio has shot, drawn or scanned."
    }
    static let add = "Add pictures"
    static let search = "Search by name, tag or what is in the picture"
    static let searchLabel = "Search the library"
    static let viewLabel = "Show"
    static let views: [LibraryView: String] = [
      .all: "All", .starred: "Starred", .deleted: "Deleted",
    ]
    static let album = "Album"
    static let anyAlbum = "Every album"
    static let noAlbum = "No album"
    static let tags = "Tags"
    static let anyTag = "Any tag"
    static let noTag = "No tag matches that."
    static let sort = "Sort"
    static let filters = "Filters"
    static let sorts: [LibrarySort: String] = [
      .newest: "Newest first", .oldest: "Oldest first", .name: "Name, A to Z",
      .largest: "Largest first",
    ]
    static func results(_ count: Int) -> String { count == 1 ? "1 picture" : "\(count) pictures" }
    static let select = "Select"
    static let done = "Done"
    static func selectOne(_ name: String) -> String { "Select \(name)" }
    static let selectPage = "Select every picture on this page"
    static func selected(_ count: Int) -> String {
      count == 1 ? "1 picture selected" : "\(count) pictures selected"
    }
    static let clearSelection = "Clear the selection"
    static let star = "Star"
    static let unstar = "Unstar"
    static let move = "Move"
    static let tag = "Tag"
    static let delete = "Delete"
    static let restore = "Restore"
    static let purge = "Delete for good"
    static func more(_ name: String) -> String { "More for \(name)" }
    static let starred = "Starred"
    static func versions(_ count: Int) -> String { "\(count) versions" }
    static let missing = "File missing"
    static let deleted = "Deleted"
    static let open = "Open"
    static let large = "See it large"
    static let edit = "Edit"
    static let moveTo = "Move to an album"
    static let editTags = "Edit tags"
    static let cover = "Use as the album cover"
    static let lightbox = "Pictures, large"
    static let close = "Close"
    static let previous = "Previous picture"
    static let next = "Next picture"
    static func position(_ position: Int, _ count: Int) -> String { "\(position) of \(count)" }
    static let pages = "Pages of the library"
    static let previousPage = "Previous page"
    static let nextPage = "Next page"
    static func page(_ page: Int) -> String { "Page \(page)" }
    enum Empty {
      static let noneTitle = "No picture matches"
      static let noneBody =
        "Try fewer words, another album, or clear the filters to see everything."
      static let clear = "Clear filters"
      static let starredTitle = "Nothing starred yet"
      static let starredBody = "Star the pictures you reach for most and they collect here."
      static let showAll = "Show all pictures"
      static let deletedTitle = "Nothing was deleted lately"
      static let deletedBody =
        "Pictures you delete wait here until you delete them for good or restore them."
      static let libraryTitle = "The library is empty"
      static let libraryBody =
        "Add some pictures from your phone to get started. They stay on this phone."
    }
    enum Move {
      static func title(_ count: Int) -> String {
        count == 1 ? "Move this picture" : "Move \(count) pictures"
      }
      static let description = "A picture lives in one album, or in none."
      static let field = "Album"
      static let none = "No album"
      static let confirm = "Move"
      static let cancel = "Cancel"
    }
    enum Tag {
      static func titleOne(_ name: String) -> String { "Tags on \(name)" }
      static func titleMany(_ count: Int) -> String { "Add tags to \(count) pictures" }
      static let descriptionOne = "Press Return after each tag. Delete removes the last one."
      static let descriptionMany =
        "These tags are added to every picture you picked. Tags they already have stay."
      static let field = "Tags"
      static let placeholder = "Add a tag"
      static let confirm = "Save tags"
      static let add = "Add tags"
      static let cancel = "Cancel"
      static func remove(_ tag: String) -> String { "Remove the tag \(tag)" }
      static let tooLong = "A tag is 24 letters at most."
    }
    enum Trash {
      static func title(_ count: Int) -> String {
        count == 1 ? "Delete this picture?" : "Delete \(count) pictures?"
      }
      static let description = "It moves to Recently deleted, where you can restore it."
      static let confirm = "Delete"
      static let cancel = "Keep"
    }
    enum Purge {
      static func title(_ count: Int) -> String {
        count == 1 ? "Delete this picture for good?" : "Delete \(count) pictures for good?"
      }
      static let description =
        "Every version goes with it, and an episode that uses it as a cover loses the cover. This cannot be undone."
      static let confirm = "Delete for good"
      static let cancel = "Keep"
    }
    enum Toasts {
      static func starred(_ count: Int) -> String {
        count == 1 ? "Starred." : "\(count) pictures starred."
      }
      static func unstarred(_ count: Int) -> String {
        count == 1 ? "Star removed." : "\(count) stars removed."
      }
      static func moved(_ count: Int, _ album: String) -> String {
        count == 1 ? "Moved to \(album)." : "\(count) pictures moved to \(album)."
      }
      static func unsorted(_ count: Int) -> String {
        count == 1 ? "Taken out of its album." : "\(count) pictures taken out of their albums."
      }
      static func tagged(_ count: Int) -> String {
        count == 1 ? "Tags saved." : "Tags added to \(count) pictures."
      }
      static func trashed(_ count: Int) -> String {
        count == 1 ? "Moved to Recently deleted." : "\(count) pictures moved to Recently deleted."
      }
      static func restored(_ count: Int) -> String {
        count == 1 ? "Picture restored." : "\(count) pictures restored."
      }
      static func purged(_ count: Int) -> String {
        count == 1 ? "Picture deleted for good." : "\(count) pictures deleted for good."
      }
      static func cover(_ album: String) -> String { "Now the cover of \(album)." }
    }
    static func copyColour(_ colour: String) -> String { "Copy \(colour)" }
    static let copied = "Copied"
  }

  // MARK: A picture

  enum Photo {
    static let renameLabel = "Picture name"
    static func renameEdit(_ label: String) -> String { "Rename: \(label)" }
    static let renameSave = "Save the name"
    static func describeEdit(_ label: String) -> String { "Edit: \(label)" }
    static let describeSave = "Save"
    static let cancel = "Cancel"
    static let saved = "Renamed."
    static let restoreIt = "Restore"
    static let purgeIt = "Delete for good"
    static let lostAdd = "Add pictures"
    static let both = "Side by side"
    static let starred = "Starred"
    static func addedOn(_ day: String) -> String { "Added \(day)" }
    static let what = "What changed"
    static func versionLine(_ by: String, _ when: String, _ size: String) -> String {
      "\(by) · \(when) · \(size)"
    }
    static let previous = "Previous picture"
    static let next = "Next picture"
    static let star = "Star"
    static let unstar = "Unstar"
    static let edit = "Edit"
    static let editMenu = "More ways to edit"
    static let square = "Crop to a square"
    static let wide = "Crop to 16:9"
    static let copy = "Edit as a copy"
    static let more = "More"
    static let large = "See it large"
    static func position(_ position: Int, _ count: Int) -> String { "\(position) of \(count)" }
    static let noAlbum = "No album"
    static let added = "Added"
    static let deleted = "Recently deleted"
    static let missing = "File missing"
    static let details = "Details"
    static let versions = "Versions"
    static let describe = "What it shows"
    static let describeHelp = "Read aloud by VoiceOver, and searched by the library."
    static let describePlaceholder = "Describe the picture in a sentence"
    static let described = "Description saved."
    static let tags = "Tags"
    static let tagsHelp = "Press Return after each tag."
    static let tagPlaceholder = "Add a tag"
    static let technical = "Technical details"
    static let file = "File"
    static let fileArt = "A drawing seeded with the demo"
    static let fileBlob = "Kept on this phone"
    static let fileMissing = "Missing"
    static let pixels = "Pixels"
    static func megapixels(_ value: String) -> String { "\(value) megapixels" }
    static let id = "Id"
    static let copyId = "Copy the id"
    static let copied = "Copied"
    static let size = "Size"
    static let dimensions = "Dimensions"
    static let shape = "Shape"
    static let type = "Type"
    static let taken = "Taken"
    static let by = "Added by"
    static let album = "Album"
    static let palette = "Palette"
    static let paletteAbout = "The five colours that cover most of the picture."
    static let noPalette = "There is no file to measure colours from."
    static let usedBy = "Used as a cover"
    static func episode(_ number: Int, _ title: String) -> String { "\(number). \(title)" }
    static let compare = "Compare"
    static let before = "Before"
    static let after = "Now"
    static func beforeOf(_ number: Int) -> String { "Version \(number), before" }
    static func afterOf(_ number: Int) -> String { "Version \(number), now" }
    static let everyVersion = "Every version of this picture"
    static let current = "Current"
    static let restore = "Restore"
    static func restoreOf(_ number: Int) -> String { "Restore version \(number)" }
    static func restored(_ number: Int) -> String { "Version \(number) is the picture again." }
    static func restoredNote(_ number: Int) -> String { "Restored version \(number)" }
    static let onlyTitle = "Only the original so far"
    static let onlyBody =
      "Crop, turn or mirror the picture and save it as a new version to compare the two here."
    static let onlyAction = "Edit the picture"
    static func version(_ number: Int) -> String { "Version \(number)" }
    static let deletedTitle = "This picture is in Recently deleted"
    static let deletedBody = "Restore it to edit it or use it again."
    static let lostTitle = "The file is missing"
    static let lostBody =
      "The library still lists this picture and its details, but the file itself is gone. Add the file again, or delete the entry."
    static let lostDelete = "Delete the entry"
    static let missingTitle = "No picture here"
    static let missingBody =
      "This picture is not in the library. It may have been deleted for good."
    static let openLibrary = "Open the library"
  }

  // MARK: The editor

  enum Editor {
    static func title(_ name: String) -> String { "Edit \(name)" }
    static let crop = "Crop"
    static let cropHelp = "The shape of the saved picture."
    static let ratios: [Ratio: String] = [
      .free: "The picture’s own shape", .square: "Square, 1:1", .classic: "Classic, 4:3",
      .film: "Film, 3:2", .wide: "Wide, 16:9", .portrait: "Portrait, 4:5",
    ]
    static let saveAs = "Save as"
    static let size = "Longest edge"
    static let sizeHelp = "In pixels. The export is drawn from the original, not from the screen."
    static let version = "A new version"
    static let versionAbout = "The picture changes everywhere it is used. Older versions stay."
    static let copy = "A copy"
    static let copyAbout = "A new picture beside this one. This one stays as it is."
    static let guide = "How to use the editor"
    static let guideBody =
      "Drag the picture to move it inside the crop, and pinch or use the slider to zoom. The buttons under it turn it a quarter turn, mirror it and reset it."
    static let straighten =
      "The editor turns by quarter turns only, so a horizon cannot be straightened by a degree or two here."
    static let rotate = "Turn a quarter turn"
    static let flip = "Mirror"
    static let reset = "Start again"
    static let zoom = "Zoom"
    static let cancel = "Cancel"
    static let confirmVersion = "Save as a new version"
    static let confirmCopy = "Save as a copy"
    static let alt = "The picture being edited"
    static let stage = "The crop. Drag to move the picture, pinch to zoom."
    static let loadError = "That picture could not be opened."
    static let dropTitle = "Choose a picture"
    static let browse = "Browse"
    static let preparing = "Getting the picture ready"
    static func cropped(_ ratio: String) -> String { "Cropped to \(ratio)" }
    static let reframed = "Reframed"
    static func copyName(_ name: String) -> String { "\(name), copy" }
    static func savedVersion(_ number: Int) -> String { "Saved as version \(number)." }
    static func savedCopy(_ name: String) -> String { "Saved as “\(name)”." }
    static let failed = "The picture could not be saved. Try again."
    static let lostTitle = "There is no file to edit"
    static let lostBody =
      "This picture has no file in the library, so the editor has nothing to open."
    static let deletedTitle = "Restore the picture to edit it"
    static let deletedBody = "A picture in Recently deleted cannot be edited."
    static let toPicture = "Back to the picture"
  }

  // MARK: Adding pictures

  enum Upload {
    static let title = "Add pictures"
    static let description =
      "Choose pictures from your phone. Fernlight reads them here and keeps them on this phone. Nothing is uploaded."
    static let label = "Pictures to add"
    static let dropTitle = "Choose pictures"
    static func hint(_ megabytes: Int) -> String {
      "PNG, JPEG, HEIC, WebP or GIF. Up to \(megabytes) MB each, twenty at a time."
    }
    static let required = "Add at least one picture first."
    static let retry = "Try again"
    static func remove(_ name: String) -> String { "Remove \(name)" }
    static func progress(_ name: String) -> String { "Reading \(name)" }
    static func announceDone(_ name: String) -> String { "\(name) is ready to add" }
    static func announceError(_ name: String, _ message: String) -> String {
      "\(name) was refused: \(message)"
    }
    static let refusedType = "Not a picture. The library takes PNG, JPEG, HEIC, WebP and GIF files."
    static func refusedSize(_ size: String, _ limit: Int) -> String {
      "\(size) is over the \(limit) MB limit. You can raise the limit in Settings."
    }
    static let refusedCount = "Only twenty files at a time. Add this one in the next batch."
    static let refusedDecode = "The phone could not open this file as a picture. It may be damaged."
    static let refusedRead = "The file could not be read."
    static let whereTitle = "Where they go"
    static let album = "Album"
    static let albumHelp = "Leave it empty to sort them later."
    static let albumPlaceholder = "No album"
    static let tags = "Tags"
    static let tagsHelp = "Added to every picture in this batch."
    static let tagPlaceholder = "Add a tag"
    static let star = "Star them all"
    static func add(_ count: Int) -> String {
      count == 0 ? "Add to the library" : count == 1 ? "Add 1 picture" : "Add \(count) pictures"
    }
    static let cancel = "Cancel"
    static let errorsTitle = "Nothing was added yet"
    static let wait = "Wait for the files to finish reading."
    static func added(_ count: Int) -> String {
      count == 1 ? "1 picture added to the library." : "\(count) pictures added to the library."
    }
  }

  // MARK: Albums

  enum Albums {
    static let title = "Albums"
    static func count(_ count: Int) -> String { count == 1 ? "1 picture" : "\(count) pictures" }
    static func made(_ name: String) -> String { "Made by \(name)" }
    static let accent = "Accent"
    static let cover = "Cover"
    static let noCover = "This album has no cover yet."
    static let changeCover = "Choose the cover"
    static let coverLabel = "Pictures to choose the cover from"
    static func coverPick(_ name: String) -> String { "Use \(name) as the cover" }
    static func coverSet(_ name: String) -> String { "“\(name)” is the cover now." }
    static let coverEmpty = "Add a picture to the album first."
    static let edit = "Edit album"
    static let add = "Add pictures"
    static let more = "More"
    static let inLibrary = "Open in the library"
    static let delete = "Delete the album"
    static let pictures = "Pictures"
    static let emptyTitle = "No pictures in this album yet"
    static let emptyBody = "Add pictures from your phone, or move some here from the library."
    static let emptyLibrary = "Open the library"
    static let createTitle = "New album"
    static let editTitle = "Edit album"
    static let createAbout = "Name it now. You can move pictures into it from the library."
    static let editAbout = "Changes show wherever the album is named."
    static let name = "Name"
    static let namePlaceholder = "Winter swims"
    static let nameRequired = "Give the album a name."
    static let nameTaken = "Another album already has that name."
    static let about = "Description"
    static let aboutHelp = "A sentence on what belongs here."
    static let accentField = "Accent colour"
    static let accentHelp = "Shown beside the album wherever it is listed."
    static let picker = "Choose the album’s accent colour"
    static let create = "Make the album"
    static let save = "Save changes"
    static let cancel = "Cancel"
    static func removeTitle(_ name: String) -> String { "Delete “\(name)”?" }
    static func removeBody(_ count: Int) -> String {
      count == 0
        ? "The album is empty, so nothing else changes."
        : count == 1
          ? "Its picture stays in the library, in no album."
          : "Its \(count) pictures stay in the library, in no album."
    }
    static let removeConfirm = "Delete the album"
    static let removeCancel = "Keep it"
    static func created(_ name: String) -> String { "“\(name)” is ready." }
    static let saved = "Album saved."
    static func deleted(_ name: String) -> String { "“\(name)” deleted." }
    static let noneTitle = "No albums yet"
    static let noneBody = "Make an album for pictures that belong together."
    static let missingTitle = "No album here"
    static let missingBody = "This album is not in the studio. It may have been deleted."
  }

  // MARK: The show

  enum Episodes {
    static let states: [EpisodeState: String] = [
      .draft: "Draft", .scheduled: "Scheduled", .published: "Published",
    ]
    static let all = "All"
    static func results(_ count: Int) -> String { count == 1 ? "1 episode" : "\(count) episodes" }
    static let noAudio = "No audio"
    static let noDate = "Not set"
    static func rowName(_ number: Int, _ title: String) -> String { "Episode \(number), \(title)" }
    static let emptyTitle = "No episode matches"
    static let emptyBody = "Try another word or another state."
    static let clear = "Clear filters"
    static let noneTitle = "No episodes yet"
    static let noneBody = "Start the first postcard. A title is all it needs."
    static let start = "New episode"
    static let sorts: [String: String] = [
      "newest": "Newest first", "oldest": "Oldest first", "title": "Title, A to Z",
      "plays": "Most played",
    ]
    static let nameRequired = "Give the episode a title."
    static let nameTaken = "Another episode already has that title."
    static let numberTaken = "Another episode already has that number."
    static let numberRequired = "Give the episode a number above zero."
    static let hostRequired = "Pick who hosts the episode."
    static func removeGuest(_ name: String) -> String { "Remove \(name)" }
    static func created(_ title: String) -> String { "“\(title)” is a draft now." }
  }

  enum Episode {
    static func number(_ number: Int) -> String { "Episode \(number)" }
    static let updated = "Changed"
    static func length(_ length: String) -> String { "\(length) long" }
    static let titleLabel = "Episode title"
    static let summaryLabel = "Summary"
    static let summaryPlaceholder = "One sentence a listener reads before pressing play"
    static let missingTitle = "No episode here"
    static let missingBody = "This episode is not in the show. It may have been deleted."
    static let openEpisodes = "Open the episodes"
    static let more = "More"
    static let duplicate = "Duplicate as a draft"
    static func duplicated(_ title: String) -> String { "“\(title)” is a new draft." }
    static func copyOf(_ title: String) -> String { "\(title), again" }
    static let delete = "Delete the episode"
    static let saved = "Saved."
    static let tabs = "Parts of the episode"
    static let chapters = "Chapters"
    static let notes = "Notes"
    static let transcript = "Transcript"
    static let takes = "Takes"
    static let release = "Release"
    static let listen = "Listen"
    static func playerLabel(_ title: String) -> String { "Episode: \(title)" }
    static func from(_ take: String) -> String { "Playing the take “\(take)”." }
    static func nowChapter(_ title: String) -> String { "Chapter: \(title)" }
    static let noneTitle = "No audio yet"
    static let noneBody = "Record a take, or pick one of this episode’s takes as its audio."
    static let noneAction = "Go to the takes"
    static let preparing = "Getting the audio ready"
    static let play = "Play"
    static let pause = "Pause"
    static let scrubber = "Playback position"
    static func position(_ elapsed: String, _ total: String) -> String { "\(elapsed) of \(total)" }
    static let failed = "The recording could not be loaded"
    static let failedTitle = "The episode’s audio did not load"
    static let failedBody =
      "The recording could not be fetched just now. Nothing about the episode is lost."
    static let retry = "Try again"
    static let audio = "Audio"
    static let renameEdit: (String) -> String = { "Rename: \($0)" }
    static let renameSave = "Save the title"
    static let summaryEdit: (String) -> String = { "Edit: \($0)" }
    static let cancelEdit = "Cancel"
    static let changeCover = "Change the cover"
    static let coverAbout = "Any picture from the library. It shows wherever the episode is listed."
    static func removeTitle(_ title: String) -> String { "Delete “\(title)”?" }
    static let removeBody = "Its chapters, notes, transcript and takes go with it."
    static let removePublished = "It is published, so listeners lose it too."
    static let removeConfirm = "Delete the episode"
    static let removeCancel = "Keep it"
    static func removed(_ title: String) -> String { "“\(title)” deleted." }
    static let host = "Host"
    static let guests = "Guests"
    static let noGuests = "No guests"
    static let people = "On this postcard"
    static let cover = "Cover"
    static let noCover = "No cover yet."
    static let chooseCover = "Choose a cover"
    static let removeCover = "Remove the cover"
    static let coverField = "Cover picture"
    static let coverPlaceholder = "Search the library"
    static let coverEmpty = "No picture has that name."
    static let useCover = "Use this picture"
    static let cancel = "Cancel"
    static let changePeople = "Change who is on it"
    static let peopleAbout = "The host is one of the team. A guest is anyone you name."
    static let hostEmpty = "Nobody on the team has that name."
    static let guestsHelp = "Press Return after each name."
    static let guestPlaceholder = "Add a guest"
    static let save = "Save"
  }

  enum Chapters {
    static let playing = "Playing"
    static let add = "Add a chapter"
    static func at(_ start: String, _ length: String) -> String {
      "Starts \(start), \(length) long"
    }
    static let list = "Chapters, in the order they are heard"
    static let empty = "Not set"
    static func edit(_ title: String) -> String { "Edit \(title)" }
    static func remove(_ title: String) -> String { "Remove \(title)" }
    static func covered(_ covered: String, _ total: String) -> String {
      "The chapters cover \(covered) of \(total)."
    }
    static let hint = "The chapter playing is marked as the episode plays."
    static let emptyTitle = "No chapters yet"
    static let emptyBody = "Chapters let a listener jump to the part they came for."
    static func removed(_ title: String) -> String { "“\(title)” removed." }
    static let addTitle = "Add a chapter"
    static let editTitle = "Edit the chapter"
    static func about(_ total: String) -> String { "The episode is \(total) long." }
    static let aboutNoAudio = "The episode has no audio yet, so any length is allowed."
    static let name = "Title"
    static let namePlaceholder = "Cold open"
    static let start = "Starts at"
    static let startHelp = "Minutes and seconds from the start of the episode."
    static let length = "Length"
    static let lengthHelp = "Minutes and seconds."
    static let save = "Save the chapter"
    static let addConfirm = "Add the chapter"
    static let cancel = "Cancel"
    static let close = "Close"
    static let faults: [ChapterFault: String] = [
      .title: "Give the chapter a title.", .length: "A chapter is at least one second long.",
      .pastEnd: "The chapter runs past the end of the episode.",
      .overlap: "The chapter overlaps another one.",
    ]
    static let saved = "Chapter saved."
  }

  enum Notes {
    static let edit = "Edit the notes"
    static let write = "Write the notes"
    static let label = "Show notes"
    static let help =
      "A blank line starts a paragraph. Start a line with ## for a heading or - for a list, and put ** around words to make them bold."
    static let placeholder = "Where it was recorded, who is on it, what a listener can hear"
    static let save = "Save the notes"
    static let cancel = "Cancel"
    static let saved = "Show notes saved."
    static let emptyTitle = "No show notes yet"
    static let emptyBody = "Say where the postcard was recorded and what a listener can hear in it."
    static let files = "Files"
    static let filesAbout =
      "Release forms, scripts and anything else that belongs with the episode."
    static let noFiles = "No files are attached."
    static func removeFile(_ name: String) -> String { "Remove \(name)" }
    static func removed(_ name: String) -> String { "\(name) removed." }
    static let attach = "Attach a file"
    static let attachTitle = "Choose a file"
    static let attachHint = "Any file up to 5 MB. It stays on this phone."
    static let retry = "Try again"
    static func progress(_ name: String) -> String { "Reading \(name)" }
    static func refused(_ name: String, _ message: String) -> String {
      "\(name) was refused: \(message)"
    }
    static let unreadable = "The file could not be read."
    static func attached(_ name: String) -> String { "\(name) attached" }
    static func tooBig(_ size: String) -> String {
      "\(size) is over the 5 MB limit for an attached file."
    }
  }

  enum Transcript {
    static let mode = "Transcript mode"
    static let read = "Read"
    static let edit = "Correct"
    static let follow = "Follow the spoken line"
    static func line(_ speaker: String, _ at: String) -> String { "\(speaker) · \(at)" }
    static func lineLabel(_ speaker: String, _ at: String) -> String { "\(speaker) at \(at)" }
    static func editLine(_ label: String) -> String { "Correct the line: \(label)" }
    static let speaking = "Now"
    static let hint = "The line being spoken is marked as the episode plays."
    static let emptyTitle = "No transcript yet"
    static let emptyBody = "The transcript appears here once the episode has been transcribed."
    static let saved = "Line corrected."
    static let label = "The transcript, line by line"
    static let save = "Save the line"
    static let cancel = "Cancel"
  }

  enum Takes {
    static let recordTitle = "Record a take"
    static let recordAbout =
      "Fernlight asks for your microphone only when you press record. The recording stays on this phone."
    static let start = "Record a take"
    static let stop = "Stop recording"
    static let idle = "Ready when you are. A take can be up to a minute long."
    static let asking = "Waiting for the microphone…"
    static let recording = "Recording. Press stop when you are done."
    static let limit = "That was a full minute, so the take was stopped and saved."
    static func saved(_ name: String) -> String { "“\(name)” saved." }
    static func name(_ count: Int) -> String { "Take \(count)" }
    static let deniedTitle = "The microphone was not allowed"
    static let deniedBody =
      "Recording needs the microphone. Allow it for Fernlight in the Settings app, under Privacy & Security, then press record again."
    static let failedTitle = "The recording stopped unexpectedly"
    static let failedBody = "Nothing was saved. Press record to try again."
    static let dismiss = "Dismiss"
    static let list = "Takes"
    static let emptyTitle = "No takes yet"
    static let emptyBody = "Record one above. It will appear here, ready to trim."
    static func by(_ name: String) -> String { "By \(name)" }
    static func player(_ name: String) -> String { "Take: \(name)" }
    static let isAudio = "Episode audio"
    static let use = "Use as the episode’s audio"
    static func used(_ name: String) -> String { "“\(name)” is the episode’s audio now." }
    static let trim = "Trim"
    static let trimmed = "Trimmed"
    static func more(_ name: String) -> String { "More for \(name)" }
    static let rename = "Rename"
    static let renameLabel = "Take name"
    static let renamed = "Renamed."
    static let delete = "Delete the take"
    static func deleted(_ name: String) -> String { "“\(name)” deleted." }
    static func trimTitle(_ name: String) -> String { "Trim “\(name)”" }
    static func trimAbout(_ length: String) -> String {
      "The whole recording is \(length) long. Trimming keeps the original, so you can change it again."
    }
    static let range = "The part to keep"
    static func kept(_ length: String) -> String { "Keeps \(length)." }
    static let saveTrim = "Save the trim"
    static let keepAll = "Keep all of it"
    static let from = "Starts at"
    static let to = "Ends at"
    static let renameEdit: (String) -> String = { "Rename: \($0)" }
    static let renameSave = "Save the name"
    static let preparing = "Getting the take ready"
    static let saving = "Saving the take…"
    static let cancel = "Cancel"
    static func trimmedTo(_ length: String) -> String { "Trimmed to \(length)." }
    static let wasReset = "The whole take is kept again."
    static func value(_ from: String, _ to: String) -> String { "\(from) to \(to)" }
  }

  enum Release {
    static let schedule = "Schedule"
    static let reschedule = "Change the date"
    static let publish = "Publish now"
    static let unpublish = "Move back to draft"
    static let menu = "More release options"
    static let goesOut = "Goes out"
    static let wentOut = "Went out"
    static let countdown = "Time until the episode goes out"
    static let plays = "Plays"
    static let notOut = "Not out yet"
    static let notScheduled = "Not scheduled yet."
    static let blockedAudio = "Choose a take as the episode’s audio before it can go out."
    static let blockedTitle = "Give the episode a title before it can go out."
    static let dialogTitle = "Schedule the episode"
    static let dialogAbout = "It goes out by itself at this time. You can change it until then."
    static let date = "Date"
    static let time = "Time"
    static let timeHelp = "Your local time."
    static let confirm = "Schedule"
    static let cancel = "Cancel"
    static let dateRequired = "Pick a date."
    static let timeRequired = "Pick a time."
    static let past = "Pick a time that has not passed yet."
    static func preview(_ when: String) -> String { "Goes out \(when)." }
    static func scheduled(_ when: String) -> String { "Scheduled for \(when)." }
    static let published = "Published. It is out in the world."
    static let drafted = "Back to a draft."
    static let checklist = "Production"
    static let progress = "Production checklist"
    static let card = "Release"
    static let inTime = "In"
    static let showCalendar = "Show the calendar"
    static let clear = "Clear"
    static let chooseDate = "Choose a date"
    static let previousMonth = "Previous month"
    static let nextMonth = "Next month"
    static func done(_ done: Int, _ total: Int) -> String { "\(done) of \(total) done" }
    static let steps: [ChecklistStep: String] = [
      .script: "Script written", .recorded: "Recorded", .edited: "Edited to under a minute",
      .notes: "Show notes written", .cover: "Cover chosen", .approved: "Approved by the producer",
    ]
  }

  // MARK: Settings

  enum Settings {
    static let densities: [String: String] = [
      "system": "Device", "compact": "Tight", "standard": "Regular", "comfortable": "Roomy",
    ]
    static let modes: [Mode: String] = [.light: "Light", .dark: "Dark", .system: "Device"]
    static let ratios: [Ratio: String] = [
      .free: "Free", .square: "Square 1:1", .classic: "Classic 4:3", .film: "Film 3:2",
      .wide: "Wide 16:9", .portrait: "Portrait 4:5",
    ]
    static func pageSize(_ count: Int) -> String { "\(count) pictures" }
    static func megabytes(_ megabytes: Int) -> String { "\(megabytes) MB" }
    static func pixels(_ pixels: Int) -> String { "\(pixels) px" }
    static func theme(_ system: String) -> String {
      system.prefix(1).uppercased() + system.dropFirst()
    }
    static func storageValue(_ held: String, _ room: String) -> String { "\(held) of \(room)" }
    static func kept(
      pictures: Int, deleted: Int, versions: Int, albums: Int, episodes: Int, takes: Int
    ) -> String {
      "\(pictures) pictures, \(deleted) recently deleted, \(versions) versions, \(albums) albums, \(episodes) episodes and \(takes) takes."
    }
    static func joined(_ when: String) -> String { "Joined \(when)" }
    static let you = "You"
    static let resetDone = "The studio is back as it started."
    static func signedInAs(_ name: String) -> String { "You are signed in as \(name)." }
    static let cleared = "Added files cleared."
  }
}
