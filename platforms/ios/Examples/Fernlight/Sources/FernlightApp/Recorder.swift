// Recording a take: the microphone is asked for only when a person presses
// record, the take is written as 16 kHz mono WAV, its level read four times a
// second for RecordButton, and a take stops itself at a minute, as the web
// app's does.

import AVFoundation
import Foundation
import Observation

@MainActor
@Observable
final class Recorder {
  enum Status: Sendable { case idle, asking, recording, saving }
  enum Fault: Sendable { case denied, failed }

  private(set) var status: Status = .idle
  private(set) var elapsed = 0.0
  private(set) var level = 0.0
  var fault: Fault?
  /// The last take ran to the minute and was stopped by itself.
  private(set) var full = false

  /// The longest take, in seconds.
  static let limit = 60.0

  private var recorder: AVAudioRecorder?
  private var ticker: Task<Void, Never>?
  private var file: URL?
  private let saved: @MainActor (Data, Double) -> Void

  init(saved: @escaping @MainActor (Data, Double) -> Void) {
    self.saved = saved
  }

  func start() {
    guard status == .idle else { return }
    fault = nil
    full = false
    status = .asking
    Task {
      let allowed = await AVAudioApplication.requestRecordPermission()
      guard allowed else {
        status = .idle
        fault = .denied
        return
      }
      begin()
    }
  }

  private func begin() {
    #if os(iOS)
      let session = AVAudioSession.sharedInstance()
      try? session.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
      try? session.setActive(true)
    #endif
    let url = FileManager.default.temporaryDirectory
      .appendingPathComponent("take-\(UUID().uuidString).wav")
    let settings: [String: Any] = [
      AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: Synth.rate, AVNumberOfChannelsKey: 1,
      AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false, AVLinearPCMIsBigEndianKey: false,
    ]
    guard let made = try? AVAudioRecorder(url: url, settings: settings) else {
      status = .idle
      fault = .failed
      return
    }
    made.isMeteringEnabled = true
    guard made.record() else {
      status = .idle
      fault = .failed
      return
    }
    recorder = made
    file = url
    elapsed = 0
    status = .recording
    ticker = Task { [weak self] in
      while !Task.isCancelled {
        try? await Task.sleep(for: .milliseconds(250))
        guard let self, let recorder = self.recorder else { return }
        recorder.updateMeters()
        self.elapsed = recorder.currentTime
        // Decibels from -60 to 0 read as a level from 0 to 1.
        self.level = max(0, min(1, (Double(recorder.averagePower(forChannel: 0)) + 60) / 60))
        if self.elapsed >= Self.limit {
          self.full = true
          self.stop()
          return
        }
      }
    }
  }

  func stop() {
    guard status == .recording, let recorder, let file else { return }
    ticker?.cancel()
    let seconds = recorder.currentTime
    recorder.stop()
    self.recorder = nil
    status = .saving
    level = 0
    Task {
      let data = try? Data(contentsOf: file)
      try? FileManager.default.removeItem(at: file)
      status = .idle
      if let data, seconds > 0 {
        saved(data, (seconds * 10).rounded() / 10)
      } else {
        fault = .failed
      }
    }
  }
}
