// The seeded event stream (`apps/analytics/src/logic/events.ts`): two years of Ferrule's accounts
// and what they did, ending the day before the seed day. The same seed day gives the same stream,
// so nothing is stored but the day. It is the web's generator, draw for draw.
//
// The stream has a shape a growth team would recognise. Sign-ups grow over the two years, fall at
// weekends, dip in summer and at the year's end, and triple for five days at the launch. For one
// week, the outage, fewer accounts finish setting up, the ones that have use the product less, and
// more paying accounts leave.

import Foundation

/// An event's type, as an index the stream holds.
enum EventType {
  static let signup = 0
  static let activate = 1
  static let feature = 2
  static let upgrade = 3
  static let downgrade = 4
  static let churn = 5
}

/// One thing an account did.
struct Event: Hashable, Sendable {
  /// The minute it happened, in UTC, since 1 January 1970.
  let t: Int
  /// The account's index.
  let a: Int
  /// An `EventType`.
  let type: Int
  /// The account's plan once the event has happened.
  let plan: Int
  let device: Int
  /// The feature used, or -1 when the event is not a feature use.
  let feature: Int
  /// What the event did to the account's monthly revenue, in US cents.
  let amount: Int
  /// The plan before the event, for an event that moves revenue from one plan to another.
  let fromPlan: Int
  /// The account's monthly revenue before the event, in US cents.
  let prev: Int
}

/// Columns of 32-bit integers of one length, in one block of memory that the owner frees. A query
/// reads them through buffer pointers, which a Debug build reads far faster than arrays.
final class IntColumns: @unchecked Sendable {
  let count: Int
  private let storage: UnsafeMutablePointer<Int32>
  let columns: [UnsafeBufferPointer<Int32>]

  init(_ arrays: [[Int32]]) {
    let length = arrays.first?.count ?? 0
    let block = UnsafeMutablePointer<Int32>.allocate(capacity: max(1, length * arrays.count))
    var columns: [UnsafeBufferPointer<Int32>] = []
    for (at, array) in arrays.enumerated() {
      precondition(array.count == length, "every column has the same length")
      let start = block + at * length
      array.withUnsafeBufferPointer { source in
        if let base = source.baseAddress { start.initialize(from: base, count: length) }
      }
      columns.append(UnsafeBufferPointer(start: start, count: length))
    }
    count = length
    storage = block
    self.columns = columns
  }

  deinit {
    storage.deallocate()
  }
}

/// Every event, oldest first, as one column a field. The queries read the columns, so a pass over
/// every event makes no value.
final class Events: @unchecked Sendable {
  private let table: IntColumns
  let t: UnsafeBufferPointer<Int32>
  let a: UnsafeBufferPointer<Int32>
  let type: UnsafeBufferPointer<Int32>
  let plan: UnsafeBufferPointer<Int32>
  let device: UnsafeBufferPointer<Int32>
  let feature: UnsafeBufferPointer<Int32>
  let amount: UnsafeBufferPointer<Int32>
  let fromPlan: UnsafeBufferPointer<Int32>
  let prev: UnsafeBufferPointer<Int32>

  init(
    t: [Int32], a: [Int32], type: [Int32], plan: [Int32], device: [Int32], feature: [Int32],
    amount: [Int32], fromPlan: [Int32], prev: [Int32]
  ) {
    table = IntColumns([t, a, type, plan, device, feature, amount, fromPlan, prev])
    let columns = table.columns
    self.t = columns[0]
    self.a = columns[1]
    self.type = columns[2]
    self.plan = columns[3]
    self.device = columns[4]
    self.feature = columns[5]
    self.amount = columns[6]
    self.fromPlan = columns[7]
    self.prev = columns[8]
  }

  var count: Int { table.count }

  subscript(index: Int) -> Event {
    Event(
      t: Int(t[index]), a: Int(a[index]), type: Int(type[index]), plan: Int(plan[index]),
      device: Int(device[index]), feature: Int(feature[index]), amount: Int(amount[index]),
      fromPlan: Int(fromPlan[index]), prev: Int(prev[index]))
  }

  /// The index of the first event at or after a minute.
  func firstAt(_ minute: Int) -> Int {
    var low = 0
    var high = count
    while low < high {
      let middle = (low + high) >> 1
      if Int(t[middle]) < minute { low = middle + 1 } else { high = middle }
    }
    return low
  }
}

