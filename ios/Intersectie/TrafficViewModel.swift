import Foundation

/// Ține starea ecranului: citește serverul o dată pe secundă și trimite comenzile.
@MainActor
final class TrafficViewModel: ObservableObject {
    /// Pe iPhone nu există „adb reverse”: se pune IP-ul Mac-ului (aceeași rețea Wi-Fi sau Tailscale).
    static let defaultAddress = "192.168.1.20:1880"
    private static let addressKey = "adresa"

    @Published private(set) var address: String
    @Published private(set) var state: TrafficState?
    @Published private(set) var connected = false
    @Published private(set) var connectionError: String?
    @Published private(set) var busy = false
    /// Mesaj scurt afișat jos pe ecran după o comandă.
    @Published var message: String?

    private var api: TrafficApi
    private var polling: Task<Void, Never>?

    var serverUrl: String { api.baseUrl }

    init() {
        let saved = UserDefaults.standard.string(forKey: Self.addressKey) ?? Self.defaultAddress
        address = saved
        api = TrafficApi(address: saved)
    }

    /// Pornește citirea periodică (cât timp aplicația e pe ecran).
    func startPolling() {
        guard polling == nil else { return }
        polling = Task { [weak self] in
            while !Task.isCancelled {
                await self?.refresh()
                try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
        }
    }

    func stopPolling() {
        polling?.cancel()
        polling = nil
    }

    private func refresh() async {
        let current = api
        do {
            let s = try await current.state()
            guard current.baseUrl == api.baseUrl else { return }
            state = s
            connected = true
            connectionError = nil
        } catch {
            guard current.baseUrl == api.baseUrl else { return }
            connected = false
            connectionError = error.localizedDescription
        }
    }

    func changeAddress(_ newAddress: String) {
        let trimmed = newAddress.trimmingCharacters(in: .whitespacesAndNewlines)
        let a = trimmed.isEmpty ? Self.defaultAddress : trimmed
        address = a
        UserDefaults.standard.set(a, forKey: Self.addressKey)
        api = TrafficApi(address: a)
        state = nil
        connected = false
        connectionError = nil
        Task { await refresh() }
    }

    private func send(_ body: [String: Any], ok: String) {
        let current = api
        Task {
            busy = true
            defer { busy = false }
            do {
                state = try await current.command(body)
                connected = true
                message = ok
            } catch {
                message = error.localizedDescription
            }
        }
    }

    func manual(_ target: String) {
        send(["action": "manual", "target": target],
             ok: target == "auto" ? "Revenire la funcționarea automată."
                 : "Comandă trimisă. Tranziția se face prin galben și roșu total.")
    }

    func mode(_ mode: String) {
        send(["action": "mode", "mode": mode],
             ok: mode == "hardware" ? "Mod „Senzori Arduino” activat." : "Mod „Simulare” activat.")
    }

    func scenario(n: Int, s: Int, e: Int, w: Int) {
        send(["action": "queues", "queues": ["N": n, "S": s, "E": e, "W": w]],
             ok: "Scenariu aplicat. Urmărește durata următoarei faze verzi.")
    }

    func config(minGreen: Int, maxGreen: Int) {
        send(["action": "config", "config": ["minGreen": minGreen, "maxGreen": maxGreen]],
             ok: "Salvat. Parametrii se aplică fazelor următoare.")
    }
}
