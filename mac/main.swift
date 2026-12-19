// KobUI — a native macOS window around the Patch Bench web app.
// The page and the kernel-* parts are bundled in Resources/web and served from kobui://app/,
// so the app works offline and keeps its saved patches (localStorage) between launches.
import AppKit
import UniformTypeIdentifiers
import WebKit

let appName = "KobUI"
let startPage = URL(string: "kobui://app/patch.html")!

/// Serves files from the bundled web folder under the kobui:// scheme.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    let root = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var path = url.path.isEmpty || url.path == "/" ? "/patch.html" : url.path
        path = path.removingPercentEncoding ?? path
        // kobui://app/renders/<job>/<sound>.wav: the real build's renders from Apply to app
        let base = path.hasPrefix("/renders/") ? ApplyJobs.support : root
        let file = base.appendingPathComponent(String(path.dropFirst())).standardizedFileURL
        guard file.path.hasPrefix(base.standardizedFileURL.path),
              let data = try? Data(contentsOf: file) else {
            let res = HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: nil)!
            task.didReceive(res); task.didReceive(Data()); task.didFinish(); return
        }
        let mime = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        let res = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                  headerFields: ["Content-Type": mime, "Content-Length": "\(data.count)", "Cache-Control": "no-cache"])!
        task.didReceive(res); task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