/// One of Ferrule's customers, as it stands on the last day of data.
struct Account: Hashable, Sendable, Identifiable {
  let index: Int
  /// The id an address names, `a-1042`.
  let id: String
  let name: String
  let country: Int
  let channel: Int
  /// The device most of its use comes from.
  let device: Int
  let seats: Int
  let signupMinute: Int
  /// The minute it first finished setting up, or nil when it never has.
  let activatedMinute: Int?
  let plan: Int
  /// Monthly revenue, in US cents.
  let mrr: Int
  let churned: Bool
}

/// A set of account indexes, one bit an account.
struct AccountSet: Hashable, Sendable {
  private(set) var words: [UInt64]

  init(capacity: Int = 0) {
    words = Array(repeating: 0, count: (capacity + 63) / 64)
  }

  func contains(_ index: Int) -> Bool {
    let word = index >> 6
    return index >= 0 && word < words.count && words[word] & (1 << UInt64(index & 63)) != 0
  }

  mutating func insert(_ index: Int) {
    let word = index >> 6
    if word >= words.count { words.append(contentsOf: repeatElement(0, count: word - words.count + 1)) }
    words[word] |= 1 << UInt64(index & 63)
  }

  mutating func formUnion(_ other: AccountSet) {
    if other.words.count > words.count {
      words.append(contentsOf: repeatElement(0, count: other.words.count - words.count))
    }
    for at in 0..<other.words.count { words[at] |= other.words[at] }
  }

  /// How many accounts the set holds.
  var count: Int {
    var total = 0
    for word in words { total += word.nonzeroBitCount }
    return total
  }

  /// The indexes, lowest first.
  var indexes: [Int] {
    var found: [Int] = []
    for (at, word) in words.enumerated() where word != 0 {
      for bit in 0..<64 where word & (1 << UInt64(bit)) != 0 { found.append(at * 64 + bit) }
    }
    return found
  }
}

final class Dataset: @unchecked Sendable {
  let accounts: [Account]
  /// Every event, oldest first.
  let events: Events
  /// Each account's events, oldest first, as indexes into `events`.
  let byAccount: [[Int32]]
  /// The first and the last day that have data, in UTC.
  let firstDay: Int
  let lastDay: Int
  /// The first day of the launch and of the bad week.
  let launchDay: Int
  let outageDay: Int
  /// The accounts that have used each feature, by the feature's index.
  let usedFeature: [AccountSet]
  /// Each account's country and channel, by its index, for a query's pass over the events.
  let accountColumns: IntColumns
  private let byId: [String: Account]

  /// Segments' accounts by their rules, so a segment is read once a dataset.
  private var segmentCache: [String: AccountSet] = [:]
  private let lock = NSLock()

  init(
    accounts: [Account], events: Events, byAccount: [[Int32]], firstDay: Int, lastDay: Int,
    launchDay: Int, outageDay: Int
  ) {
    self.accounts = accounts
    self.events = events
    self.byAccount = byAccount
    self.firstDay = firstDay
    self.lastDay = lastDay
    self.launchDay = launchDay
    self.outageDay = outageDay
    var used = Array(repeating: AccountSet(capacity: accounts.count), count: Catalog.features.count)
    let feature = events.feature
    let account = events.a
    for index in 0..<events.count {
      let featureIndex = Int(feature[index])
      if featureIndex >= 0 { used[featureIndex].insert(Int(account[index])) }
    }
    usedFeature = used
    accountColumns = IntColumns([
      accounts.map { Int32($0.country) }, accounts.map { Int32($0.channel) },
    ])
    var byId: [String: Account] = [:]
    for account in accounts { byId[account.id] = account }
    self.byId = byId
  }

  /// Each account's country, by its index.
  var accountCountry: UnsafeBufferPointer<Int32> { accountColumns.columns[0] }

  /// Each account's channel, by its index.
  var accountChannel: UnsafeBufferPointer<Int32> { accountColumns.columns[1] }

  /// An account's events, oldest first.
  func eventsOf(_ account: Int) -> [Event] {
    byAccount[account].map { events[Int($0)] }
  }

  /// The account an id names, or nil.
  func account(_ id: String) -> Account? { byId[id] }

  /// A segment's accounts from the cache, made by `make` the first time its key is asked for.
  func segment(_ key: String, make: () -> AccountSet) -> AccountSet {
    lock.lock()
    if let found = segmentCache[key] {
      lock.unlock()
      return found
    }
    lock.unlock()
    let made = make()
    lock.lock()
    segmentCache[key] = made
    lock.unlock()
    return made
  }
}

private let days = 730
private let launchAgo = 150
private let launchDays = 5
private let outageAgo = 60
private let outageDays = 7

