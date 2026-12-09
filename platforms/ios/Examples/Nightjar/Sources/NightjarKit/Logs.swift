// The log lines, as the web app writes them (`apps/ops/src/logic/logs.ts`).
// Each second, each service writes zero, one or two lines, decided by a draw
// keyed on the service, the environment and the second. A stretch of the log
// is therefore the same whenever it is read, and the tail is the stretch that
// ends now. A deploy's output is a script for each kind of step.

import Foundation

public enum LogLevel: String, CaseIterable, Sendable {
  case info, warning, error
}

public struct LogEntry: Hashable, Sendable {
  public var id: String
  public var at: Double
  public var serviceId: String
  public var level: LogLevel?
  public var text: String
}

public struct OutputLine: Hashable, Sendable {
  public var id: String
  /// Milliseconds after the deploy started, without its pauses.
  public var offsetMs: Double
  public var level: LogLevel?
  public var text: String
}

public enum Logs {
  typealias Template = (String) -> String

  static let envRate: [Env: Double] = [.production: 1, .staging: 0.5, .development: 0.3]

  static func ref(_ key: String) -> String { "PW-\(Random.token("\(key):ref", 7).uppercased())" }
  static func shipper(_ key: String) -> String { "shp_\(Random.between("\(key):shipper", 1001, 9870))" }
  static func request(_ key: String) -> String { "req_\(Random.token("\(key):req", 10))" }
  static func ms(_ key: String, _ low: Int, _ high: Int) -> String {
    "\(Random.between("\(key):ms", low, high))ms"
  }
  static func n(_ key: String, _ low: Int, _ high: Int) -> Int { Random.between(key, low, high) }
  static func one(_ key: String, _ items: [String]) -> String { Random.pick(key, items) }

  static let hosts = [
    "hooks.northwind-outdoor.example", "api.fernleaf.example", "erp.castellan.example",
    "ship.quillandco.example",
  ]
  static let carriers = ["brightpost", "nordhaul", "tidal", "kestrel"]