/// Apply to app: one folder per experiment in ~/Library/Application Support/KobUI/apply,
/// worked on by automation/kobui-apply.sh (apply, merge only after the page's "Are you sure?", discard).
enum ApplyJobs {
    static let support = FileManager.default.homeDirectoryForCurrentUser
        .appendingPathComponent("Library/Application Support/KobUI", isDirectory: true)
    static let dir = support.appendingPathComponent("apply", isDirectory: true)
    static var script: URL {
        let repo = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Claude Apps/KobUI/automation/kobui-apply.sh")
        if FileManager.default.isExecutableFile(atPath: repo.path) { return repo }
        return Bundle.main.resourceURL!.appendingPathComponent("automation/kobui-apply.sh")
    }
    static func folder(_ id: String) -> URL? {
        guard !id.isEmpty, !id.contains("/"), !id.contains("..") else { return nil }
        let f = dir.appendingPathComponent(id, isDirectory: true)
        return FileManager.default.fileExists(atPath: f.path) ? f : nil
    }
    static func run(_ cmd: String, _ folder: URL) {
        let p = Process()
        p.executableURL = URL(fileURLWithPath: "/bin/bash")
        p.arguments = [script.path, cmd, folder.path]
        try? p.run()
    }
    static func list() -> [[String: Any]] {
        let fm = FileManager.default
        guard let ids = try? fm.contentsOfDirectory(atPath: dir.path) else { return [] }
        return ids.sorted().compactMap { id in
            let f = dir.appendingPathComponent(id).appendingPathComponent("status.json")
            guard let d = try? Data(contentsOf: f), var j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return nil }
            j["id"] = id; return j
        }
    }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    var window: NSWindow!
    var web: WKWebView!
    let schemeHandler = BundleSchemeHandler()

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMenu()

        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(schemeHandler, forURLScheme: "kobui")
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(self, name: "kobui")
        config.websiteDataStore = .default()

        web = WKWebView(frame: .zero, configuration: config)
        web.uiDelegate = self
        web.navigationDelegate = self
        web.allowsMagnification = true
        if #available(macOS 13.3, *) { web.isInspectable = true }

        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1360, height: 860),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = appName
        window.minSize = NSSize(width: 720, height: 480)
        window.backgroundColor = NSColor(red: 0.07, green: 0.075, blue: 0.08, alpha: 1)
        window.contentView = web
        window.setFrameAutosaveName("KobUIMain")
        if !window.setFrameUsingName("KobUIMain") { window.center() }
        window.makeKeyAndOrderFront(nil)

        web.load(URLRequest(url: startPage))
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { true }

    // MARK: messages from the page: {type: "copy", text} and {type: "save", filename, text}
    func userContentController(_ uc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: Any], let type = body["type"] as? String else { return }
        let text = body["text"] as? String ?? ""
        switch type {
        case "copy":
            NSPasteboard.general.clearContents()
            NSPasteboard.general.setString(text, forType: .string)
            toast("Patch copied as JSON")
        case "save":
            let panel = NSSavePanel()
            panel.nameFieldStringValue = body["filename"] as? String ?? "patch.kobpatch.json"
            let ext = ((body["filename"] as? String ?? "") as NSString).pathExtension
            panel.allowedContentTypes = [UTType(filenameExtension: ext) ?? .json]
            panel.beginSheetModal(for: window) { resp in
                guard resp == .OK, let url = panel.url else { return }
                do { try Data(text.utf8).write(to: url); self.toast("Saved \(url.lastPathComponent)") }
                catch { self.toast("Could not save the file") }
            }
        case "apply":
            guard let job = body["job"] as? [String: Any], let slug = job["slug"] as? String else { return }
            let stamp = ISO8601DateFormatter().string(from: Date()).replacingOccurrences(of: ":", with: "")
            let id = "\(stamp)-\(slug.filter { $0.isLetter || $0.isNumber || $0 == "-" }.prefix(40))"
            let folder = ApplyJobs.dir.appendingPathComponent(id, isDirectory: true)
            try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let status: [String: Any] = ["name": job["name"] ?? "", "key": job["key"] ?? "", "mode": job["mode"] ?? "pr",
                                         "state": "working", "step": 0, "created": Date().timeIntervalSince1970 * 1000,
                                         "request": job["request"] ?? "", "notes": job["notes"] ?? ""]
            for (file, obj) in [("job.json", job), ("status.json", status)] {
                if let d = try? JSONSerialization.data(withJSONObject: obj, options: .prettyPrinted) { try? d.write(to: folder.appendingPathComponent(file)) }
            }
            ApplyJobs.run("apply", folder); pushJobs(); watchJobs()
        case "merge", "discard":
            // merge is only sent after the person answered "Are you sure?" in the page
            guard let id = body["id"] as? String, let folder = ApplyJobs.folder(id) else { return }
            ApplyJobs.run(type, folder); watchJobs()
        case "jobs": pushJobs(); watchJobs()
        case "open":
            guard let id = body["id"] as? String, let folder = ApplyJobs.folder(id),
                  let job = ApplyJobs.list().first(where: { $0["id"] as? String == id }), let path = job["open"] as? String else { return }
            let target = URL(fileURLWithPath: path).standardizedFileURL
            if target.path.hasPrefix(folder.standardizedFileURL.path) { NSWorkspace.shared.open(target) } else { toast("That build is no longer there") }
        case "log":
            guard let id = body["id"] as? String, let folder = ApplyJobs.folder(id) else { return }
            NSWorkspace.shared.open(folder.appendingPathComponent("log.txt"))
        default: break
        }
    }

    var jobTimer: Timer?
    func pushJobs() {
        guard let json = try? JSONSerialization.data(withJSONObject: ApplyJobs.list()), let s = String(data: json, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.kobuiJobs && window.kobuiJobs(\(s))")
    }
    /// while any job is working or merging, send the page fresh status every 2 seconds
    func watchJobs() {
        guard jobTimer == nil else { return }
        jobTimer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] t in
            guard let self else { return }
            self.pushJobs()
            if !ApplyJobs.list().contains(where: { ["working", "merging"].contains($0["state"] as? String ?? "") }) { t.invalidate(); self.jobTimer = nil }
        }
    }

    func toast(_ msg: String) {
        guard let json = try? JSONSerialization.data(withJSONObject: [msg]),
              let arr = String(data: json, encoding: .utf8) else { return }
        web.evaluateJavaScript("typeof toast === 'function' && toast(\(arr)[0])")
    }

    // MARK: <input type=file> (Import file)
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: window) { resp in completionHandler(resp == .OK ? panel.urls : nil) }
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = message; a.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let a = NSAlert(); a.messageText = message; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
        a.beginSheetModal(for: window) { completionHandler($0 == .alertFirstButtonReturn) }
    }

    // Mic or audio interface for the Listen panel: macOS asks the person once (NSMicrophoneUsageDescription).
    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                 decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(type == .microphone ? .grant : .deny)
    }

    // Web links (http/https) open in the default browser instead of inside the app.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = action.request.url, ["http", "https"].contains(url.scheme ?? ""),
           action.navigationType == .linkActivated {
            NSWorkspace.shared.open(url); decisionHandler(.cancel); return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let url = action.request.url { NSWorkspace.shared.open(url) }
        return nil
    }

    #if TESTHOOK
    // Test builds only: run the script in $KOBUI_EVAL once the page loads, print the result, quit.
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        guard let js = ProcessInfo.processInfo.environment["KOBUI_EVAL"] else { return }
        webView.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let v): print("RESULT:", v)
            case .failure(let e): print("ERROR:", e)
            }
            fflush(stdout); NSApp.terminate(nil)
        }
    }
    #endif

    @objc func showParts(_ sender: Any?) { web.load(URLRequest(url: URL(string: "kobui://app/index.html")!)) }
    @objc func showBench(_ sender: Any?) { web.load(URLRequest(url: startPage)) }

    // MARK: menus (no Undo item, so Cmd+Z and Cmd+S reach the bench)
    func buildMenu() {
        let main = NSMenu()
        func sub(_ title: String, _ items: [NSMenuItem]) {
            let holder = NSMenuItem(); let m = NSMenu(title: title)
            items.forEach { m.addItem($0) }; holder.submenu = m; main.addItem(holder)
        }
        func item(_ t: String, _ a: Selector?, _ k: String = "", _ mods: NSEvent.ModifierFlags = .command) -> NSMenuItem {
            let i = NSMenuItem(title: t, action: a, keyEquivalent: k); i.keyEquivalentModifierMask = mods; return i
        }
        let hideOthers = item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option])
        sub(appName, [
            item("About \(appName)", #selector(NSApplication.orderFrontStandardAboutPanel(_:))),
            .separator(),
            item("Hide \(appName)", #selector(NSApplication.hide(_:)), "h"), hideOthers,
            item("Show All", #selector(NSApplication.unhideAllApplications(_:))),
            .separator(),
            item("Quit \(appName)", #selector(NSApplication.terminate(_:)), "q"),
        ])
        sub("Edit", [
            item("Cut", #selector(NSText.cut(_:)), "x"),
            item("Copy", #selector(NSText.copy(_:)), "c"),
            item("Paste", #selector(NSText.paste(_:)), "v"),
            item("Select All", #selector(NSText.selectAll(_:)), "a"),
        ])
        let bench = item("Patch Bench", #selector(showBench(_:)), "1"); bench.target = self
        let parts = item("Kernel Catalogue", #selector(showParts(_:)), "2"); parts.target = self
        sub("View", [bench, parts, .separator(),
                     item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])])
        sub("Window", [
            item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
            item("Zoom", #selector(NSWindow.performZoom(_:))),
            item("Close", #selector(NSWindow.performClose(_:)), "w"),
        ])
        NSApp.mainMenu = main
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
