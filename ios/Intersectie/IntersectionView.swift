import SwiftUI

// Aceleași culori ca interfața web și aplicația Android.
extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 0xFF) / 255,
                  green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255)
    }
}

private let bgColor = Color(hex: 0x0B1420)
private let cardColor = Color(hex: 0x111F2E)
private let cardBorder = Color(hex: 0x1E3245)
private let roadColor = Color(hex: 0x253546)
private let panelColor = Color(hex: 0x0E1924)
private let textMain = Color(hex: 0xDFEAF5)
private let textMuted = Color(hex: 0x8EA5BD)
private let accent = Color(hex: 0x5BE0BE)
private let lampRed = Color(hex: 0xFF6B6B)
private let lampYellow = Color(hex: 0xFFD166)
private let lampGreen = Color(hex: 0x5BE0BE)
private let lampOff = Color(hex: 0x2B3846)
private let danger = Color(hex: 0xFF6B6B)
private let warning = Color(hex: 0xFFD166)

private let directions = ["N", "S", "E", "W"]
private let directionNames = ["N": "Nord", "S": "Sud", "E": "Est", "W": "Vest"]
private let phaseNames = [
    "NS_GREEN": "VERDE N–S", "NS_YELLOW": "GALBEN N–S",
    "EW_GREEN": "VERDE E–V", "EW_YELLOW": "GALBEN E–V",
    "ALL_RED_NS": "ROȘU TOTAL", "ALL_RED_EW": "ROȘU TOTAL",
    "FLASH": "AVARIE · GALBEN INTERMITENT",
]

struct IntersectionView: View {
    @ObservedObject var vm: TrafficViewModel
    @State private var showSettings = false
    @State private var addressText = ""

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                header
                if let s = vm.state {
                    if !vm.connected { DisconnectedBanner(error: vm.connectionError) }
                    IntersectionCard(s: s)
                    QueuesCard(s: s)
                    ManualCard(s: s, vm: vm)
                    ModeCard(s: s, vm: vm)
                } else {
                    connectionCard
                }
                Text("Server: \(vm.serverUrl)")
                    .font(.system(size: 12)).foregroundColor(textMuted)
                    .padding(.top, 4).padding(.bottom, 8)
            }
            .padding(.horizontal, 16).padding(.vertical, 12)
        }
        .scrollDismissesKeyboard(.interactively)
        .background(bgColor.ignoresSafeArea())
        .foregroundColor(textMain)
        .tint(accent)
        .overlay(alignment: .bottom) { toast }
        .onAppear { vm.startPolling() }
        .alert("Adresa serverului", isPresented: $showSettings) {
            TextField("IP:port", text: $addressText)
                .autocorrectionDisabled()
                #if os(iOS)
                .keyboardType(.URL)
                .textInputAutocapitalization(.never)
                #endif
            Button("Salvează") { vm.changeAddress(addressText) }
            Button("Renunță", role: .cancel) {}
        } message: {
            Text("IP-ul Mac-ului pe care rulează serverul și portul 1880, de exemplu 192.168.1.20:1880. iPhone-ul trebuie să fie în aceeași rețea Wi-Fi (sau în Tailscale).")
        }
    }

    private func openSettings() {
        addressText = vm.address
        showSettings = true
    }

    private var header: some View {
        HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 4) {
                Text("SMIOTI / PROIECT 04")
                    .font(.system(size: 11)).kerning(2).foregroundColor(accent)
                Text("Intersecție adaptivă").font(.system(size: 24, weight: .bold))
                StatusChip(vm: vm).padding(.top, 2)
            }
            Spacer()
            Button(action: openSettings) {
                Image(systemName: "gearshape.fill").font(.system(size: 20)).foregroundColor(textMuted)
            }
            .accessibilityLabel("Adresa serverului")
            .padding(8)
        }
    }

    private var connectionCard: some View {
        Card(title: "Conectare la server") {
            Text(vm.connectionError == nil
                 ? "Mă conectez la \(vm.serverUrl)…"
                 : "Nu mă pot conecta la \(vm.serverUrl).\n(\(vm.connectionError ?? ""))")
                .foregroundColor(textMuted)
            Text("• Pornește serverul pe Mac (porneste.command).\n• iPhone-ul și Mac-ul trebuie să fie în aceeași rețea Wi-Fi; adresa este IP-ul Mac-ului, de exemplu 192.168.1.20:1880.\n• De la distanță merge IP-ul Tailscale al Mac-ului, cu portul 1880.\n• La prima pornire, permite accesul la „Rețeaua locală” când îl cere iOS.")
                .font(.system(size: 13)).foregroundColor(textMuted)
            Button("Schimbă adresa", action: openSettings).buttonStyle(.borderedProminent)
        }
    }

    @ViewBuilder private var toast: some View {
        if let message = vm.message {
            Text(message)
                .font(.system(size: 14))
                .foregroundColor(textMain)
                .padding(14)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color(hex: 0x1E3245), in: RoundedRectangle(cornerRadius: 12))
                .padding(16)
                .transition(.move(edge: .bottom).combined(with: .opacity))
                .onTapGesture { vm.message = nil }
                .task(id: message) {
                    try? await Task.sleep(nanoseconds: 3_000_000_000)
                    withAnimation { if vm.message == message { vm.message = nil } }
                }
        }
    }
}

