// MIT License
//
// Copyright (c) 2026 Mark Kolich
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
// copies of the Software, and to permit persons to whom the Software is
// furnished to do so, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

// Qix screen saver for macOS: a native port of the CDE emulator's Qix saver
// (js/session.js). Two or more "qixes", each a pair of end points bouncing
// around the screen, leaving a fan of fading, color-cycling lines.

import AppKit
import ScreenSaver

// MARK: - Settings

struct QixSettings {
    static let module = "com.github.markkolich.cde-emulator.Qix"

    static let countRange = 1...6
    static let trailRange = 8...96
    static let speedRange = 0.25...3.0

    var count = 2      // number of qixes
    var trail = 32     // lines kept in each trail
    var speed = 1.0    // speed multiplier

    static var store: ScreenSaverDefaults? {
        ScreenSaverDefaults(forModuleWithName: module)
    }

    static func load() -> QixSettings {
        var s = QixSettings()
        guard let d = store else { return s }
        if d.object(forKey: "count") != nil { s.count = d.integer(forKey: "count") }
        if d.object(forKey: "trail") != nil { s.trail = d.integer(forKey: "trail") }
        if d.object(forKey: "speed") != nil { s.speed = d.double(forKey: "speed") }
        s.count = min(max(s.count, countRange.lowerBound), countRange.upperBound)
        s.trail = min(max(s.trail, trailRange.lowerBound), trailRange.upperBound)
        s.speed = min(max(s.speed, speedRange.lowerBound), speedRange.upperBound)
        return s
    }

    func save() {
        guard let d = QixSettings.store else { return }
        d.set(count, forKey: "count")
        d.set(trail, forKey: "trail")
        d.set(speed, forKey: "speed")
        d.synchronize()
    }
}

// MARK: - Model

private struct EndPoint {
    var x: CGFloat, y: CGFloat, vx: CGFloat, vy: CGFloat
}

/// One qix: two bouncing end points, the live line between them, and a trail
/// of the lines laid down every 4th frame. Each line is its own Core Animation
/// layer: a trail line's shape is set once, and aging it only changes its
/// opacity, which the GPU composites. Only the live line is redrawn per frame.
private final class Qix {
    var hue: CGFloat
    var pts: [EndPoint]
    let container = CALayer()
    var trail: [CAShapeLayer] = []      // oldest first
    let live = CAShapeLayer()

    init(hue: CGFloat, pts: [EndPoint]) {
        self.hue = hue
        self.pts = pts
    }
}

/// HSL (hue in degrees, s and l in 0...1) to an sRGB CGColor, as CSS hsl() does.
private func hsl(_ h: CGFloat, _ s: CGFloat, _ l: CGFloat, _ a: CGFloat = 1) -> CGColor {
    let c = (1 - abs(2 * l - 1)) * s
    let hp = (h.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360) / 60
    let x = c * (1 - abs(hp.truncatingRemainder(dividingBy: 2) - 1))
    var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0
    switch hp {
    case ..<1: (r, g, b) = (c, x, 0)
    case ..<2: (r, g, b) = (x, c, 0)
    case ..<3: (r, g, b) = (0, c, x)
    case ..<4: (r, g, b) = (0, x, c)
    case ..<5: (r, g, b) = (x, 0, c)
    default:   (r, g, b) = (c, 0, x)
    }
    let m = l - c / 2
    return CGColor(srgbRed: r + m, green: g + m, blue: b + m, alpha: a)
}

private func linePath(_ a: EndPoint, _ b: EndPoint) -> CGPath {
    let p = CGMutablePath()
    p.move(to: CGPoint(x: a.x, y: a.y))
    p.addLine(to: CGPoint(x: b.x, y: b.y))
    return p
}

// MARK: - View

@objc(QixView)
final class QixView: ScreenSaverView {
    private var settings = QixSettings.load()
    private var qixes: [Qix] = []
    private var seededSize = CGSize.zero
    private var tick = 0
    private var sheetController: QixConfigureSheet?

    /// Motion is tuned in points per frame for a full-size screen at 60 fps;
    /// the small preview in System Settings scales it down to match.
    private var scale: CGFloat { min(1, max(bounds.width, 1) / 1280) }

    private var backingScale: CGFloat {
        window?.backingScaleFactor ?? NSScreen.main?.backingScaleFactor ?? 2
    }

    override init?(frame: NSRect, isPreview: Bool) {
        super.init(frame: frame, isPreview: isPreview)
        commonInit()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        commonInit()
    }

    private func commonInit() {
        animationTimeInterval = 1.0 / 60.0
        wantsLayer = true
        layer?.backgroundColor = CGColor(gray: 0, alpha: 1)
        // Since macOS 14 the screen saver host (legacyScreenSaver) can keep
        // views alive after the saver is dismissed; stop animating when it ends.
        DistributedNotificationCenter.default().addObserver(
            self, selector: #selector(screenSaverWillStop(_:)),
            name: NSNotification.Name("com.apple.screensaver.willstop"), object: nil)
    }

