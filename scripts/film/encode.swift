// swift scripts/film/encode.swift <frames.txt> <sound.wav> <out.mp4>   H.264 1080p60 + AAC, ready for X
import AVFoundation
import CoreGraphics
import ImageIO

let a = CommandLine.arguments, list = try String(contentsOfFile: a[1], encoding: .utf8).split(separator: "\n").map(String.init), out = URL(fileURLWithPath: a[3])
try? FileManager.default.removeItem(at: out)
let env = ProcessInfo.processInfo.environment, W = Int(env["W"] ?? "1920")!, H = W * 9 / 16, rate = Int(env["RATE"] ?? "20000000")!, w = try AVAssetWriter(outputURL: out, fileType: .mp4); w.shouldOptimizeForNetworkUse = true
let color: [String: Any] = [AVVideoColorPrimariesKey: AVVideoColorPrimaries_ITU_R_709_2, AVVideoTransferFunctionKey: AVVideoTransferFunction_ITU_R_709_2, AVVideoYCbCrMatrixKey: AVVideoYCbCrMatrix_ITU_R_709_2]
let v = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: W, AVVideoHeightKey: H, AVVideoColorPropertiesKey: color, AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: rate, AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel, AVVideoExpectedSourceFrameRateKey: 60, AVVideoMaxKeyFrameIntervalKey: 120]])
let ad = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: v, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA, kCVPixelBufferWidthKey as String: W, kCVPixelBufferHeightKey as String: H])
let s = AVAssetWriterInput(mediaType: .audio, outputSettings: [AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 48000, AVNumberOfChannelsKey: 2, AVEncoderBitRateKey: 192_000])
v.expectsMediaDataInRealTime = false; s.expectsMediaDataInRealTime = false; w.add(v); w.add(s)
let wav = AVURLAsset(url: URL(fileURLWithPath: a[2])), r = try AVAssetReader(asset: wav), tr = AVAssetReaderTrackOutput(track: wav.tracks(withMediaType: .audio)[0], outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM]); r.add(tr); r.startReading()
w.startWriting(); w.startSession(atSourceTime: .zero)
let g = DispatchGroup(), cs = CGColorSpace(name: CGColorSpace.sRGB)!; var i = 0
g.enter(); v.requestMediaDataWhenReady(on: DispatchQueue(label: "v")) {
  while v.isReadyForMoreMediaData {
    if i >= list.count { v.markAsFinished(); g.leave(); return }
    autoreleasepool {
      let src = CGImageSourceCreateWithURL(URL(fileURLWithPath: list[i]) as CFURL, nil)!, im = CGImageSourceCreateImageAtIndex(src, 0, nil)!; var pb: CVPixelBuffer?; CVPixelBufferPoolCreatePixelBuffer(nil, ad.pixelBufferPool!, &pb); CVPixelBufferLockBaseAddress(pb!, [])
      let c = CGContext(data: CVPixelBufferGetBaseAddress(pb!), width: W, height: H, bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(pb!), space: cs, bitmapInfo: CGImageAlphaInfo.noneSkipFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)!
      c.interpolationQuality = .high; c.draw(im, in: CGRect(x: 0, y: 0, width: W, height: H)); CVPixelBufferUnlockBaseAddress(pb!, []); ad.append(pb!, withPresentationTime: CMTime(value: CMTimeValue(i), timescale: 60)); i += 1
    }
  }
}
g.enter(); s.requestMediaDataWhenReady(on: DispatchQueue(label: "a")) { while s.isReadyForMoreMediaData { if let b = tr.copyNextSampleBuffer() { s.append(b) } else { s.markAsFinished(); g.leave(); return } } }
g.wait(); let done = DispatchSemaphore(value: 0); w.finishWriting { done.signal() }; done.wait()
print(w.status == .completed ? "ok \(i) frames" : "failed \(String(describing: w.error))")
