// Outbound's data, as `Resources/data.json` holds it. The file is the
// product's specification of every word and every record, bundled unchanged,
// so each type here mirrors one object of it and decodes with no custom code.
// Days in the file are offsets, which `Clock` resolves at launch.

import Foundation

struct TripData: Decodable, Sendable {
  var product: Product
  var words: Words
  var person: Person
  var currencies: [Currency]
  var amenities: [String]
  var stays: [Stay]
  var extras: [Extra]
  var trips: [Trip]
  var assistant: AssistantScript

  /// Decodes the bundled file.
  static func decode(_ data: Data) throws -> TripData {
    try JSONDecoder().decode(TripData.self, from: data)
  }
}

struct Product: Decodable, Sendable {
  var name: String
  var tagline: String
}

struct Person: Decodable, Sendable {
  var name: String
  var email: String
  var phone: String
  var currency: String
}

struct Currency: Decodable, Hashable, Sendable {
  var code: String
  var name: String
  var perGBP: Double
}

struct Stay: Decodable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var city: String
  var country: String
  var kind: String
  var pricePerNightGBP: Double
  var rating: Double
  var reviewCount: Int
  var sleeps: Int
  var host: String
  var checkIn: String
  var checkOut: String
  var cancellation: String
  var amenities: [String]
  var about: String
  var location: Location
  var scenes: [Scene]
  var rooms: [Room]
  var reviews: [Review]

  struct Location: Decodable, Hashable, Sendable {
    var latitude: Double
    var longitude: Double
  }

  struct Scene: Decodable, Hashable, Sendable {
    var subject: String
    var colours: [String]
  }

  struct Room: Decodable, Hashable, Identifiable, Sendable {
    var id: String
    var name: String
    var description: String
    var extraPerNightGBP: Double
  }

  struct Review: Decodable, Hashable, Sendable {
    var author: String
    var rating: Double
    var daysAgo: Int
    var text: String
  }
}

/// An extra a booking can add: a flat price, or a price for each night.
struct Extra: Decodable, Hashable, Identifiable, Sendable {
  var id: String
  var name: String
  var priceGBP: Double?
  var pricePerNightGBP: Double?

  func cost(nights: Int) -> Double {
    (priceGBP ?? 0) + (pricePerNightGBP ?? 0) * Double(nights)
  }
}

struct Trip: Decodable, Hashable, Identifiable, Sendable {
  enum Status: String, Decodable, Sendable {
    case confirmed, pending, delayed, completed, cancelled
  }

  var id: String
  var title: String
  var stayId: String
  var status: Status
  var startInDays: Int
  var nights: Int
  var guests: Int
  var budgetGBP: Double
  var items: [Item]
  var spending: [Spending]

  /// One entry of the itinerary. `day` counts from the trip's first day.
  struct Item: Decodable, Hashable, Identifiable, Sendable {
    var id: String
    var day: Int
    var time: String
    var kind: String
    var title: String
    var detail: String
    var ticket: String?
    var delay: Delay?
  }

  struct Delay: Decodable, Hashable, Sendable {
    var minutes: Int
    var message: String
  }

  /// One expense. `day` counts from the trip's first day.
  struct Spending: Decodable, Hashable, Sendable {
    var day: Int
    var what: String
    var category: String
    var amountGBP: Double
  }

  /// Upcoming until its last night has passed, whatever its status.
  var isUpcoming: Bool { startInDays + nights >= 0 }
}

struct AssistantScript: Decodable, Sendable {
  var suggestions: [Suggestion]
  var turns: [String: Turn]

  struct Suggestion: Decodable, Hashable, Identifiable, Sendable {
    var id: String
    var prompt: String
  }

  struct Turn: Decodable, Sendable {
    var tripId: String?
    var reasoning: String?
    var plan: Plan?
    var toolCalls: [ToolCall]?
    var text: String
    var approval: Approval?
    var sources: [Source]?
  }

  struct Plan: Decodable, Hashable, Sendable {
    var title: String
    var steps: [Step]

    struct Step: Decodable, Hashable, Sendable {
      var title: String
      var status: String
    }
  }

  struct ToolCall: Decodable, Hashable, Sendable {
    var name: String
    var input: String
    var result: String
  }

  struct Approval: Decodable, Hashable, Sendable {
    var title: String
    var summary: String
    var adds: Trip.Item
    var spends: Trip.Spending
    var approved: String
    var declined: String
  }

  struct Source: Decodable, Hashable, Sendable {
    var title: String
    var site: String
  }
}

// MARK: - The words

/// Every word the screens show, as `data.json` gives them.
struct Words: Decodable, Sendable {
  var tabs: [String]
  var signIn: SignIn
  var explore: Explore
  var stay: StayWords
  var book: Book
  var trips: Trips
  var itinerary: Itinerary
  var budget: Budget
  var assistant: Assistant
  var settings: Settings

  struct SignIn: Decodable, Sendable {
    var title, phoneLabel, sendCode, codeLabel, codeHint, verify: String
    var providers: [String]
  }

  struct Explore: Decodable, Sendable {
    var searchLabel, searchPlaceholder, datesLabel, guestsLabel: String
    var filters: Filters
    var emptyTitle, emptyBody, clearFilters, perNight: String

    struct Filters: Decodable, Sendable {
      var price, rating, amenities: String
    }
  }

  struct StayWords: Decodable, Sendable {
    var tabs: [String]
    var facts: Facts
    var book, mapLabel: String

    struct Facts: Decodable, Sendable {
      var checkIn, checkOut, sleeps, host, cancellation: String
    }
  }

  struct Book: Decodable, Sendable {
    var steps: [String]
    var roomLabel, extrasLabel, nameLabel, emailLabel, phoneLabel, arrivalLabel, notesLabel: String
    var next, back, submit, confirmTitle, confirmBody, confirmAction, cancelAction, booked: String
    var errors: Errors

    struct Errors: Decodable, Sendable {
      var datesRequired, nameRequired, emailInvalid, roomRequired: String
    }
  }

  struct Trips: Decodable, Sendable {
    var filters: [String]
    var statuses: [String: String]
    var emptyUpcomingTitle, emptyUpcomingBody, emptyPastTitle, emptyPastBody, findStay: String
  }

  struct Itinerary: Decodable, Sendable {
    var countdownLabel, ticket, showTicket, cancelBooking, cancelTitle, cancelBody: String
    var cancelAction, keepAction, cancelled, budget: String
  }

  struct Budget: Decodable, Sendable {
    var spent, remaining, perDay, byCategory, byDay, rows: String
    var columns: Columns

    struct Columns: Decodable, Sendable {
      var day, what, category, amount: String
    }
  }

  struct Assistant: Decodable, Sendable {
    var title, composerLabel, composerPlaceholder, emptyTitle, emptyBody, stop, approve, decline: String
  }

  struct Settings: Decodable, Sendable {
    var profile, nameLabel, appearance, pairingLabel, modeLabel: String
    var modes: [String]
    var notifications, notifyDelays, notifyReminders, notifyOffers, currencyLabel: String
    var signOut, signOutTitle, signOutAction, stayAction: String
  }
}
