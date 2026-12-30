import StoreKitTest
import XCTest
@testable import KaufProbe

/// Ein Kauf von vorn bis hinten: Preis, Kauf, zweiter App-Start, Genehmigung, Erstattung.
@MainActor
final class KaufTests: XCTestCase {
    private var session: SKTestSession!

    override func setUp() async throws {
        session = try SKTestSession(configurationFileNamed: "Zeigewerk")
        session.resetToDefaultState()
        session.disableDialogs = true
        session.clearTransactions()
    }
    private func warten(_ was: String, _ ok: () async -> Bool) async throws {
        for _ in 0..<60 { if await ok() { return }; try await Task.sleep(nanoseconds: 250_000_000) }
        XCTFail(was)
    }

    func testPreisUndKauf() async throws {
        let shop = Vollversion()
        let vorher = await shop.status()
        XCTAssertEqual(vorher.state, "none")
        let preis = try await shop.price()
        XCTAssertTrue(preis.contains("1,99"), preis)
        let ergebnis = try await shop.buy(in: nil)
        XCTAssertEqual(ergebnis, "owned")
        let nachher = await shop.status()
        XCTAssertEqual(nachher, .init(state: "owned", env: "Xcode"))
        let neuerStart = await Vollversion().status()
        XCTAssertEqual(neuerStart.state, "owned")
    }
    func testGenehmigung() async throws {
        session.askToBuyEnabled = true
        let shop = Vollversion()
        var gemeldet = ""
        shop.listen { gemeldet = $0.state }
        let ergebnis = try await shop.buy(in: nil)
        XCTAssertEqual(ergebnis, "pending")
        let offen = await shop.status()
        XCTAssertEqual(offen.state, "none")
        let kauf = try XCTUnwrap(session.allTransactions().first)
        try session.approveAskToBuyTransaction(identifier: kauf.identifier)
        try await warten("Genehmigung kommt nicht an") { gemeldet == "owned" }
    }
    func testErstattung() async throws {
        let shop = Vollversion()
        _ = try await shop.buy(in: nil)
        let kauf = try XCTUnwrap(session.allTransactions().first)
        try session.refundTransaction(identifier: kauf.identifier)
        try await warten("Erstattung sperrt nicht") { await shop.status().state == "revoked" }
    }
}
