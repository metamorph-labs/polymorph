import { useEffect, useRef, useState } from 'react'

/**
 * A voice note: the microphone, read through the browser's own recorder. The sound is held as an
 * address in this sitting only. Nothing is sent anywhere, so nothing turns the sound into words.
 */

const sounds = new Map<string, string>()

/** Keeps a recording's address under the attachment that names it. */
export function keepSound(attachmentId: string, url: string): void {
  sounds.set(attachmentId, url)
}

/** The address of an attachment's recording, when this sitting made it. */
export function soundOf(attachmentId: string): string | undefined {
  return sounds.get(attachmentId)
}

/** `waiting`: the browser has asked the person and has no answer yet. */
export type RecorderFault = 'unsupported' | 'denied' | 'waiting'

interface Held {
  recorder: MediaRecorder
  stream: MediaStream
  timer: number
  context: AudioContext | null
}

export interface Recorder {
  recording: boolean
  /** Seconds since the recording began. */
  elapsed: number
  /** The input level from 0 to 1. */
  level: number
  start: () => void
  stop: () => void
}

export function useRecorder(
  onDone: (url: string, seconds: number) => void,
  onFault: (fault: RecorderFault) => void,
): Recorder {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [level, setLevel] = useState(0)
  const held = useRef<Held | null>(null)

  const release = (now: Held) => {
    window.clearInterval(now.timer)
    for (const track of now.stream.getTracks()) track.stop()
    void now.context?.close()
  }

  // A page that leaves mid-recording lets go of the microphone.
  useEffect(
    () => () => {
      if (held.current === null) return
      held.current.recorder.onstop = null
      release(held.current)
      held.current = null
    },
    [],
  )

  const start = () => {
    if (held.current !== null) return
    const devices = navigator.mediaDevices as MediaDevices | undefined
    if (devices?.getUserMedia === undefined || typeof MediaRecorder === 'undefined') {
      onFault('unsupported')
      return
    }
    // A browser may hold its question open for as long as the person leaves it, and the page is
    // told nothing meanwhile. After a moment the page says what it waits for.
    let answered = false
    window.setTimeout(() => {
      if (!answered) onFault('waiting')
    }, 1500)
    devices.getUserMedia({ audio: true }).then(
      (stream) => {
        answered = true
        const recorder = new MediaRecorder(stream)
        const chunks: Blob[] = []
        const began = performance.now()
        let context: AudioContext | null = null
        let read = () => 0
        try {
          context = new AudioContext()
          const analyser = context.createAnalyser()
          context.createMediaStreamSource(stream).connect(analyser)
          const samples = new Uint8Array(analyser.fftSize)
          read = () => {
            analyser.getByteTimeDomainData(samples)
            let peak = 0
            for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128) / 128)
            return peak
          }
        } catch {
          // No level is drawn. The recording itself does not need it.
        }
        const timer = window.setInterval(() => {
          setElapsed((performance.now() - began) / 1000)
          setLevel(read())
        }, 120)
        const now: Held = { recorder, stream, timer, context }
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data)
        }
        recorder.onstop = () => {
          release(now)
          held.current = null
          setRecording(false)
          setElapsed(0)
          setLevel(0)
          if (chunks.length === 0) return
          const sound = new Blob(chunks, { type: recorder.mimeType })
          onDone(
            URL.createObjectURL(sound),
            Math.max(1, Math.round((performance.now() - began) / 1000)),
          )
        }
        held.current = now
        recorder.start()
        setRecording(true)
      },
      () => {
        answered = true
        onFault('denied')
      },
    )
  }

  const stop = () => {
    if (held.current?.recorder.state === 'recording') held.current.recorder.stop()
  }

  return { recording, elapsed, level, start, stop }
}
