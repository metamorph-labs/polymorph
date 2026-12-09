// Reading a text file the person picked. The system's file importer hands back
// an address the app may read for a moment; the file is read off the main
// thread and never leaves the phone.

import Foundation
import PolymorphUI

/// What reading a picked file found: its paragraphs, or why it cannot become a source.
enum Read: Sendable {
  case text([String])
  case refused(String)
}

/// The words a refusal says, which differ a little between the composer and the library.
struct FileWords: Sendable {
  var wrongType: String
  var tooBig: String
  var unreadable: String
  var empty: String

  static let chat = FileWords(
    wrongType: Words.Chat.wrongType, tooBig: Words.Chat.tooBig, unreadable: Words.Chat.unreadable,
    empty: Words.Chat.emptyFile)
  static let library = FileWords(
    wrongType: Words.Add.wrongType, tooBig: Words.Add.tooBig, unreadable: Words.Add.unreadable,
    empty: Words.Add.unreadable)
}

enum Files {
  static func read(_ file: PMFile, words: FileWords = .chat) async -> Read {
    if !Uploads.isText(name: file.name, type: file.type) { return .refused(words.wrongType) }
    if Int64(file.size) > Uploads.maxBytes { return .refused(words.tooBig) }
    let url = file.url
    let bytes: Data? = await Task.detached {
      let scoped = url.startAccessingSecurityScopedResource()
      defer { if scoped { url.stopAccessingSecurityScopedResource() } }
      return try? Data(contentsOf: url)
    }.value
    guard let bytes else { return .refused(words.unreadable) }
    // A picker may not know a file's size, so the size is checked again once it is read.
    if Int64(bytes.count) > Uploads.maxBytes { return .refused(words.tooBig) }
    guard let text = String(data: bytes, encoding: .utf8), !text.contains("\u{0}") else {
      return .refused(words.unreadable)
    }
    let paragraphs = Uploads.paragraphsOf(text)
    return paragraphs.isEmpty ? .refused(words.empty) : .text(paragraphs)
  }

  /// A size as a person reads it: "12 KB".
  static func size(_ bytes: Double) -> String {
    let formatter = ByteCountFormatter()
    formatter.countStyle = .binary
    formatter.allowsNonnumericFormatting = false
    return formatter.string(fromByteCount: Int64(max(0, bytes)))
  }
}
