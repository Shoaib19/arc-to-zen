// Extract JPEG frames from a video: swift frames.swift <video> <outdir> <fps>
import AVFoundation
import AppKit
let args = CommandLine.arguments
let asset = AVURLAsset(url: URL(fileURLWithPath: args[1])); let out = args[2]; let fps = Double(args[3])!
let dur = CMTimeGetSeconds(asset.duration)
print("duration", dur)
let gen = AVAssetImageGenerator(asset: asset)
gen.appliesPreferredTrackTransform = true
gen.maximumSize = CGSize(width: 1200, height: 1200)
gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero
var t = 0.0; var i = 0
while t < dur {
  if let img = try? gen.copyCGImage(at: CMTime(seconds: t, preferredTimescale: 600), actualTime: nil) {
    let data = NSBitmapImageRep(cgImage: img).representation(using: .jpeg, properties: [.compressionFactor: 0.6])!
    try! data.write(to: URL(fileURLWithPath: String(format: "%@/f_%03d_%.1fs.jpg", out, i, t)))
  }
  t += 1.0 / fps; i += 1
}
