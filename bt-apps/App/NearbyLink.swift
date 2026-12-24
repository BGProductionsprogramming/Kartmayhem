import Foundation
import Network

/// Devices in the same room, linked straight to each other: no router, no internet.
/// Apple's peer-to-peer Wi-Fi (the one AirDrop uses) is used when they share no network; if they do share one, that works too.
/// Every message is one length-prefixed piece of text. Everything runs on the main queue.
final class NearbyLink {
    /// Each game looks only for its own kind; set in Info.plist.
    static var service = Bundle.main.object(forInfoDictionaryKey: "NearbyService") as? String ?? "_fondantbt._tcp"
    private static let maxFrame = 512 * 1024
    var emit: ([String: Any]) -> Void = { _ in }

    private var listener: NWListener?
    private var code = ""
    private var browser: NWBrowser?
    private var links: [String: NWConnection] = [:]
    private var waiting: [String: Int] = [:]      // messages handed over but not yet sent
    private var count = 0

    private func params() -> NWParameters {
        let tcp = NWProtocolTCP.Options()
        tcp.noDelay = true
        tcp.enableKeepalive = true
        tcp.keepaliveIdle = 3
        tcp.connectionTimeout = 8
        let p = NWParameters(tls: nil, tcp: tcp)
        p.includePeerToPeer = true
        p.serviceClass = .interactiveVideo
        return p
    }

    // MARK: big screen
    func host(_ c: String) {
        unhost()
        code = c
        guard !c.isEmpty, let l = try? NWListener(using: params()) else { return emit(["ev": "hostfail"]) }
        l.service = NWListener.Service(name: c, type: Self.service)
        l.stateUpdateHandler = { [weak self, weak l] s in
            guard let self, let l, self.listener === l else { return }
            switch s {
            case .ready: self.emit(["ev": "hosting", "code": c])
            case .failed(let e): NSLog("LINK listener failed %@", "\(e)"); self.listener = nil; self.emit(["ev": "hostfail"])
            default: break
            }
        }
        l.newConnectionHandler = { [weak self] conn in
            guard let self else { return }
            self.count += 1
            self.adopt("in\(self.count)", conn, incoming: true)
        }
        listener = l
        l.start(queue: .main)
    }
    func unhost() {
        listener?.cancel(); listener = nil; code = ""
        for id in links.keys where id.hasPrefix("in") { close(id) }
    }

    // MARK: phone
    func dial(_ id: String, code c: String) {
        close(id)
        adopt(id, NWConnection(to: .service(name: c, type: Self.service, domain: "local.", interface: nil), using: params()), incoming: false)
    }

    private func adopt(_ id: String, _ conn: NWConnection, incoming: Bool) {
        links[id] = conn; waiting[id] = 0
        conn.stateUpdateHandler = { [weak self, weak conn] s in
            guard let self, let conn, self.links[id] === conn else { return }
            switch s {
            case .ready: self.emit(["ev": "open", "id": id, "in": incoming]); self.read(id, conn)
            case .failed(let e): NSLog("LINK %@ failed %@", id, "\(e)"); self.close(id)
            case .waiting(let e): NSLog("LINK %@ waiting %@", id, "\(e)")
            default: break
            }
        }
        conn.start(queue: .main)
    }
    private func read(_ id: String, _ conn: NWConnection) {
        conn.receive(minimumIncompleteLength: 4, maximumLength: 4) { [weak self, weak conn] d, _, _, _ in
            guard let self, let conn, self.links[id] === conn else { return }
            guard let d, d.count == 4 else { return self.close(id) }
            let n = d.reduce(0) { $0 << 8 | Int($1) }
            guard n > 0, n <= Self.maxFrame else { return self.close(id) }
            conn.receive(minimumIncompleteLength: n, maximumLength: n) { [weak self, weak conn] d, _, _, _ in
                guard let self, let conn, self.links[id] === conn else { return }
                guard let d, d.count == n, let s = String(data: d, encoding: .utf8) else { return self.close(id) }
                self.emit(["ev": "data", "id": id, "text": s])
                self.read(id, conn)
            }
        }
    }
    func send(_ id: String, _ text: String, droppable: Bool) {
        guard let conn = links[id], conn.state == .ready else { return }
        let q = waiting[id] ?? 0
        if q > (droppable ? 2 : 40) { return }          // every message is complete state, so a skipped one is replaced by the next
        let body = Data(text.utf8)
        guard body.count <= Self.maxFrame else { return }
        var n = UInt32(body.count).bigEndian
        var d = Data(bytes: &n, count: 4); d.append(body)
        waiting[id] = q + 1
        conn.send(content: d, completion: .contentProcessed { [weak self, weak conn] e in
            guard let self, let conn, self.links[id] === conn else { return }
            self.waiting[id, default: 1] -= 1
            if e != nil { self.close(id) }
        })
    }
    func close(_ id: String) {
        guard let c = links.removeValue(forKey: id) else { return }
        waiting[id] = nil
        c.stateUpdateHandler = nil
        // let a last "goodbye" leave before the door shuts
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { c.cancel() }
        emit(["ev": "close", "id": id])
    }

    // MARK: who is nearby
    func browse() {
        browser?.cancel()
        let p = NWParameters(); p.includePeerToPeer = true
        let b = NWBrowser(for: .bonjour(type: Self.service, domain: nil), using: p)
        b.browseResultsChangedHandler = { [weak self] results, _ in
            let names = results.compactMap { r -> String? in if case let .service(name, _, _, _) = r.endpoint { return name }; return nil }
            self?.emit(["ev": "near", "codes": Array(Set(names)).sorted()])
        }
        b.stateUpdateHandler = { [weak self, weak b] s in
            if case .failed = s { b?.cancel(); DispatchQueue.main.asyncAfter(deadline: .now() + 2) { if let self, self.browser === b { self.browse() } } }
            if case .waiting(let e) = s { NSLog("LINK browser waiting %@", "\(e)"); self?.emit(["ev": "blocked"]) }
        }
        browser = b
        b.start(queue: .main)
    }
    /// iOS quietly ends listeners and searches while an app is in the background.
    func revive() {
        if !code.isEmpty { if let l = listener, case .ready = l.state {} else { host(code) } }
        if browser != nil { browse() }
    }
}
