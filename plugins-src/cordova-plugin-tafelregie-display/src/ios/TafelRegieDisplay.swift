import Cordova
import Security
import UIKit

/* Versuch: zeigt fertige Bilder auf einem externen Bildschirm.
   Bis iOS 26 verbindet das System die Szene von selbst, das Plugin hängt sein Fenster per Benachrichtigung ein.
   Mit dem iOS-27-SDK muss die App sie über UISceneAccessory anmelden:
   https://developer.apple.com/documentation/uikit/presenting-content-on-a-connected-display
   NICHT kompiliert und NICHT auf Geräten getestet. */

/// Zustand der Zweitanzeige. Nur auf dem Hauptthread benutzen.
final class ClassScreen {
    static let shared = ClassScreen()
    private(set) var window: UIWindow?
    private var imageView: UIImageView?
    var onChange: ((Bool) -> Void)?
    private var last = 0
    private let dot = UIView()

    func attach(_ scene: UIScene) {
        guard window == nil, let scene = scene as? UIWindowScene,
              scene.session.role == .windowExternalDisplayNonInteractive else { return }
        let view = UIImageView()
        view.backgroundColor = UIColor(red: 29 / 255, green: 66 / 255, blue: 55 / 255, alpha: 1)
        view.contentMode = .scaleAspectFit
        let controller = UIViewController()
        controller.view = view
        let window = UIWindow(windowScene: scene)
        window.rootViewController = controller
        window.isHidden = false
        self.window = window
        imageView = view
        dot.backgroundColor = UIColor(red: 1, green: 0.12, blue: 0.12, alpha: 1)
        dot.isHidden = true
        view.addSubview(dot)
        onChange?(true)
    }
    func detach(_ scene: UIScene) {
        guard let window, window.windowScene === scene || window.windowScene == nil else { return }
        self.window = nil
        imageView = nil
        onChange?(false)
    }
    func blank() { imageView?.image = nil; dot.isHidden = true }
    /// Laserpunkt, Lage als Anteil des Bildes, negativ heißt aus.
    func laser(x: Double, y: Double) {
        guard x >= 0, let view = imageView, let size = view.image?.size, size.width > 0, size.height > 0 else { dot.isHidden = true; return }
        let k = min(view.bounds.width / size.width, view.bounds.height / size.height), r = min(view.bounds.width, view.bounds.height) * 0.016
        dot.bounds = CGRect(x: 0, y: 0, width: 2 * r, height: 2 * r)
        dot.layer.cornerRadius = r
        dot.center = CGPoint(x: view.bounds.midX + (x - 0.5) * size.width * k, y: view.bounds.midY + (y - 0.5) * size.height * k)
        dot.isHidden = false
    }
    func restart() { last = 0; blank() }
    func show(_ image: UIImage?, seq: Int) {
        guard seq > last else { return }
        last = seq
        imageView?.image = image
        if image == nil { dot.isHidden = true }
    }
}

/// Nur für die Anmeldung ab iOS 27 nötig, dort muss eine Delegate-Klasse genannt werden.
@objc(TafelRegieClassScene)
class TafelRegieClassScene: UIResponder, UIWindowSceneDelegate {
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        ClassScreen.shared.attach(scene)
    }
}

@objc(TafelRegieDisplay)
class TafelRegieDisplay: CDVPlugin {
    private var events: String?
    private var registration: AnyObject?

