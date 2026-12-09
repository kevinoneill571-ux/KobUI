// Draws the KornKob app icon (1024×1024 PNG): a cob of round, knob-like kernels on a dark tile.
// Usage: swift make-icon.swift out.png
import AppKit

let size: CGFloat = 1024
let out = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "icon.png"
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(size), pixelsHigh: Int(size),
                           bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                           colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let c = NSGraphicsContext.current!.cgContext

// tile (macOS icon grid: 824 px body, centred)
let tile = CGRect(x: 100, y: 100, width: 824, height: 824)
let tilePath = CGPath(roundedRect: tile, cornerWidth: 185, cornerHeight: 185, transform: nil)
c.saveGState()
c.setShadow(offset: CGSize(width: 0, height: -12), blur: 28, color: NSColor.black.withAlphaComponent(0.45).cgColor)
c.addPath(tilePath); c.setFillColor(NSColor(red: 0.10, green: 0.105, blue: 0.115, alpha: 1).cgColor); c.fillPath()
c.restoreGState()
c.addPath(tilePath); c.clip()
// faint patch-bench dot grid
c.setFillColor(NSColor.white.withAlphaComponent(0.06).cgColor)
stride(from: 130.0, to: 924.0, by: 44.0).forEach { x in
    stride(from: 130.0, to: 924.0, by: 44.0).forEach { y in c.fillEllipse(in: CGRect(x: x, y: y, width: 6, height: 6)) }
}

// the cob, tilted
c.translateBy(x: 512, y: 512); c.rotate(by: -.pi / 5)
// husk leaves
let green = NSColor(red: 0.36, green: 0.72, blue: 0.36, alpha: 1).cgColor
let darkGreen = NSColor(red: 0.22, green: 0.50, blue: 0.27, alpha: 1).cgColor
for (dx, col, flip) in [(-120.0, darkGreen, -1.0), (120.0, green, 1.0)] {
    let p = CGMutablePath()
    p.move(to: CGPoint(x: 0, y: -330))
    p.addQuadCurve(to: CGPoint(x: dx * 1.05, y: 60), control: CGPoint(x: dx * 1.6, y: -260))
    p.addQuadCurve(to: CGPoint(x: dx * 0.15, y: -300), control: CGPoint(x: dx * 0.35 * flip * flip, y: -120))
    p.closeSubpath()
    c.addPath(p); c.setFillColor(col); c.fillPath()
}
// kernels: rows of small "knobs" with a pointer line
let rows = 9, cols = 4
let kw: CGFloat = 64, kh: CGFloat = 58
for r in 0..<rows {
    let y = -250 + CGFloat(r) * kh
    let taper = 1 - pow(abs(CGFloat(r) - 3.2) / 6.0, 2) * 0.55
    let n = r == rows - 1 ? 2 : cols
    for i in 0..<n {
        let x = (CGFloat(i) - CGFloat(n - 1) / 2) * kw * taper
        let rect = CGRect(x: x - 27, y: y - 25, width: 54, height: 50)
        c.setFillColor(NSColor(red: 0.98, green: 0.80, blue: 0.24, alpha: 1).cgColor)
        c.fillEllipse(in: rect)
        c.setStrokeColor(NSColor(red: 0.78, green: 0.55, blue: 0.10, alpha: 1).cgColor)
        c.setLineWidth(5); c.strokeEllipse(in: rect.insetBy(dx: 2.5, dy: 2.5))
        // pointer, like a knob
        let a = CGFloat((r * 3 + i * 5) % 7) / 7 * .pi * 1.5 - .pi * 0.25
        c.setStrokeColor(NSColor(red: 0.35, green: 0.22, blue: 0.05, alpha: 0.85).cgColor)
        c.setLineWidth(6); c.setLineCap(.round)
        c.move(to: CGPoint(x: x, y: y)); c.addLine(to: CGPoint(x: x + cos(a) * 15, y: y + sin(a) * 15)); c.strokePath()
    }
}
// a patch cable plugged into the cob's tip
c.setStrokeColor(NSColor(red: 0.50, green: 0.83, blue: 1.0, alpha: 1).cgColor)
c.setLineWidth(22); c.setLineCap(.round)
c.move(to: CGPoint(x: 0, y: 285))
c.addCurve(to: CGPoint(x: 330, y: 300), control1: CGPoint(x: 0, y: 420), control2: CGPoint(x: 260, y: 160))
c.strokePath()

NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