private let weekdayWeight = [0.45, 1.15, 1.25, 1.2, 1.1, 0.95, 0.5]
private let channelActivation = [0.66, 0.5, 0.74, 0.68, 0.62, 0.44, 0.52]
private let channelWeights = Catalog.channels.map(\.weight)
private let countryWeights = Catalog.countries.map(\.weight)
private let deviceWeights = Catalog.devices.map(\.weight)
private let signupPlanWeights = [72.0, 19.0, 7.0, 2.0]
private let seatSteps = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 40, 60, 90, 140, 220]

/// How a plan uses the features: the larger plans lean on automations, integrations and the API.
private let featureWeights: [[Double]] = [
  [44, 34, 6, 8, 6, 2],
  [36, 28, 12, 12, 9, 3],
  [28, 20, 18, 14, 13, 7],
  [22, 14, 20, 16, 16, 12],
]

private func square(_ value: Double) -> Double { value * value }

/// The share of the year's mean a day of the year has: lower in high summer and at its end.
private func season(_ dayOfYear: Int) -> Double {
  let summer = Fdlibm.exp(-square(Double(dayOfYear - 215) / 26)) * 0.22
  let yearEnd = Fdlibm.exp(-square(Double(dayOfYear - 358) / 9)) * 0.4
  let newYear = Fdlibm.exp(-square(Double(dayOfYear - 14) / 12)) * 0.18
  return 1 - summer - yearEnd + newYear
}

private func priceOf(_ plan: Int, _ seats: Int) -> Int { Catalog.plans[plan].seatPrice * seats }

/// An account while the stream is made.
private struct Building {
  let index: Int
  let name: String
  let country: Int
  let channel: Int
  let device: Int
  var seats: Int
  let signupMinute: Int
  var plan: Int
  var activatedMinute: Int?
  var mrr = 0
  var churned = false
}

/// The generator's state: the draws, the accounts so far and the events so far, one array a field.
private struct Generator {
  var draw = SeededRandom(seed: "tidemark")
  let lastDay: Int
  let firstDay: Int
  let launchDay: Int
  let outageDay: Int

  var accounts: [Building] = []
  var names = Set<String>()
  var t: [Int32] = []
  var a: [Int32] = []
  var type: [Int32] = []
  var plan: [Int32] = []
  var device: [Int32] = []
  var feature: [Int32] = []
  var amount: [Int32] = []
  var fromPlan: [Int32] = []
  var prev: [Int32] = []

  init(seedDay: Int) {
    lastDay = seedDay - 1
    firstDay = lastDay - days + 1
    launchDay = seedDay - launchAgo
    outageDay = seedDay - outageAgo
    let room = 1 << 17
    t.reserveCapacity(room)
    a.reserveCapacity(room)
    type.reserveCapacity(room)
    plan.reserveCapacity(room)
    device.reserveCapacity(room)
    feature.reserveCapacity(room)
    amount.reserveCapacity(room)
    fromPlan.reserveCapacity(room)
    prev.reserveCapacity(room)
  }

  func inOutage(_ day: Int) -> Bool { day >= outageDay && day < outageDay + outageDays }

  func inLaunch(_ day: Int) -> Bool { day >= launchDay && day < launchDay + launchDays }

  mutating func push(
    _ account: Building, _ minute: Int, _ kind: Int, _ used: Int, _ on: Int, _ cents: Int,
    _ from: Int, _ before: Int
  ) {
    t.append(Int32(minute))
    a.append(Int32(account.index))
    type.append(Int32(kind))
    plan.append(Int32(account.plan))
    device.append(Int32(on))
    feature.append(Int32(used))
    amount.append(Int32(cents))
    fromPlan.append(Int32(from))
    prev.append(Int32(before))
  }

  /// A minute of a day, mostly in working hours.
  mutating func minuteIn(_ day: Int) -> Int {
    let hour = draw.chance(0.8) ? draw.between(7, 19) : draw.between(0, 23)
    return day * dayMinutes + hour * 60 + draw.between(0, 59)
  }

  mutating func companyName() -> String {
    let firsts = Catalog.nameFirst
    let seconds = Catalog.nameSecond
    for attempt in 0..<40 {
      let first = firsts[draw.between(0, firsts.count - 1)]
      let second = seconds[draw.between(0, seconds.count - 1)]
      let name: String
      if attempt < 8 {
        name = "\(first) \(second)"
      } else {
        name = "\(first) & \(firsts[draw.between(0, firsts.count - 1)]) \(second)"
      }
      if names.insert(name).inserted { return name }
    }
    let name = "Ferrule customer \(names.count + 1)"
    names.insert(name)
    return name
  }

