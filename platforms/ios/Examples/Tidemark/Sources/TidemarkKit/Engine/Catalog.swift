// What the seeded data is made of (`apps/analytics/src/data/catalog.ts`): Ferrule's plans and
// features, where its accounts come from, and the people who use Tidemark. Every index in an event
// or an account points into these lists, so the order of a list is part of the data.

import Foundation

/// A value of a dimension: the key a filter or a rule names, and the words a person reads.
protocol Labelled: Sendable {
  var key: String { get }
  var label: String { get }
}

struct Plan: Labelled, Hashable {
  let key: String
  let label: String
  /// US cents a seat a month.
  let seatPrice: Int
}

struct Named: Labelled, Hashable {
  let key: String
  let label: String
  /// How often the seed draws it.
  let weight: Double
}

struct Person: Hashable, Sendable, Identifiable {
  let id: String
  let name: String
  let title: String

  /// The first name, which the greeting and the sign-in button use.
  var first: String {
    name.split(separator: " ", maxSplits: 1, omittingEmptySubsequences: false).first.map(String.init) ?? name
  }
}

enum Catalog {
  static let product = "Tidemark"
  static let measured = "Ferrule"

  static let plans = [
    Plan(key: "free", label: "Free", seatPrice: 0),
    Plan(key: "starter", label: "Starter", seatPrice: 800),
    Plan(key: "team", label: "Team", seatPrice: 1500),
    Plan(key: "business", label: "Business", seatPrice: 2800),
  ]

  static let countries = [
    Named(key: "us", label: "United States", weight: 30),
    Named(key: "gb", label: "United Kingdom", weight: 11),
    Named(key: "de", label: "Germany", weight: 10),
    Named(key: "in", label: "India", weight: 9),
    Named(key: "br", label: "Brazil", weight: 7),
    Named(key: "ca", label: "Canada", weight: 6),
    Named(key: "fr", label: "France", weight: 6),
    Named(key: "au", label: "Australia", weight: 5),
    Named(key: "jp", label: "Japan", weight: 4),
    Named(key: "nl", label: "Netherlands", weight: 4),
    Named(key: "mx", label: "Mexico", weight: 3),
    Named(key: "ae", label: "United Arab Emirates", weight: 2),
    Named(key: "ba", label: "Bosnia and Herzegovina", weight: 1),
    Named(key: "vc", label: "Saint Vincent and the Grenadines", weight: 0.2),
  ]

  /// The index of the channel that exists only during the launch.
  static let launchChannel = 6

  static let channels = [
    Named(key: "organic", label: "Organic search", weight: 30),
    Named(key: "paid", label: "Paid search", weight: 18),
    Named(key: "referral", label: "Referral", weight: 16),
    Named(key: "content", label: "Content and newsletter", weight: 14),
    Named(key: "partner", label: "Partner marketplace", weight: 9),
    Named(key: "social", label: "Social", weight: 8),
    Named(key: "launch", label: "Launch week", weight: 0),
  ]

  static let devices = [
    Named(key: "desktop", label: "Desktop", weight: 62),
    Named(key: "mobile", label: "Mobile", weight: 30),
    Named(key: "tablet", label: "Tablet", weight: 8),
  ]

  static let features = [
    Named(key: "boards", label: "Boards", weight: 34),
    Named(key: "docs", label: "Docs", weight: 24),
    Named(key: "automations", label: "Automations", weight: 14),
    Named(key: "reports", label: "Reports", weight: 12),
    Named(key: "integrations", label: "Integrations", weight: 10),
    Named(key: "api", label: "API", weight: 6),
  ]

  /// The stand-in accounts. All three work on Ferrule's growth team.
  static let people = [
    Person(id: "noor", name: "Noor Castellanos", title: "Head of growth"),
    Person(id: "tobias", name: "Tobias Lindqvist", title: "Product analyst"),
    Person(id: "amara", name: "Amara Okonkwo-Reyes", title: "Lifecycle marketer"),
  ]

  static func person(_ id: String?) -> Person? {
    people.first { $0.id == id }
  }

  /// The halves a company name is drawn from.
  static let nameFirst = [
    "Alder", "Amber", "Anvil", "Aster", "Basalt", "Birch", "Bramble", "Brine", "Cedar", "Cinder",
    "Clover", "Cobble", "Copper", "Coral", "Corvid", "Dapple", "Delta", "Dune", "Ember", "Fable",
    "Fallow", "Fennel", "Fjord", "Flax", "Gable", "Garnet", "Glade", "Hazel", "Heron", "Hollow",
    "Indigo", "Juniper", "Kelp", "Kiln", "Lark", "Laurel", "Linden", "Loom", "Marlow", "Meadow",
    "Mica", "Moss", "Nettle", "Oriel", "Osier", "Otter", "Pewter", "Pippin", "Quarry", "Quill",
    "Rook", "Rowan", "Saffron", "Sable", "Sorrel", "Spindle", "Tansy", "Thistle", "Tinder", "Umber",
    "Vesper", "Wicker", "Willow", "Wren", "Yarrow", "Zephyr",
  ]

  static let nameSecond = [
    "Analytics", "Architects", "Bakery", "Bikes", "Books", "Brewing", "Capital", "Clinic",
    "Collective", "Consulting", "Dairy", "Design", "Dynamics", "Editions", "Energy", "Fabrication",
    "Films", "Foods", "Freight", "Games", "Gardens", "Health", "Homes", "Instruments", "Kitchens",
    "Labs", "Legal", "Logistics", "Makers", "Media", "Mobility", "Outfitters", "Partners", "Pharmacy",
    "Press", "Records", "Robotics", "Schools", "Software", "Studio", "Supply", "Systems", "Travel",
    "Ventures", "Works",
  ]
}