private struct StatusChip: View {
    @ObservedObject var vm: TrafficViewModel

    var body: some View {
        let (text, color): (String, Color) = {
            guard vm.connected else { return ("DECONECTAT", danger) }
            guard let s = vm.state else { return ("SE CONECTEAZĂ…", textMuted) }
            if s.fault != nil { return ("PROTECȚIE · ROȘU TOTAL", danger) }
            if s.manual != "auto" { return ("● CONTROL MANUAL", warning) }
            if s.mode == "simulation" { return ("● SIMULARE LIVE", accent) }
            return ("● SENZORI LIVE", accent)
        }()
        Text(text)
            .font(.system(size: 12, weight: .semibold)).foregroundColor(color)
            .padding(.horizontal, 12).padding(.vertical, 6)
            .background(color.opacity(0.14), in: Capsule())
    }
}

private struct Card<Content: View>: View {
    let title: String
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title).font(.system(size: 17, weight: .semibold))
            content
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(cardColor, in: RoundedRectangle(cornerRadius: 16))
        .overlay(RoundedRectangle(cornerRadius: 16).stroke(cardBorder, lineWidth: 1))
    }
}

private struct DisconnectedBanner: View {
    let error: String?

    var body: some View {
        Text("Legătura cu serverul s-a întrerupt" + (error.map { " (\($0))" } ?? "") + ". Valorile de mai jos sunt vechi.")
            .font(.system(size: 13)).foregroundColor(danger)
            .padding(12)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(danger.opacity(0.12), in: RoundedRectangle(cornerRadius: 12))
    }
}

// MARK: - Intersecția

private struct IntersectionCard: View {
    let s: TrafficState

