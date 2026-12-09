import SwiftUI

@main
struct IntersectieApp: App {
    @StateObject private var viewModel = TrafficViewModel()
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            IntersectionView(vm: viewModel)
                .preferredColorScheme(.dark)
        }
        // Citește serverul doar cât timp aplicația e pe ecran, ca să nu consume baterie în fundal.
        .onChange(of: scenePhase) { phase in
            if phase == .active { viewModel.startPolling() } else { viewModel.stopPolling() }
        }
    }
}
