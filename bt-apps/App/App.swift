import UIKit
import WebKit
import AVFoundation
import CoreHaptics
import UniformTypeIdentifiers

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Sound plays even with the ring/silent switch on silent, like any game or video app.
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)
        application.isIdleTimerDisabled = true   // the screen never sleeps while the game is open
        return true
    }
}

/// Owns the game's one window. Apps built with the iOS 27 SDK do not open without a scene delegate (named in project.yml).
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        let w = UIWindow(windowScene: scene)
        w.rootViewController = GameController()
        w.makeKeyAndVisible()
        window = w
    }
}

/// Serves the game's own files from inside the app, so it opens with no internet at all.
final class Files: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("web").standardizedFileURL
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.path + "/"), let data = try? Data(contentsOf: file) else {
            task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!)
            task.didFinish(); return
        }
        let ext = file.pathExtension
        let type = ext == "js" ? "text/javascript" : (UTType(filenameExtension: ext)?.preferredMIMEType ?? "application/octet-stream")
        let text = type.hasPrefix("text/") ? type + "; charset=utf-8" : type
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                        headerFields: ["Content-Type": text, "Content-Length": "\(data.count)", "Cache-Control": "no-store"])!)
        task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class GameController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var web: WKWebView!
    private let link = NearbyLink()
    private let buzz = Buzz()

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.12, green: 0.37, blue: 0.77, alpha: 1)
        let c = WKWebViewConfiguration()
        c.setURLSchemeHandler(Files(), forURLScheme: "fondant")
        c.allowsInlineMediaPlayback = true
        c.mediaTypesRequiringUserActionForPlayback = []
        c.userContentController.add(Weak(self), name: "nearby")
        c.userContentController.add(Weak(self), name: "haptics")
        web = WKWebView(frame: view.bounds, configuration: c)
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.isOpaque = false
        web.backgroundColor = .clear
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true }
        #endif
        view.addSubview(web)
        link.emit = { [weak self] event in self?.tell(event) }
        web.load(URLRequest(url: URL(string: "fondant://game/index.html")!))
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { [weak self] _ in
            self?.link.revive(); UIApplication.shared.isIdleTimerDisabled = true
        }
    }

    private func tell(_ event: [String: Any]) {
        guard let d = try? JSONSerialization.data(withJSONObject: event), let s = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.NearbyEvent&&window.NearbyEvent(\(s))", completionHandler: nil)
    }

    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let b = m.body as? [String: Any] else { return }
        if m.name == "haptics" {           // Domestic Drift's own haptic messages
            switch b["t"] as? String {
            case "tap": buzz.tap((b["i"] as? NSNumber)?.floatValue ?? 0.5)
            case "tension": buzz.tension((b["v"] as? NSNumber)?.floatValue ?? 0)
            case "stop": buzz.stop()
            default: break
            }
            return
        }
        guard let op = b["op"] as? String else { return }
        let id = b["id"] as? String ?? ""
        switch op {
        case "host": link.host(b["code"] as? String ?? "")
        case "unhost": link.unhost()
        case "dial": link.dial(id, code: b["code"] as? String ?? "")
        case "send": link.send(id, b["text"] as? String ?? "", droppable: b["quick"] as? Bool ?? false)
        case "close": link.close(id)
        case "browse": link.browse()
        case "feel": buzz.play((b["p"] as? [NSNumber])?.map { $0.doubleValue } ?? [])
        case "log": NSLog("GAME %@", b["text"] as? String ?? "")
        default: break
        }
    }

    // Only the game itself opens inside the app; real web links go to Safari.
    func webView(_ webView: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = a.request.url else { return decisionHandler(.cancel) }
        if u.scheme == "fondant" || u.scheme == "about" || u.scheme == "blob" { return decisionHandler(.allow) }
        if u.scheme == "https" { UIApplication.shared.open(u) }
        decisionHandler(.cancel)
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { link.unhost(); webView.reload() }

    #if DEBUG
    func webView(_ webView: WKWebView, didFinish n: WKNavigation!) {
        // Automated test only: run a script handed over on the command line.
        if let js = ProcessInfo.processInfo.environment["BT_TEST"] { webView.evaluateJavaScript(js, completionHandler: nil) }
    }
    #endif
}

/// The web view keeps its message handler forever; this avoids a retain cycle.
private final class Weak: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

/// Real haptics. Takes the web's own pattern format: buzz, pause, buzz… in milliseconds.
final class Buzz {
    private var engine: CHHapticEngine?
    init() {
        guard CHHapticEngine.capabilitiesForHardware().supportsHaptics else { return }
        engine = try? CHHapticEngine()
        engine?.isAutoShutdownEnabled = true
        engine?.resetHandler = { [weak self] in try? self?.engine?.start() }
    }
    func play(_ p: [Double]) {
        guard let engine, !p.isEmpty else { return }
        var at = 0.0, events: [CHHapticEvent] = []
        for (i, ms) in p.prefix(20).enumerated() {
            let s = min(max(ms, 0), 1000) / 1000
            if i % 2 == 0, s > 0 {
                let strength = CHHapticEventParameter(parameterID: .hapticIntensity, value: s < 0.03 ? 0.6 : 1)
                let sharp = CHHapticEventParameter(parameterID: .hapticSharpness, value: s < 0.06 ? 0.7 : 0.35)
                events.append(s < 0.06 ? CHHapticEvent(eventType: .hapticTransient, parameters: [strength, sharp], relativeTime: at)
                                       : CHHapticEvent(eventType: .hapticContinuous, parameters: [strength, sharp], relativeTime: at, duration: s))
            }
            at += s
        }
        guard !events.isEmpty, let pattern = try? CHHapticPattern(events: events, parameters: []) else { return }
        try? engine.start()
        try? engine.makePlayer(with: pattern).start(atTime: CHHapticTimeImmediate)
    }

    // A steady hum that follows the driver's drift, for as long as it lasts.
    private var hum: CHHapticAdvancedPatternPlayer?
    func tap(_ i: Float) {
        guard let engine else { return }
        let e = CHHapticEvent(eventType: .hapticTransient, parameters: [.init(parameterID: .hapticIntensity, value: max(0.25, min(i, 1))), .init(parameterID: .hapticSharpness, value: 0.6)], relativeTime: 0)
        guard let p = try? CHHapticPattern(events: [e], parameters: []) else { return }
        try? engine.start(); try? engine.makePlayer(with: p).start(atTime: CHHapticTimeImmediate)
    }
    func tension(_ v: Float) {
        guard let engine else { return }
        let k = max(0, min(v, 1))
        if hum == nil {
            let e = CHHapticEvent(eventType: .hapticContinuous, parameters: [.init(parameterID: .hapticIntensity, value: 1), .init(parameterID: .hapticSharpness, value: 0.3)], relativeTime: 0, duration: 30)
            guard let p = try? CHHapticPattern(events: [e], parameters: []) else { return }
            try? engine.start(); hum = try? engine.makeAdvancedPlayer(with: p); hum?.loopEnabled = true
            try? hum?.start(atTime: CHHapticTimeImmediate)
        }
        try? hum?.sendParameters([.init(parameterID: .hapticIntensityControl, value: 0.15 + 0.85 * k, relativeTime: 0), .init(parameterID: .hapticSharpnessControl, value: k * 0.5, relativeTime: 0)], atTime: CHHapticTimeImmediate)
    }
    func stop() { try? hum?.stop(atTime: CHHapticTimeImmediate); hum = nil }
}