    var body: some View {
        Card(title: "Intersecție în timp real") {
            ZStack {
                Canvas { ctx, size in
                    let road = min(size.width, size.height) * 0.34
                    ctx.fill(Path(CGRect(x: (size.width - road) / 2, y: 0, width: road, height: size.height)), with: .color(roadColor))
                    ctx.fill(Path(CGRect(x: 0, y: (size.height - road) / 2, width: size.width, height: road)), with: .color(roadColor))
                }
                SignalHead(dir: "N", light: s.lights["N"], horizontal: true).placed(.top)
                SignalHead(dir: "S", light: s.lights["S"], horizontal: true).placed(.bottom)
                SignalHead(dir: "W", light: s.lights["W"], horizontal: false).placed(.leading)
                SignalHead(dir: "E", light: s.lights["E"], horizontal: false).placed(.trailing)
                // Semafoarele de pietoni: Vest + Est (verde cu Nord–Sud), Nord + Sud (verde cu Est–Vest).
                // Așezate în colțuri, ca în interfața web, ca să nu acopere semafoarele de mașini.
                if let p = s.pedestrians["N"] { PedestrianHead(label: "Pietoni N", state: p, blink: s.pedestriansBlink).placed(.topLeading) }
                if let p = s.pedestrians["W"] { PedestrianHead(label: "Pietoni V", state: p, blink: s.pedestriansBlink).placed(.bottomLeading, bottom: 52) }
                if let p = s.pedestrians["E"] { PedestrianHead(label: "Pietoni E", state: p, blink: s.pedestriansBlink).placed(.bottomTrailing, bottom: 52) }
                if let p = s.pedestrians["S"] { PedestrianHead(label: "Pietoni S", state: p, blink: s.pedestriansBlink).placed(.bottomLeading) }

                VStack(spacing: 0) {
                    let (big, label): (String, String) = {
                        if let fault = s.fault { return ("!", fault) }
                        if s.held { return ("M", "menținut manual") }
                        return ("\(s.remaining)", "secunde rămase")
                    }()
                    Text(phaseNames[s.phase] ?? s.phase).font(.system(size: 12)).foregroundColor(textMuted)
                    Text(big).font(.system(size: 44, weight: .bold)).monospacedDigit()
                    Text(label).font(.system(size: 12)).foregroundColor(textMuted)
                        .multilineTextAlignment(.center).frame(maxWidth: 140)
                }
            }
            .frame(height: 300)

            HStack(spacing: 8) {
                Metric(label: "Verde N–S", value: "\(s.greenNS) s")
                Metric(label: "Verde E–V", value: "\(s.greenEW) s")
                Metric(label: "Cicluri", value: "\(s.cycle)")
            }
        }
    }
}

private extension View {
    /// Așază un element într-o margine sau un colț al intersecției, la 6 pt de bordură.
    func placed(_ alignment: Alignment, bottom: CGFloat = 6) -> some View {
        padding(EdgeInsets(top: 6, leading: 6, bottom: bottom, trailing: 6))
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: alignment)
    }
}

private struct SignalHead: View {
    let dir: String
    let light: String?
    let horizontal: Bool

    var body: some View {
        VStack(spacing: 4) {
            Text(directionNames[dir] ?? dir).font(.system(size: 11, weight: .semibold))
            if horizontal {
                HStack(spacing: 5) { lamps }
            } else {
                VStack(spacing: 5) { lamps }
            }
        }
        .padding(.horizontal, 8).padding(.vertical, 6)
        .background(panelColor, in: RoundedRectangle(cornerRadius: 10))
    }

    @ViewBuilder private var lamps: some View {
        Lamp(color: lampRed, on: light == "red")
        Lamp(color: lampYellow, on: light == "yellow")
        Lamp(color: lampGreen, on: light == "green")
    }
}

/// Semafor de pietoni: doar roșu și verde; "off" = ambele stinse (avarie). `blink` = verdele clipește.
private struct PedestrianHead: View {
    let label: String
    let state: String
    let blink: Bool

    var body: some View {
        HStack(spacing: 5) {
            Text(label).font(.system(size: 10)).foregroundColor(textMuted)
            Lamp(color: lampRed, on: state == "red")
            if blink && state == "green" {
                // Alternează la fiecare 0,5 s, ca pe machetă.
                TimelineView(.periodic(from: .now, by: 0.5)) { t in
                    Lamp(color: lampGreen, on: Int(t.date.timeIntervalSinceReferenceDate * 2) % 2 == 0)
                }
            } else {
                Lamp(color: lampGreen, on: state == "green")
            }
        }
        .padding(.horizontal, 8).padding(.vertical, 6)
        .background(panelColor, in: RoundedRectangle(cornerRadius: 10))
    }
}

private struct Lamp: View {
    let color: Color
    let on: Bool

    var body: some View {
        Circle().fill(on ? color : lampOff).frame(width: 14, height: 14)
    }
}

private struct Metric: View {
    let label: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label).font(.system(size: 11)).foregroundColor(textMuted)
            Text(value).font(.system(size: 18, weight: .bold))
        }
        .padding(10)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(panelColor, in: RoundedRectangle(cornerRadius: 12))
    }
}

// MARK: - Cozi și grafic

private struct QueuesCard: View {
    let s: TrafficState