    deinit {
        DistributedNotificationCenter.default().removeObserver(self)
    }

    @objc private func screenSaverWillStop(_ note: Notification) {
        if !isPreview { stopAnimation() }
    }

    override var isOpaque: Bool { true }
    override var wantsUpdateLayer: Bool { true }

    override func updateLayer() {
        layer?.backgroundColor = CGColor(gray: 0, alpha: 1)
    }

    override func viewDidChangeBackingProperties() {
        super.viewDidChangeBackingProperties()
        let s = backingScale
        for q in qixes {
            q.live.contentsScale = s
            q.trail.forEach { $0.contentsScale = s }
        }
    }

    private func velocity() -> CGFloat {
        let v = CGFloat.random(in: 2...5.5) * CGFloat(settings.speed) * scale
        return Bool.random() ? v : -v
    }

    private func makeLine(_ l: CAShapeLayer = CAShapeLayer()) -> CAShapeLayer {
        l.fillColor = nil
        l.lineWidth = max(1, 1.5 * scale)
        l.lineCap = .round
        l.contentsScale = backingScale
        return l
    }

    private func seed() {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        defer { CATransaction.commit() }

        qixes.forEach { $0.container.removeFromSuperlayer() }
        let w = bounds.width, h = bounds.height
        qixes = (0..<settings.count).map { i in
            let hue = CGFloat(i) * 360 / CGFloat(settings.count) + .random(in: 0...60)
            let pts = (0..<2).map { _ in
                EndPoint(x: .random(in: 0...max(w, 1)), y: .random(in: 0...max(h, 1)),
                         vx: velocity(), vy: velocity())
            }
            let q = Qix(hue: hue, pts: pts)
            q.container.frame = bounds
            _ = makeLine(q.live)
            q.live.zPosition = 1        // always above the trail
            q.container.addSublayer(q.live)
            layer?.addSublayer(q.container)
            return q
        }
        seededSize = bounds.size
        tick = 0
    }

    override func startAnimation() {
        settings = QixSettings.load()
        seed()
        super.startAnimation()
    }

    override func animateOneFrame() {
        if qixes.isEmpty || bounds.size != seededSize { seed() }
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        step()
        CATransaction.commit()
    }

    private func step() {
        tick += 1
        let w = bounds.width, h = bounds.height
        let layDown = tick % 4 == 0
        for q in qixes {
            for pi in q.pts.indices {
                var p = q.pts[pi]
                p.x += p.vx; p.y += p.vy
                if p.x < 0 { p.x = 0; p.vx = abs(velocity()) }
                if p.x > w { p.x = w; p.vx = -abs(velocity()) }
                if p.y < 0 { p.y = 0; p.vy = abs(velocity()) }
                if p.y > h { p.y = h; p.vy = -abs(velocity()) }
                q.pts[pi] = p
            }
            q.hue = (q.hue + 0.9).truncatingRemainder(dividingBy: 360)
            let path = linePath(q.pts[0], q.pts[1])

            if layDown {
                // Recycle the oldest line once the trail is full; re-adding it
                // puts it on top of the other trail lines.
                let line: CAShapeLayer
                if q.trail.count >= settings.trail {
                    line = q.trail.removeFirst()
                    line.removeFromSuperlayer()
                } else {
                    line = makeLine()
                }
                line.path = path
                line.strokeColor = hsl(q.hue, 1, 0.6)
                q.container.addSublayer(line)
                q.trail.append(line)

                // Fade with age. The emulator darkens old lines (lightness
                // 60% -> 35%) as well as making them transparent; over black,
                // scaling the opacity by the same brightness drop looks the same.
                let n = CGFloat(q.trail.count)
                for (k, l) in q.trail.enumerated() {
                    let f = CGFloat(k + 1) / n
                    l.opacity = Float((0.25 + 0.75 * f) * min(1, 0.7 + 0.5 * f))
                }
            }

            // The live leading line moves every frame, between the trail
            // lines laid down every 4th frame.
            q.live.path = path
            q.live.strokeColor = hsl(q.hue, 1, 0.62)
        }
    }

    // MARK: Options sheet

    override var hasConfigureSheet: Bool { true }

    override var configureSheet: NSWindow? {
        let c = QixConfigureSheet(settings: QixSettings.load()) { [weak self] saved in
            guard let self = self else { return }
            self.settings = saved
            self.seed()
        }
        sheetController = c
        return c.window
    }
}

// MARK: - Options sheet

final class QixConfigureSheet: NSObject {
    let window: NSWindow
    private var settings: QixSettings
    private let onSave: (QixSettings) -> Void

