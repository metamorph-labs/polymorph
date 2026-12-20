import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Recording from the microphone. The browser is asked for the microphone when `start` is called
 * and at no other time. Every way a recording can fail to begin has a name, so the page can say
 * which it was.
 */

export type RecorderStatus = 'idle' | 'asking' | 'recording' | 'saving'

export type RecorderFault =
  /** The browser has no recorder, or the page is not on a secure address. */
  | 'unsupported'
  /** The person, or the browser's policy, refused the microphone. */
  | 'denied'
  | 'nodevice'
  | 'failed'

/** The longest take, in seconds. A recording that reaches it is stopped and kept. */
export const LONGEST_TAKE = 60

export interface Recorded {
  blob: Blob
  seconds: number
  /** The recording ran to the limit and was stopped there. */
  full: boolean
}

export interface Recorder {
  status: RecorderStatus
  /** Whole seconds recorded so far. */
  elapsed: number
  /** The input level, from 0 to 1. */
  level: number
  fault: RecorderFault | null
  start: () => void
  stop: () => void
  clearFault: () => void
}

interface Session {
  recorder: MediaRecorder
  stream: MediaStream
  context: AudioContext | null
  timer: number
  startedAt: number
  full: boolean
  discard: boolean
}

function faultOf(error: unknown): RecorderFault {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'nodevice'
  return 'failed'
}

export function useRecorder(onTake: (recorded: Recorded) => void | Promise<void>): Recorder {
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [level, setLevel] = useState(0)
  const [fault, setFault] = useState<RecorderFault | null>(null)
  const session = useRef<Session | null>(null)
  const taken = useRef(onTake)
  useEffect(() => {
    taken.current = onTake
  }, [onTake])

  const release = useCallback((held: Session) => {
    window.clearInterval(held.timer)
    for (const track of held.stream.getTracks()) track.stop()
    void held.context?.close()
    if (session.current === held) session.current = null
  }, [])

  // Leaving the page ends a recording without keeping it, and gives the microphone back.
  useEffect(
    () => () => {
      const held = session.current
      if (held === null) return
      held.discard = true
      if (held.recorder.state !== 'inactive') held.recorder.stop()
      release(held)
    },
    [release],
  )

  const stop = useCallback(() => {
    const held = session.current
    if (held === null || held.recorder.state === 'inactive') return
    setStatus('saving')
    held.recorder.stop()
  }, [])

  const start = useCallback(() => {
    if (session.current !== null || status !== 'idle') return
    setFault(null)
    const devices = navigator.mediaDevices as MediaDevices | undefined
    if (devices?.getUserMedia === undefined || typeof MediaRecorder === 'undefined') {
      setFault('unsupported')
      return
    }
    setStatus('asking')
    devices.getUserMedia({ audio: true }).then(
      (stream) => {
        let recorder: MediaRecorder
        try {
          recorder = new MediaRecorder(stream)
        } catch {
          for (const track of stream.getTracks()) track.stop()
          setFault('unsupported')
          setStatus('idle')
          return
        }
        const chunks: Blob[] = []
        let context: AudioContext | null = null
        let analyser: AnalyserNode | null = null
        try {
          context = new AudioContext()
          analyser = context.createAnalyser()
          analyser.fftSize = 512
          context.createMediaStreamSource(stream).connect(analyser)
        } catch {
          // The level is a nicety. The recording goes on without it.
          analyser = null
        }
        const wave = new Uint8Array(analyser?.fftSize ?? 0)
        const held: Session = {
          recorder,
          stream,
          context,
          startedAt: performance.now(),
          full: false,
          discard: false,
          timer: window.setInterval(() => {
            const seconds = (performance.now() - held.startedAt) / 1000
            setElapsed(Math.floor(seconds))
            if (analyser !== null) {
              analyser.getByteTimeDomainData(wave)
              let sum = 0
              for (const value of wave) sum += ((value - 128) / 128) ** 2
              setLevel(Math.min(1, Math.sqrt(sum / wave.length) * 4))
            }
            if (seconds >= LONGEST_TAKE && recorder.state !== 'inactive') {
              held.full = true
              setStatus('saving')
              recorder.stop()
            }
          }, 120),
        }
        session.current = held
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data)
        }
        recorder.onerror = () => {
          held.discard = true
          release(held)
          setFault('failed')
          setStatus('idle')
        }
        recorder.onstop = () => {
          const seconds = (performance.now() - held.startedAt) / 1000
          release(held)
          if (held.discard) return
          const blob = new Blob(chunks, { type: recorder.mimeType })
          if (blob.size === 0 || seconds < 0.3) {
            setFault('failed')
            setStatus('idle')
            return
          }
          void Promise.resolve(taken.current({ blob, seconds, full: held.full })).finally(() =>
            setStatus('idle'),
          )
        }
        setElapsed(0)
        setLevel(0)
        recorder.start()
        setStatus('recording')
      },
      (error: unknown) => {
        setFault(faultOf(error))
        setStatus('idle')
      },
    )
  }, [release, status])

  return { status, elapsed, level, fault, start, stop, clearFault: () => setFault(null) }
}
