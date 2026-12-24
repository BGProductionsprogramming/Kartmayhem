import Foundation
// Two copies of this program link to each other with the apps' own code: `link host ABCD` and `link dial ABCD`.
setbuf(stdout, nil)
let a = CommandLine.arguments, link = NearbyLink(), code = a[2]
NearbyLink.service = "_fondantbt._tcp"
if a[1] == "host" {
    link.emit = { e in
        if e["ev"] as? String == "data" { link.send(e["id"] as! String, e["text"] as! String, droppable: false) } else { print("host", e) }
    }
    link.host(code)
} else {
    var sent = Date(), times: [Double] = [], dial = 0, found = false
    let big = String(repeating: "Fondant é ", count: 420)
    func ping() { sent = Date(); link.send("out\(dial)", "\(times.count)|" + big, droppable: false) }
    link.emit = { e in
        switch e["ev"] as? String {
        case "near": print("nearby", e["codes"]!); if !found, (e["codes"] as! [String]).contains(code) { found = true; dial += 1; link.dial("out\(dial)", code: code) }
        case "open": print("open"); ping()
        case "data":
            guard e["text"] as! String == "\(times.count)|" + big else { print("CORRUPT"); exit(1) }
            times.append(Date().timeIntervalSince(sent) * 1000)
            if times.count < 300 { ping() } else {
                let s = times.sorted(); print(String(format: "LINK OK: 300 messages there and back, middle %.2f ms, slowest %.2f ms", s[150], s[299])); exit(0)
            }
        default: print("phone", e)
        }
    }
    link.browse()
    DispatchQueue.main.asyncAfter(deadline: .now() + 40) { print("LINK FAILED: timed out"); exit(1) }
}
dispatchMain()
