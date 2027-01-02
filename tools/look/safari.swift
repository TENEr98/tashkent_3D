// The window of safari.mjs: one page in the system's own WebKit, the engine of Safari. safari <url> <seconds> <picture.png or -> <script to run first>
// Prints what the page complains about and, at the end, what its window.__report() gives back.
import Cocoa
import WebKit

let args = CommandLine.arguments, app = NSApplication.shared
app.setActivationPolicy(.accessory)
func say(_ text: String) { print(text); fflush(stdout) }

final class Ear: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) { say("страница: \(message.body)") }
  func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError error: Error) { say("не открылась: \(error.localizedDescription)"); exit(1) }
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { say("страница упала"); exit(1) }
}
let ear = Ear(), setup = WKWebViewConfiguration()
// Nothing is kept from one run to the next, as for somebody who comes for the first time.
setup.websiteDataStore = .nonPersistent()
setup.userContentController.add(ear, name: "say")
setup.userContentController.addUserScript(WKUserScript(source: try! String(contentsOfFile: args[4], encoding: .utf8), injectionTime: .atDocumentStart, forMainFrameOnly: true))

let phone = ProcessInfo.processInfo.environment["DESK"] == nil, size = NSRect(x: 40, y: 40, width: phone ? 390 : 1400, height: phone ? 844 : 860)
let window = NSWindow(contentRect: size, styleMask: [.titled], backing: .buffered, defer: false), view = WKWebView(frame: NSRect(origin: .zero, size: size.size), configuration: setup)
view.navigationDelegate = ear
// Covered by other windows it would be put to sleep.
view.setValue(false, forKey: "windowOcclusionDetectionEnabled")
window.contentView = view
// Behind everything else: whoever works at this computer is not disturbed.
window.orderBack(nil)
view.load(URLRequest(url: URL(string: args[1])!))

DispatchQueue.main.asyncAfter(deadline: .now() + Double(args[2])!) {
  view.evaluateJavaScript("JSON.stringify(window.__report())") { value, error in
    say("итог: \(value as? String ?? "\(error!)")")
    view.takeSnapshot(with: nil) { image, _ in
      if args[3] != "-", let tiff = image?.tiffRepresentation, let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:]) { try? png.write(to: URL(fileURLWithPath: args[3])) }
      // Time to weigh its processes.
      DispatchQueue.main.asyncAfter(deadline: .now() + 2) { exit(0) }
    }
  }
}
app.run()