  static let ordinary: [String: [Template]] = [
    "gateway": [
      { "GET /v2/parcels/\(ref($0)) 200 \(ms($0, 9, 38)) \(shipper($0)) \(request($0))" },
      { "POST /v1/quotes 200 \(ms($0, 60, 190)) \(shipper($0)) \(request($0))" },
      { "POST /v2/labels 201 \(ms($0, 180, 420)) \(shipper($0)) \(request($0))" },
      { "token verified kid=k\(n("\($0):kid", 11, 14)) \(shipper($0))" },
      { "route table reloaded routes=\(n("\($0):routes", 212, 218))" },
    ],
    "auth": [
      { "session issued \(shipper($0)) method=password ttl=3600s" },
      { "session issued \(shipper($0)) method=sso idp=okapi ttl=3600s" },
      { "refresh accepted \(shipper($0)) \(request($0))" },
      { "jwks served kid=k\(n("\($0):kid", 11, 14)) cache=hit" },
    ],
    "tracking": [
      { "parcel \(ref($0)) status=out_for_delivery events=\(n("\($0):ev", 4, 19))" },
      { "parcel \(ref($0)) status=delivered signed_by=resident" },
      { "timeline served \(ref($0)) \(ms($0, 22, 80)) cache=miss" },
      { "timeline served \(ref($0)) \(ms($0, 3, 9)) cache=hit" },
    ],
    "labels": [
      { "rendered label \(ref($0)) format=pdf pages=1 \(ms($0, 140, 320))" },
      { "rendered label \(ref($0)) format=zpl \(ms($0, 40, 95))" },
      { "rendered customs form CN23 \(ref($0)) \(ms($0, 260, 520))" },
      { "font cache warm glyphs=\(n("\($0):glyphs", 2210, 2260))" },
    ],
    "rates": [
      {
        "quote \(request($0)) carriers=\(n("\($0):c", 3, 7)) cheapest=\(one("\($0):carrier", carriers)) \(ms($0, 55, 160))"
      },
      {
        "rate card loaded carrier=\(one("\($0):carrier", carriers)) zones=\(n("\($0):zones", 38, 61))"
      },
      { "quote \(request($0)) served from cache \(ms($0, 4, 12))" },
    ],
    "notifications": [
      { "sent email template=out_for_delivery \(ref($0)) provider=postmill" },
      { "sent sms template=delivered \(ref($0)) segments=1" },
      { "push accepted \(ref($0)) devices=\(n("\($0):dev", 1, 3))" },
      { "batch flushed size=\(n("\($0):batch", 40, 250)) \(ms($0, 30, 110))" },
    ],
    "webhooks": [
      {
        "delivered event=parcel.scanned to \(one("\($0):host", hosts)) 200 \(ms($0, 60, 240)) attempt=1"
      },
      {
        "delivered event=parcel.delivered to \(one("\($0):host", hosts)) 204 \(ms($0, 60, 240)) attempt=1"
      },
      { "queue depth=\(n("\($0):depth", 0, 140)) oldest=\(n("\($0):old", 0, 2))s" },
    ],
    "billing": [
      { "metered shipment \(ref($0)) \(shipper($0)) band=\(one("\($0):band", ["S", "M", "L"]))" },
      { "usage snapshot written \(shipper($0)) items=\(n("\($0):items", 12, 4800))" },
    ],
    "search": [
      {
        "query terms=\(n("\($0):terms", 1, 4)) hits=\(n("\($0):hits", 0, 60)) \(ms($0, 8, 44)) \(shipper($0))"
      },
      { "segment merged docs=\(n("\($0):docs", 12_000, 90_000)) \(ms($0, 300, 900))" },
    ],
    "geocoder": [
      {
        "geocoded postcode=\(one("\($0):pc", ["EH6", "M4", "BS1", "LS11", "CF10", "G41"])) zone=\(n("\($0):zone", 101, 148)) \(ms($0, 6, 30))"
      },
      { "address normalised confidence=0.\(n("\($0):conf", 82, 99)) \(request($0))" },
    ],
    "ingest": [
      {
        "batch committed scans=\(n("\($0):scans", 180, 640)) depot=\(one("\($0):depot", ["LEI-2", "GLA-1", "BRS-4", "MAN-3"])) lag=\(n("\($0):lag", 0, 3))s"
      },
      { "partition \(n("\($0):part", 0, 23)) offset advanced by \(n("\($0):off", 200, 900))" },
      { "handheld sync courier=c_\(n("\($0):courier", 300, 999)) scans=\(n("\($0):hs", 3, 40))" },
    ],
    "scheduler": [
      {
        "job manifest-export tick shippers=\(n("\($0):sh", 20, 90)) \(ms($0, 400, 1800))"
      },
      { "job heartbeat ok workers=2 queued=\(n("\($0):q", 0, 6))" },
    ],
  ]

  static let warnings: [Template] = [
    {
      "slow query \(ms($0, 480, 1900)) table=\(one("\($0):table", ["events", "parcels", "shippers", "invoices"])) \(request($0))"
    },
    { "retrying upstream call attempt=2 reason=connection_reset \(request($0))" },
    { "rate limit near \(shipper($0)) used=\(n("\($0):used", 82, 97))%" },
    { "connection pool wait \(ms($0, 120, 700)) in_use=\(n("\($0):use", 18, 20))/20" },
  ]

  static let errors: [Template] = [
    {
      "upstream 502 from \(one("\($0):up", ["carrier-api", "postmill", "geo-tiles"])) after \(ms($0, 900, 5000)) \(request($0))"
    },
    { "unhandled rejection: socket hang up \(request($0))" },
    { "request failed 500 \(ms($0, 8, 60)) \(shipper($0)) \(request($0))" },
  ]