    var body: some View {
        let hardware = s.mode == "hardware"
        Card(title: hardware ? "Senzori" : "Lungimea coloanelor") {
            ForEach(directions, id: \.self) { d in
                let q = s.queues[d] ?? 0
                HStack(spacing: 0) {
                    Text(directionNames[d] ?? d).frame(width: 52, alignment: .leading)
                    if hardware {
                        let car = q > 0
                        Text(car ? "Mașină" : "Liber")
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(car ? bgColor : textMuted)
                            .padding(.horizontal, 12).padding(.vertical, 4)
                            .background(car ? accent : lampOff, in: Capsule())
                        Spacer()
                    } else {
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Capsule().fill(lampOff)
                                Capsule().fill(accent)
                                    .frame(width: geo.size.width * min(max(Double(q) / 30, 0), 1))
                            }
                        }
                        .frame(height: 8)
                        Text("\(q) auto / \(s.lengths[d] ?? 0) m")
                            .font(.system(size: 12))
                            .frame(width: 92, alignment: .leading)
                            .padding(.leading, 10)
                    }
                }
            }
            HistoryChart(history: s.history).frame(height: 90)
            Text("Total mașini · ultimele 5 minute").font(.system(size: 12)).foregroundColor(textMuted)
        }
    }
}

private struct HistoryChart: View {
    let history: [HistoryPoint]

    var body: some View {
        Canvas { ctx, size in
            for i in 0...2 {
                let y = size.height * CGFloat(i) / 2
                var line = Path()
                line.move(to: CGPoint(x: 0, y: y))
                line.addLine(to: CGPoint(x: size.width, y: y))
                ctx.stroke(line, with: .color(cardBorder), lineWidth: 1)
            }
            guard history.count >= 2 else { return }
            let totals = history.map(\.total)
            let maxValue = CGFloat(max(10, totals.max() ?? 0))
            var path = Path()
            for (i, v) in totals.enumerated() {
                // Ca în interfața web: 60 de puncte (5 min) pe toată lățimea.
                let p = CGPoint(x: size.width * CGFloat(i) / 59,
                                y: size.height * (0.95 - CGFloat(v) / maxValue * 0.9))
                if i == 0 { path.move(to: p) } else { path.addLine(to: p) }
            }
            ctx.stroke(path, with: .color(accent), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
        }
    }
}

// MARK: - Comenzi

private struct ManualCard: View {
    let s: TrafficState
    @ObservedObject var vm: TrafficViewModel

    var body: some View {
        Card(title: "Control manual semafoare") {
            Text("Forțează starea semafoarelor. Schimbările trec mereu prin galben și roșu total; un defect de senzori are prioritate și impune roșu total.")
                .font(.system(size: 13)).foregroundColor(textMuted)
            FlowLayout(spacing: 8) {
                ChoiceButton(text: "Automat", selected: s.manual == "auto", enabled: !vm.busy) { vm.manual("auto") }
                ChoiceButton(text: "Roșu total", selected: s.manual == "allRed", enabled: !vm.busy) { vm.manual("allRed") }
                ChoiceButton(text: "Avarie", selected: s.manual == "flash", enabled: !vm.busy) { vm.manual("flash") }
                ChoiceButton(text: "Verde N–S", selected: s.manual == "NS", enabled: !vm.busy) { vm.manual("NS") }
                ChoiceButton(text: "Verde E–V", selected: s.manual == "EW", enabled: !vm.busy) { vm.manual("EW") }
            }
        }
    }
}

private struct ModeCard: View {
    let s: TrafficState
    @ObservedObject var vm: TrafficViewModel
    @State private var minText = ""
    @State private var maxText = ""