    private let countSlider = NSSlider()
    private let trailSlider = NSSlider()
    private let speedSlider = NSSlider()
    private let countValue = NSTextField(labelWithString: "")
    private let trailValue = NSTextField(labelWithString: "")
    private let speedValue = NSTextField(labelWithString: "")

    init(settings: QixSettings, onSave: @escaping (QixSettings) -> Void) {
        self.settings = settings
        self.onSave = onSave
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 400, height: 210),
                          styleMask: [.titled], backing: .buffered, defer: false)
        super.init()
        build()
        load(settings)
    }

    private func configure(_ s: NSSlider, _ range: ClosedRange<Double>, ticks: Int = 0) {
        s.minValue = range.lowerBound
        s.maxValue = range.upperBound
        s.target = self
        s.action = #selector(sliderChanged(_:))
        s.isContinuous = true
        if ticks > 0 {
            s.numberOfTickMarks = ticks
            s.allowsTickMarkValuesOnly = true
        }
        s.widthAnchor.constraint(equalToConstant: 220).isActive = true
    }

    private func build() {
        window.title = "Qix Options"
        configure(countSlider, Double(QixSettings.countRange.lowerBound)...Double(QixSettings.countRange.upperBound),
                  ticks: QixSettings.countRange.count)
        configure(trailSlider, Double(QixSettings.trailRange.lowerBound)...Double(QixSettings.trailRange.upperBound))
        configure(speedSlider, QixSettings.speedRange)
        for v in [countValue, trailValue, speedValue] {
            v.font = .monospacedDigitSystemFont(ofSize: NSFont.systemFontSize, weight: .regular)
            v.widthAnchor.constraint(equalToConstant: 44).isActive = true
        }

        let grid = NSGridView(views: [
            [NSTextField(labelWithString: "Qixes:"), countSlider, countValue],
            [NSTextField(labelWithString: "Trail length:"), trailSlider, trailValue],
            [NSTextField(labelWithString: "Speed:"), speedSlider, speedValue],
        ])
        grid.column(at: 0).xPlacement = .trailing
        grid.rowAlignment = .firstBaseline
        grid.rowSpacing = 12
        grid.columnSpacing = 10

        let note = NSTextField(labelWithString: "From the CDE emulator for HP-UX 11i.")
        note.textColor = .secondaryLabelColor
        note.font = .systemFont(ofSize: NSFont.smallSystemFontSize)

        let defaults = NSButton(title: "Defaults", target: self, action: #selector(resetDefaults(_:)))
        let cancel = NSButton(title: "Cancel", target: self, action: #selector(cancel(_:)))
        cancel.keyEquivalent = "\u{1b}"
        let ok = NSButton(title: "OK", target: self, action: #selector(ok(_:)))
        ok.keyEquivalent = "\r"
        let spacer = NSView()
        spacer.setContentHuggingPriority(.defaultLow, for: .horizontal)
        let buttons = NSStackView(views: [defaults, spacer, cancel, ok])
        buttons.orientation = .horizontal

        let stack = NSStackView(views: [grid, note, buttons])
        stack.orientation = .vertical
        stack.alignment = .leading
        stack.spacing = 14
        stack.edgeInsets = NSEdgeInsets(top: 20, left: 20, bottom: 20, right: 20)
        stack.translatesAutoresizingMaskIntoConstraints = false
        buttons.widthAnchor.constraint(equalTo: stack.widthAnchor, constant: -40).isActive = true

        let content = NSView()
        content.addSubview(stack)
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: content.leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            stack.topAnchor.constraint(equalTo: content.topAnchor),
            stack.bottomAnchor.constraint(equalTo: content.bottomAnchor),
        ])
        window.contentView = content
    }

    private func load(_ s: QixSettings) {
        countSlider.integerValue = s.count
        trailSlider.integerValue = s.trail
        speedSlider.doubleValue = s.speed
        updateLabels()
    }

    private func read() -> QixSettings {
        var s = QixSettings()
        s.count = countSlider.integerValue
        s.trail = trailSlider.integerValue
        s.speed = (speedSlider.doubleValue * 20).rounded() / 20
        return s
    }

    private func updateLabels() {
        let s = read()
        countValue.stringValue = "\(s.count)"
        trailValue.stringValue = "\(s.trail)"
        speedValue.stringValue = String(format: "%.2f×", s.speed)
    }

    @objc private func sliderChanged(_ sender: NSSlider) { updateLabels() }

    @objc private func resetDefaults(_ sender: Any?) { load(QixSettings()) }

    @objc private func cancel(_ sender: Any?) { close() }

    @objc private func ok(_ sender: Any?) {
        let s = read()
        s.save()
        onSave(s)
        close()
    }

    private func close() {
        if let parent = window.sheetParent {
            parent.endSheet(window)
        } else {
            window.orderOut(nil)
        }
    }
}