  /// What a service writes while an effect is making it worse. `rates` has its own fault's words.
  static let fault: [String: [(LogLevel, Template)]] = [
    "rates": [
      (
        .error,
        {
          "quote failed: currency table missing \(one("\($0):cur", ["SEK", "NOK", "DKK", "PLN", "CHF"])) \(shipper($0)) \(request($0))"
        }
      ),
      (.error, { "POST /v1/quotes 500 \(ms($0, 6, 22)) \(shipper($0)) \(request($0))" }),
      (.warning, { _ in "pricing-cache: currency-table has 4 of 31 currencies, no fallback configured" }),
    ],
    "webhooks": [
      (
        .error,
        {
          "delivery to \(one("\($0):host", hosts)) timed out after 30000ms attempt=\(n("\($0):attempt", 1, 5))"
        }
      ),
      (
        .warning,
        { "queue depth=\(n("\($0):depth", 40_000, 180_000)) oldest=\(n("\($0):old", 120, 720))s" }
      ),
    ],
  ]

  static let genericFault: [(LogLevel, Template)] = [
    (.error, { "request failed 503 \(ms($0, 2000, 9000)) \(request($0))" }),
    (.warning, { "health check slow \(ms($0, 900, 2400))" }),
  ]

  /// A line a handler writes about a request carries no level. A line about the process is info.
  static let requestWords = [
    "GET", "POST", "quote", "parcel", "delivered", "query", "geocoded", "rendered", "sent",
    "metered",
  ]

  static func faulty(_ effects: [Effect], _ serviceId: String, _ env: Env, _ at: Double) -> Bool {
    effects.contains {
      $0.serviceId == serviceId && $0.env == env && at >= $0.from && at < $0.to
    }
  }

  static func lines(_ service: Service, _ env: Env, _ second: Int64, _ effects: [Effect])
    -> [LogEntry]
  {
    let key = "\(service.id):\(env.rawValue):\(second)"
    let at = Double(second) * 1000
    let chance = (0.04 + (service.rps / 1840) * 0.36) * (envRate[env] ?? 1)
    let draw = Random.unit(key)
    var entries: [LogEntry] = []
    func add(_ level: LogLevel?, _ text: String) {
      entries.append(
        LogEntry(
          id: "\(key):\(entries.count)",
          at: at + Double(Random.between("\(key):\(entries.count):offset", 0, 999)),
          serviceId: service.id, level: level, text: text))
    }
    let templates = ordinary[service.id] ?? []
    if draw < chance {
      let kind = Random.unit("\(key):kind")
      if kind < 0.012 + service.errorRate * 4 {
        add(.error, Random.pick("\(key):e", errors)(key))
      } else if kind < 0.07 {
        add(.warning, Random.pick("\(key):w", warnings)(key))
      } else if !templates.isEmpty {
        let text = Random.pick("\(key):o", templates)(key)
        add(requestWords.contains { text.hasPrefix($0) } ? nil : .info, text)
      }
      if draw < chance * 0.2, !templates.isEmpty {
        add(nil, Random.pick("\(key):o2", templates)("\(key):2"))
      }
    }
    if faulty(effects, service.id, env, at) && Random.unit("\(key):fault") < 0.5 {
      let (level, template) = Random.pick("\(key):f", fault[service.id] ?? genericFault)
      add(level, template("\(key):f"))
    }
    return entries
  }

  /// Every line written in an environment from `from` up to `to`, oldest first.
  public static func between(
    _ services: [Service], _ env: Env, from: Double, to: Double, _ effects: [Effect]
  ) -> [LogEntry] {
    var entries: [LogEntry] = []
    var second = Int64((from / 1000).rounded(.up))
    while Double(second) * 1000 < to {
      for service in services { entries += lines(service, env, second, effects) }
      second += 1
    }
    return entries.sorted { $0.at < $1.at }
  }

