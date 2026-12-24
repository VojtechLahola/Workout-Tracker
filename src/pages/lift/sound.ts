import { useState } from 'react'
import { recall, remember } from './remember'

let audio: AudioContext | undefined

/** Browsers only allow sound that was made ready during a tap, so this runs when a set is ticked off. */
export function unlockSound() {
  try {
    audio ??= new AudioContext()
    void audio.resume().catch(() => {})
  } catch { /* no sound on this device */ }
}

/** Two short soft tones. */
export function playSound() {
  if (audio?.state !== 'running') return
  for (const [after, pitch] of [[0, 660], [0.18, 880]] as const) {
    const at = audio.currentTime + after
    const tone = audio.createOscillator()
    const volume = audio.createGain()
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.25, at + 0.015)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.16)
    tone.connect(volume).connect(audio.destination)
    tone.start(at)
    tone.stop(at + 0.17)
  }
}

/** Whether a sound plays at the end of a rest. Remembered on this device. */
export function useSound() {
  const [on, setOn] = useState(() => recall('rest-sound', true, (v) => typeof v === 'boolean'))
  const toggle = () => {
    setOn(!on)
    remember('rest-sound', !on)
    if (!on) unlockSound()
  }
  return { on, toggle }
}
