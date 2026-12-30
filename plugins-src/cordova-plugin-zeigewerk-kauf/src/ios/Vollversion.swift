import Foundation
import StoreKit
import UIKit

/* Kauf der Vollversion mit StoreKit 2, ohne Cordova. So lässt sich die Datei auch für sich testen (tests/ios/kauf).
   Es gilt nur, was Apple signiert hat. Der Stand liegt beim System und ist ohne Internet lesbar. */
@MainActor
final class Vollversion {
    nonisolated static let kennung = "de.wisdompeak.zeigewerk.vollversion" // in App Store Connect nicht mehr änderbar

    struct Stand: Equatable {
        var state: String // owned, revoked, none
        var env = ""      // Production, Sandbox, Xcode
    }
    enum Fehler: String, Error { case offline, unavailable, notallowed, failed }

    private var updates: Task<Void, Never>?
    deinit { updates?.cancel() }

    /// Käufe, die außerhalb des Kaufdialogs ankommen: Genehmigung durch Eltern, anderes Gerät, Erstattung.
    func listen(_ change: @escaping @MainActor (Stand) -> Void) {
        updates?.cancel()
        updates = Task { [weak self] in
            for await result in Transaction.updates {
                guard case .verified(let transaction) = result, transaction.productID == Self.kennung else { continue }
                await transaction.finish()
                guard let stand = await self?.status() else { return }
                change(stand)
            }
        }
    }

    func status() async -> Stand {
        for await result in Transaction.currentEntitlements {
            if case .verified(let transaction) = result, transaction.productID == Self.kennung { return Self.stand(transaction) }
        }
        if case .verified(let transaction)? = await Transaction.latest(for: Self.kennung) { return Self.stand(transaction) }
        return Stand(state: "none")
    }
    private static func stand(_ transaction: Transaction) -> Stand {
        Stand(state: transaction.revocationDate == nil ? "owned" : "revoked", env: transaction.environment.rawValue)
    }

    private func product() async throws -> Product {
        do {
            guard let product = try await Product.products(for: [Self.kennung]).first else { throw Fehler.unavailable }
            return product
        } catch { throw Self.fehler(error) }
    }
    func price() async throws -> String { try await product().displayPrice }

    /// Ergebnis: owned, cancelled oder pending
    func buy(in scene: UIScene?) async throws -> String {
        guard AppStore.canMakePayments else { throw Fehler.notallowed }
        let product = try await product()
        do {
            let result: Product.PurchaseResult
            if #available(iOS 17.0, *), let scene { result = try await product.purchase(confirmIn: scene) } else { result = try await product.purchase() }
            switch result {
            case .success(.verified(let transaction)):
                await transaction.finish()
                return "owned"
            case .success(.unverified): throw Fehler.failed
            case .userCancelled: return "cancelled"
            case .pending: return "pending"
            @unknown default: throw Fehler.failed
            }
        } catch StoreKitError.userCancelled { return "cancelled" } catch { throw Self.fehler(error) }
    }

    /// Fragt den App Store ausdrücklich ab. Kann nach dem Apple-Konto fragen, deshalb nur auf Wunsch.
    func restore() async throws -> String {
        do { try await AppStore.sync() } catch StoreKitError.userCancelled { return "cancelled" } catch { throw Self.fehler(error) }
        return await status().state == "owned" ? "owned" : "none"
    }

    private static func fehler(_ error: Error) -> Fehler {
        if let known = error as? Fehler { return known }
        if case StoreKitError.networkError = error { return .offline }
        if case StoreKitError.notAvailableInStorefront = error { return .unavailable }
        if case Product.PurchaseError.productUnavailable = error { return .unavailable }
        if case Product.PurchaseError.purchaseNotAllowed = error { return .notallowed }
        return error is URLError ? .offline : .failed
    }
}