  /// The lines of one service or every one, of a level or every one, holding a text.
  public static func filter(
    _ entries: [LogEntry], serviceId: String?, level: LogLevel?, query: String
  ) -> [LogEntry] {
    let query = query.trimmingCharacters(in: .whitespaces).lowercased()
    return entries.filter {
      (serviceId == nil || $0.serviceId == serviceId) && (level == nil || $0.level == level)
        && (query.isEmpty || $0.text.lowercased().contains(query))
    }
  }

  // MARK: A deploy's output

  typealias Script = [(share: Double, level: LogLevel?, text: String)]

  static func script(_ kind: StepKind, _ deploy: Deploy, _ name: String, _ traffic: Int) -> Script {
    let image = "registry.parcelwise.example/\(name):\(deploy.version)"
    switch kind {
    case .build:
      return [
        (0, .info, "Resolving \(image)"),
        (
          0.3, nil,
          "digest sha256:\(Random.token("\(deploy.id):digest", 12)) verified, signed by release-robot"
        ),
        (0.6, nil, "Pulling on \(deploy.env.rawValue) nodes"),
        (0.95, .info, "Image is on every node"),
      ]
    case .migrate:
      return [(0, .info, "Checking for schema migrations"), (0.5, nil, "No pending migrations")]
    case .canary:
      return [
        (0, .info, "Starting one canary instance of \(deploy.version)"),
        (0.4, nil, "Canary passed its readiness check"),
        (0.8, .info, "Sending 5% of traffic to the canary"),
      ]
    case .bake:
      return [
        (
          0, .info,
          "Baking for \(Int(deploy.bakeSeconds))s: comparing the canary with \(deploy.previousVersion ?? "the fleet")"
        ),
        (0.25, nil, "error rate within 0.2 points of baseline"),
        (0.5, nil, "p95 latency within 8% of baseline"),
        (0.75, nil, "no new error signatures in the canary’s logs"),
        (0.98, .info, "Canary analysis passed"),
      ]
    case .shift:
      return [
        (0, .warning, "Rolling back to \(deploy.version)"),
        (0.3, nil, "Instances of \(deploy.version) are still warm: reusing them"),
        (0.8, .info, "Half of traffic is back on \(deploy.version)"),
      ]
    case .rollout:
      return [
        (0, .info, "Rolling out to \(traffic)% of instances"),
        (0.45, nil, "new instances ready, draining the old ones for 20s"),
        (0.9, .info, "\(traffic)% of traffic is on \(deploy.version)"),
      ]
    case .verify:
      return [
        (0, .info, "Verifying health across all zones"),
        (0.4, nil, "eu-west-1a ok · eu-west-1b ok · eu-west-1c ok"),
        (0.9, .info, "\(name) \(deploy.version) is live in \(deploy.env.rawValue)"),
      ]
    }
  }

  /// The output a deploy has written by `now`. A failed deploy ends with why.
  public static func output(_ deploy: Deploy, name: String, at now: Double) -> [OutputLine] {
    let reading = Deploys.read(deploy, at: now)
    var lines: [OutputLine] = []
    var startMs = 0.0
    for (index, step) in reading.steps.enumerated() {
      let length = step.seconds * 1000
      for (share, level, text) in script(step.kind, deploy, name, step.traffic) {
        let offset = (startMs + share * length).rounded()
        if offset <= reading.elapsedMs && !(reading.status == .failed && index > reading.stepIndex)
        {
          lines.append(
            OutputLine(
              id: "\(deploy.id):\(index):\(lines.count)", offsetMs: offset, level: level,
              text: text))
        }
      }
      startMs += length
    }
    if reading.status == .failed {
      lines.append(
        OutputLine(
          id: "\(deploy.id):failed", offsetMs: reading.elapsedMs, level: .error,
          text:
            "Readiness check failed on 2 of 3 new instances: /healthz answered 503 for 30s. Old instances kept all traffic."
        ))
    }
    if deploy.cancelledAt != nil {
      lines.append(
        OutputLine(
          id: "\(deploy.id):cancelled", offsetMs: reading.elapsedMs, level: .warning,
          text: "Stopped by a rollback before it finished."))
    }
    return lines
  }
}