  /// Everything an account does after it signs up.
  mutating func live(_ index: Int, _ signupDay: Int) {
    var account = accounts[index]
    defer { accounts[index] = account }
    let activation =
      channelActivation[account.channel] * (account.plan > 0 ? 1.25 : 1.0)
      * (inOutage(signupDay) ? 0.45 : 1.0)
    if !draw.chance(min(0.97, activation)) { return }
    let activatedDay = signupDay + Int((square(draw.next()) * 7).rounded(.down))
    if activatedDay > lastDay { return }
    let activated = max(account.signupMinute + 9, minuteIn(activatedDay))
    account.activatedMinute = activated
    push(account, activated, EventType.activate, -1, account.device, 0, account.plan, account.mrr)

    // How keen the account is: the share of days it opens the product. Most are light users.
    let keen = 0.03 + Foundation.pow(draw.next(), 2.8) * 0.6
    // A free account drifts away after a while. A paying one stays until it cancels.
    var quietAfter =
      account.plan == 0
      ? activatedDay + 20 + Int((Foundation.pow(draw.next(), 1.6) * 420).rounded(.down)) : Int.max
    var upgradeDay =
      account.plan < 3 && draw.chance(account.plan == 0 ? 0.2 + keen * 0.4 : 0.3)
      ? activatedDay + draw.between(5, 80) : Int.max

    for day in activatedDay...lastDay {
      if day > quietAfter { return }
      let outage = inOutage(day)

      if day == upgradeDay {
        let before = account.mrr
        let from = account.plan
        account.plan = min(3, account.plan + (draw.chance(0.25) ? 2 : 1))
        if draw.chance(0.4) { account.seats += draw.between(1, 6) }
        account.mrr = priceOf(account.plan, account.seats)
        let minute = minuteIn(day)
        push(account, minute, EventType.upgrade, -1, account.device, account.mrr - before, from, before)
        quietAfter = Int.max
        upgradeDay = account.plan < 3 && draw.chance(0.35) ? day + draw.between(40, 200) : Int.max
      }

      if account.plan > 0 {
        // A paying account leaves at a few percent a month, and four times that in the outage.
        let leave = (0.045 / 30) * (outage ? 5.0 : 1.0) * (1.4 - keen)
        if draw.chance(leave) {
          let before = account.mrr
          let from = account.plan
          account.mrr = 0
          account.churned = true
          let minute = minuteIn(day)
          push(account, minute, EventType.churn, -1, account.device, -before, from, before)
          return
        }
        if account.plan > 1 && draw.chance(0.0006) {
          let before = account.mrr
          let from = account.plan
          account.plan -= 1
          account.mrr = priceOf(account.plan, account.seats)
          let minute = minuteIn(day)
          push(account, minute, EventType.downgrade, -1, account.device, account.mrr - before, from, before)
        }
      }

      let weekday = weekdayWeight[Time.weekdayOf(day)]
      if !draw.chance(min(0.95, keen * weekday * (outage ? 0.4 : 1.0))) { continue }
      let uses = 1 + (draw.chance(keen) ? 1 : 0) + (draw.chance(keen * 0.5) ? 1 : 0)
      for _ in 0..<uses {
        let on = draw.chance(0.78) ? account.device : draw.weighted(deviceWeights)
        let used = draw.weighted(featureWeights[account.plan])
        // A use on the day an account signs up comes after the sign-up.
        let minute = max(minuteIn(day), account.signupMinute + 1)
        push(account, minute, EventType.feature, used, on, 0, account.plan, account.mrr)
      }
    }
  }

  mutating func run() {
    for day in firstDay...lastDay {
      let age = Double(day - firstDay) / Double(days)
      let growth = 1.6 + age * age * 5.4 + age * 1.4
      let mean =
        growth * weekdayWeight[Time.weekdayOf(day)] * season(Time.dayOfYear(day))
        * (inLaunch(day) ? 3.1 : 1.0)
      let count = draw.around(mean)

      for _ in 0..<count {
        let fromLaunch = inLaunch(day) && draw.chance(0.6)
        let channel = fromLaunch ? Catalog.launchChannel : draw.weighted(channelWeights)
        let on = draw.weighted(deviceWeights)
        let signupPlan = draw.weighted(signupPlanWeights)
        let step = Int((Foundation.pow(draw.next(), 2.4) * Double(seatSteps.count)).rounded(.down))
        let seats = seatSteps[min(seatSteps.count - 1, step)]
        let name = companyName()
        let country = draw.weighted(countryWeights)
        let signupMinute = minuteIn(day)
        var account = Building(
          index: accounts.count, name: name, country: country, channel: channel, device: on,
          seats: signupPlan == 0 ? min(seats, 10) : max(seats, 2), signupMinute: signupMinute,
          plan: signupPlan)
        account.mrr = priceOf(signupPlan, account.seats)
        accounts.append(account)
        push(account, signupMinute, EventType.signup, -1, on, account.mrr, 0, 0)
        live(account.index, day)
      }
    }
  }
}