    override func pluginInitialize() {
        UIApplication.shared.isIdleTimerDisabled = true // Der Bildschirm bleibt in der Stunde an, wie auf Android.
        ClassScreen.shared.onChange = { [weak self] connected in self?.tell(connected ? "connected" : "disconnected") }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(sceneConnected), name: UIScene.willConnectNotification, object: nil)
        center.addObserver(self, selector: #selector(sceneGone), name: UIScene.didDisconnectNotification, object: nil)
        // Hintergrund: sofort neutral, ohne auf die Weboberfläche zu warten.
        center.addObserver(self, selector: #selector(blank), name: UIScene.willDeactivateNotification, object: nil)
        // Bildschirm war schon vor dem App-Start angeschlossen.
        UIApplication.shared.connectedScenes.forEach { ClassScreen.shared.attach($0) }
    }

    @objc private func sceneConnected(_ note: Notification) { if let scene = note.object as? UIScene { ClassScreen.shared.attach(scene) } }
    @objc private func sceneGone(_ note: Notification) { if let scene = note.object as? UIScene { ClassScreen.shared.detach(scene) } }
    @objc private func blank() { ClassScreen.shared.blank() }

    @objc(connect:)
    func connect(_ command: CDVInvokedUrlCommand) {
        events = command.callbackId
        registerAccessory()
        ClassScreen.shared.restart()
        if ClassScreen.shared.window != nil { tell("connected") }
        // Sonst meldet sich die Szene über onChange. Die Oberfläche gibt nach 6 Sekunden auf.
    }

    @objc(frame:)
    func frame(_ command: CDVInvokedUrlCommand) {
        if let text = command.argument(at: 0) as? String, let data = Data(base64Encoded: text),
           let seq = command.argument(at: 1) as? Int {
            ClassScreen.shared.show(UIImage(data: data), seq: seq)
        }
        commandDelegate.send(CDVPluginResult(status: .ok), callbackId: command.callbackId)
    }

    @objc(laser:)
    func laser(_ command: CDVInvokedUrlCommand) {
        if let x = command.argument(at: 0) as? Double, let y = command.argument(at: 1) as? Double { ClassScreen.shared.laser(x: x, y: y) }
        commandDelegate.send(CDVPluginResult(status: .ok), callbackId: command.callbackId)
    }

    @objc(neutral:)
    func neutral(_ command: CDVInvokedUrlCommand) {
        if let seq = command.argument(at: 0) as? Int { ClassScreen.shared.show(nil, seq: seq) }
        commandDelegate.send(CDVPluginResult(status: .ok), callbackId: command.callbackId)
    }

    @objc(close:)
    func close(_ command: CDVInvokedUrlCommand) {
        events = nil
        blank()
        commandDelegate.send(CDVPluginResult(status: .ok), callbackId: command.callbackId)
    }

    /// Schlüssel für gespeicherte Stunden. Antwort: "ok:<base64>" oder "new:<base64>".
    /// Neu angelegt wird nur, wenn sicher keiner da ist, oder auf Wunsch. Jeder andere Zustand ist ein Fehler,
    /// sonst wären gespeicherte Stunden nach einem gesperrten Gerät verloren.
    @objc(key:)
    func key(_ command: CDVInvokedUrlCommand) {
        let reset = command.argument(at: 0) as? Bool ?? false
        let entry: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "tafelregie",
            kSecAttrAccount as String: "stunden",
            kSecAttrSynchronizable as String: false
        ]
        func answer(_ state: String, _ key: Data) {
            commandDelegate.send(CDVPluginResult(status: .ok, messageAs: "\(state):\(key.base64EncodedString())"), callbackId: command.callbackId)
        }
        func fail(_ status: OSStatus) {
            commandDelegate.send(CDVPluginResult(status: .error, messageAs: "keychain \(status)"), callbackId: command.callbackId)
        }
        if !reset {
            var found: CFTypeRef?
            let query = entry.merging([kSecReturnData as String: true, kSecMatchLimit as String: kSecMatchLimitOne]) { $1 }
            let status = SecItemCopyMatching(query as CFDictionary, &found)
            if status == errSecSuccess {
                guard let key = found as? Data, key.count == 32 else { return fail(errSecDecode) }
                return answer("ok", key)
            }
            guard status == errSecItemNotFound else { return fail(status) }
        }
        var key = Data(count: 32)
        let random = key.withUnsafeMutableBytes { SecRandomCopyBytes(kSecRandomDefault, 32, $0.baseAddress!) }
        guard random == errSecSuccess else { return fail(random) }
        let content: [String: Any] = [
            kSecValueData as String: key,
            kSecAttrAccessible as String: kSecAttrAccessibleWhenUnlockedThisDeviceOnly
        ]
        // Erst ersetzen, dann anlegen: So bleibt bei einem Fehler der alte Schlüssel stehen.
        var status = reset ? SecItemUpdate(entry as CFDictionary, content as CFDictionary) : errSecItemNotFound
        if status == errSecItemNotFound { status = SecItemAdd(entry.merging(content) { $1 } as CFDictionary, nil) }
        guard status == errSecSuccess else { return fail(status) }
        answer("new", key)
    }

    private func registerAccessory() {
        // Swift 6.4 kommt mit Xcode 27 und dem iOS-27-SDK.
        #if compiler(>=6.4)
        if #available(iOS 27.0, *), registration == nil {
            let configuration = UISceneConfiguration(name: nil, sessionRole: .windowExternalDisplayNonInteractive)
            configuration.delegateClass = TafelRegieClassScene.self
            registration = viewController.registerSceneAccessory(.externalNonInteractive(sceneConfiguration: configuration))
        }
        #endif
    }

    private func tell(_ state: String) {
        guard let id = events else { return }
        let result = CDVPluginResult(status: .ok, messageAs: ["state": state])
        result.setKeepCallbackAs(true)
        commandDelegate.send(result, callbackId: id)
    }
}
