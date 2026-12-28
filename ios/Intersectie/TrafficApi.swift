import Foundation

/// Un punct din istoric (salvat de server la fiecare 5 s): mașini pe fiecare direcție.
struct HistoryPoint {
    let n: Int, s: Int, e: Int, w: Int
    var total: Int { n + s + e + w }
}

/// Starea intersecției, exact ce trimite serverul pe GET /api/state.
struct TrafficState {
    let mode: String                    // "simulation" sau "hardware"
    let manual: String                  // "auto", "allRed", "flash", "NS", "EW"
    let held: Bool                      // faza manuală este menținută
    let phase: String                   // NS_GREEN, NS_YELLOW, ALL_RED_EW, EW_GREEN, EW_YELLOW, ALL_RED_NS, FLASH
    let remaining: Int
    let queues: [String: Int]           // N, S, E, W
    let lengths: [String: Int]          // metri
    let lights: [String: String]        // red, yellow, green, off
    let pedestrians: [String: String]   // semafoare de pietoni (de ex. "W"): red, green, off
    let pedestriansBlink: Bool          // verdele pietonilor clipește (cât mașinile au galben)
    let minGreen: Int
    let maxGreen: Int
    let greenNS: Int
    let greenEW: Int
    let cycle: Int
    let fault: String?
    let history: [HistoryPoint]
}

struct ApiError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

/// Legătura cu serverul Node-RED de pe PC: GET /api/state și POST /api/control.
struct TrafficApi {
    let baseUrl: String

    init(address: String) {
        baseUrl = TrafficApi.normalize(address)
    }

    func state() async throws -> TrafficState {
        try parse(try await request("GET", "/api/state", body: nil))
    }

    func command(_ body: [String: Any]) async throws -> TrafficState {
        try parse(try await request("POST", "/api/control", body: body))
    }

    private func request(_ method: String, _ path: String, body: [String: Any]?) async throws -> [String: Any] {
        guard let url = URL(string: baseUrl + path) else {
            throw ApiError(message: "Adresă invalidă: \(baseUrl)")
        }
        var req = URLRequest(url: url, timeoutInterval: 3)
        req.httpMethod = method
        if let body {
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await URLSession.shared.data(for: req)
        let code = (response as? HTTPURLResponse)?.statusCode ?? 0
        let json = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any]
        guard (200...299).contains(code) else {
            throw ApiError(message: (json?["error"] as? String) ?? "Serverul a răspuns cu HTTP \(code)")
        }
        guard let json else { throw ApiError(message: "Răspuns invalid de la server") }
        return json
    }

    private func parse(_ j: [String: Any]) throws -> TrafficState {
        let dirs = ["N", "S", "E", "W"]
        func int(_ o: [String: Any]?, _ key: String, _ fallback: Int = 0) -> Int {
            (o?[key] as? NSNumber)?.intValue ?? fallback
        }
        func ints(_ key: String) -> [String: Int] {
            let o = j[key] as? [String: Any]
            return Dictionary(uniqueKeysWithValues: dirs.map { ($0, int(o, $0)) })
        }
        guard let mode = j["mode"] as? String, let phase = j["phase"] as? String else {
            throw ApiError(message: "Răspuns invalid de la server")
        }
        let config = j["config"] as? [String: Any]
        let lights = j["lights"] as? [String: Any]
        let peds = (j["pedestrians"] as? [String: Any]) ?? [:]
        let history = (j["history"] as? [[String: Any]]) ?? []
        return TrafficState(
            mode: mode,
            manual: (j["manual"] as? String) ?? "auto",
            held: (j["held"] as? Bool) ?? false,
            phase: phase,
            remaining: int(j, "remaining"),
            queues: ints("queues"),
            lengths: ints("lengths"),
            lights: Dictionary(uniqueKeysWithValues: dirs.map { ($0, (lights?[$0] as? String) ?? "red") }),
            pedestrians: peds.mapValues { ($0 as? String) ?? "red" },
            pedestriansBlink: (j["pedestriansBlink"] as? Bool) ?? false,
            minGreen: int(config, "minGreen", 8),
            maxGreen: int(config, "maxGreen", 30),
            greenNS: int(j, "greenNS"),
            greenEW: int(j, "greenEW"),
            cycle: int(j, "cycle"),
            fault: j["fault"] as? String,
            history: history.map { HistoryPoint(n: int($0, "N"), s: int($0, "S"), e: int($0, "E"), w: int($0, "W")) }
        )
    }

    /// "192.168.1.20:1880" → "http://192.168.1.20:1880"
    static func normalize(_ address: String) -> String {
        var s = address.trimmingCharacters(in: .whitespacesAndNewlines)
        while s.hasSuffix("/") { s.removeLast() }
        if !s.hasPrefix("http://") && !s.hasPrefix("https://") { s = "http://" + s }
        return s
    }
}