    var body: some View {
        Card(title: "Mod de funcționare") {
            FlowLayout(spacing: 8) {
                ChoiceButton(text: "Simulare", selected: s.mode == "simulation", enabled: !vm.busy) { vm.mode("simulation") }
                ChoiceButton(text: "Senzori Arduino", selected: s.mode == "hardware", enabled: !vm.busy) { vm.mode("hardware") }
            }
            if s.mode == "simulation" {
                Text("Laborator de trafic: schimbă aglomerația și observă durata următoarei faze verzi.")
                    .font(.system(size: 13)).foregroundColor(textMuted)
                FlowLayout(spacing: 8) {
                    ChoiceButton(text: "Aglomerat N–S", selected: false, enabled: !vm.busy) { vm.scenario(n: 20, s: 16, e: 3, w: 2) }
                    ChoiceButton(text: "Aglomerat E–V", selected: false, enabled: !vm.busy) { vm.scenario(n: 3, s: 2, e: 20, w: 16) }
                    ChoiceButton(text: "Echilibrat", selected: false, enabled: !vm.busy) { vm.scenario(n: 8, s: 8, e: 8, w: 8) }
                }
            } else {
                Text("Cu senzorii Arduino: dacă e mașină doar pe direcția cu roșu, verdele se închide imediat; altfel fiecare verde durează „verdele minim”.")
                    .font(.system(size: 13)).foregroundColor(textMuted)
            }

            HStack(spacing: 8) {
                NumberField(label: "Verde minim (s)", text: $minText)
                NumberField(label: "Verde maxim (s)", text: $maxText)
            }
            let min = Int(minText), max = Int(maxText)
            Button("Salvează") {
                if let min, let max { vm.config(minGreen: min, maxGreen: max) }
            }
            .buttonStyle(.borderedProminent)
            .disabled(vm.busy || min == nil || max == nil)
            Text("Verde minim 5–60 s, verde maxim 5–90 s, iar maximul nu poate fi sub minim.")
                .font(.system(size: 12)).foregroundColor(textMuted)
        }
        .onAppear {
            if minText.isEmpty { minText = "\(s.minGreen)" }
            if maxText.isEmpty { maxText = "\(s.maxGreen)" }
        }
    }
}

private struct NumberField: View {
    let label: String
    @Binding var text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label).font(.system(size: 12)).foregroundColor(textMuted)
            TextField("", text: $text)
                #if os(iOS)
                .keyboardType(.numberPad)
                #endif
                .padding(10)
                .background(panelColor, in: RoundedRectangle(cornerRadius: 10))
                .overlay(RoundedRectangle(cornerRadius: 10).stroke(cardBorder, lineWidth: 1))
                .onChange(of: text) { value in
                    let digits = String(value.filter(\.isNumber).prefix(2))
                    if digits != value { text = digits }
                }
        }
        .frame(maxWidth: .infinity)
    }
}

private struct ChoiceButton: View {
    let text: String
    let selected: Bool
    let enabled: Bool
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(text)
                .font(.system(size: 14, weight: .medium))
                .padding(.horizontal, 16).padding(.vertical, 10)
                .foregroundColor(selected ? bgColor : textMain)
                .background(selected ? accent : Color.clear, in: Capsule())
                .overlay(Capsule().stroke(selected ? accent : cardBorder, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
        .opacity(enabled ? 1 : 0.5)
    }
}

/// Echivalentul lui FlowRow din Compose: pune butoanele pe rânduri, trecând la rândul următor când nu mai încap.
private struct FlowLayout: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let rows = arrange(width: proposal.width ?? .infinity, subviews: subviews)
        let width = rows.map { $0.width }.max() ?? 0
        let height = rows.map(\.height).reduce(0, +) + spacing * CGFloat(max(rows.count - 1, 0))
        return CGSize(width: proposal.width ?? width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var y = bounds.minY
        for row in arrange(width: bounds.width, subviews: subviews) {
            var x = bounds.minX
            for index in row.items {
                let size = subviews[index].sizeThatFits(.unspecified)
                subviews[index].place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
                x += size.width + spacing
            }
            y += row.height + spacing
        }
    }

    private struct Row { var items: [Int] = []; var width: CGFloat = 0; var height: CGFloat = 0 }

    private func arrange(width: CGFloat, subviews: Subviews) -> [Row] {
        var rows: [Row] = []
        var current = Row()
        for (index, subview) in subviews.enumerated() {
            let size = subview.sizeThatFits(.unspecified)
            let needed = current.items.isEmpty ? size.width : current.width + spacing + size.width
            if needed > width && !current.items.isEmpty {
                rows.append(current)
                current = Row()
            }
            current.width = current.items.isEmpty ? size.width : current.width + spacing + size.width
            current.height = max(current.height, size.height)
            current.items.append(index)
        }
        if !current.items.isEmpty { rows.append(current) }
        return rows
    }
}