/// Sorts keys that are never negative by their bytes, lowest first: the order `sort` gives, in
/// eight passes with no comparison, which a Debug build runs quickly.
private func radixSort(_ keys: inout [Int]) {
  let count = keys.count
  var source = keys
  var target = [Int](repeating: 0, count: count)
  var counts = [Int](repeating: 0, count: 256)
  source.withUnsafeMutableBufferPointer { from in
    target.withUnsafeMutableBufferPointer { to in
      counts.withUnsafeMutableBufferPointer { tally in
        var input = from
        var output = to
        for pass in 0..<8 {
          let shift = pass * 8
          for at in 0..<256 { tally[at] = 0 }
          for index in 0..<count { tally[(input[index] >> shift) & 0xff] += 1 }
          var total = 0
          for at in 0..<256 {
            let here = tally[at]
            tally[at] = total
            total += here
          }
          for index in 0..<count {
            let key = input[index]
            let bucket = (key >> shift) & 0xff
            output[tally[bucket]] = key
            tally[bucket] += 1
          }
          swap(&input, &output)
        }
      }
    }
  }
  // Eight passes leave the sorted keys back in `source`.
  keys = source
}

/// Builds the stream that ends the day before `seedDay`.
func generate(seedDay: Int) -> Dataset {
  var generator = Generator(seedDay: seedDay)
  generator.run()

  // Oldest first, and by type within a minute, keeping the order of making for the rest. The key
  // packs the minute, the type and the place made into one number, which sorts without a
  // comparator.
  let count = generator.t.count
  var keys = [Int](repeating: 0, count: count)
  generator.t.withUnsafeBufferPointer { t in
    generator.type.withUnsafeBufferPointer { type in
      keys.withUnsafeMutableBufferPointer { keys in
        for index in 0..<count {
          keys[index] = ((Int(t[index]) * 8 + Int(type[index])) << 24) | index
        }
      }
    }
  }
  radixSort(&keys)
  var order = [Int](repeating: 0, count: count)
  keys.withUnsafeBufferPointer { keys in
    order.withUnsafeMutableBufferPointer { order in
      for index in 0..<count { order[index] = keys[index] & 0xff_ffff }
    }
  }
  func sorted(_ from: [Int32]) -> [Int32] {
    var out = [Int32](repeating: 0, count: count)
    from.withUnsafeBufferPointer { from in
      order.withUnsafeBufferPointer { order in
        out.withUnsafeMutableBufferPointer { out in
          for index in 0..<count { out[index] = from[order[index]] }
        }
      }
    }
    return out
  }
  let events = Events(
    t: sorted(generator.t), a: sorted(generator.a), type: sorted(generator.type),
    plan: sorted(generator.plan), device: sorted(generator.device),
    feature: sorted(generator.feature), amount: sorted(generator.amount),
    fromPlan: sorted(generator.fromPlan), prev: sorted(generator.prev))

  let accountCount = generator.accounts.count
  var perAccount = [Int](repeating: 0, count: accountCount)
  let eventAccount = events.a
  for index in 0..<count { perAccount[Int(eventAccount[index])] += 1 }
  var byAccount: [[Int32]] = []
  byAccount.reserveCapacity(accountCount)
  for account in 0..<accountCount { byAccount.append([Int32](repeating: 0, count: perAccount[account])) }
  var filled = [Int](repeating: 0, count: accountCount)
  for index in 0..<count {
    let account = Int(eventAccount[index])
    byAccount[account][filled[account]] = Int32(index)
    filled[account] += 1
  }

  let built = generator.accounts.map {
    Account(
      index: $0.index, id: "a-\(1001 + $0.index)", name: $0.name, country: $0.country,
      channel: $0.channel, device: $0.device, seats: $0.seats, signupMinute: $0.signupMinute,
      activatedMinute: $0.activatedMinute, plan: $0.plan, mrr: $0.mrr, churned: $0.churned)
  }
  return Dataset(
    accounts: built, events: events, byAccount: byAccount, firstDay: generator.firstDay,
    lastDay: generator.lastDay, launchDay: generator.launchDay, outageDay: generator.outageDay)
}
