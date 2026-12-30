import Cordova
import UIKit

/// Verbindet die Weboberfläche mit Vollversion.swift.
@objc(ZeigewerkKauf)
class ZeigewerkKauf: CDVPlugin {
    private var shop: Vollversion?
    private var watcher: String?

    // Apple verlangt, dass schon beim Start auf Käufe gehört wird, sonst gehen sie an der App vorbei.
    override func pluginInitialize() {
        Task { @MainActor in
            let shop = self.store()
            shop.listen { [weak self] stand in self?.tell(stand) }
        }
    }
    @MainActor private func store() -> Vollversion {
        if let shop { return shop }
        let new = Vollversion(); shop = new; return new
    }
    private func tell(_ stand: Vollversion.Stand) {
        guard let id = watcher else { return }
        let result = CDVPluginResult(status: .ok, messageAs: ["state": stand.state, "env": stand.env])
        result.setKeepCallbackAs(true)
        commandDelegate.send(result, callbackId: id)
    }
    private func run(_ command: CDVInvokedUrlCommand, _ job: @escaping @MainActor (Vollversion) async throws -> CDVPluginResult) {
        Task { @MainActor in
            var result: CDVPluginResult
            do { result = try await job(self.store()) } catch {
                result = CDVPluginResult(status: .error, messageAs: (error as? Vollversion.Fehler ?? .failed).rawValue)
            }
            self.commandDelegate.send(result, callbackId: command.callbackId)
        }
    }
    private func answer(_ result: String, _ stand: Vollversion.Stand) -> CDVPluginResult {
        CDVPluginResult(status: .ok, messageAs: ["result": result, "state": stand.state, "env": stand.env])
    }

    @objc(watch:)
    func watch(_ command: CDVInvokedUrlCommand) {
        watcher = command.callbackId
        Task { @MainActor in self.tell(await self.store().status()) }
    }
    @objc(price:)
    func price(_ command: CDVInvokedUrlCommand) {
        run(command) { CDVPluginResult(status: .ok, messageAs: try await $0.price()) }
    }
    @objc(buy:)
    func buy(_ command: CDVInvokedUrlCommand) {
        run(command) { shop in
            let result = try await shop.buy(in: self.viewController.view.window?.windowScene)
            return self.answer(result, await shop.status())
        }
    }
    @objc(restore:)
    func restore(_ command: CDVInvokedUrlCommand) {
        run(command) { shop in
            let result = try await shop.restore()
            return self.answer(result, await shop.status())
        }
    }
}
