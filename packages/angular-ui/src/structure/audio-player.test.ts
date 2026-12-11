import { Component, signal } from '@angular/core'

import { audioPlayerLaw, type AudioPlayerLawProps } from '@polymorph/conformance/audio-player'

import { mountComponent } from '../mount'
import { AudioPlayer } from './AudioPlayer'

/**
 * What an AudioPlayer does with a real recording, in the Angular shell
 * (`design/components/audio-player.md`, Behaviour), as
 * `@polymorph/conformance/audio-player` states it for every web shell.
 */

/**
 * The application around the player: it holds the props the law passes and binds the player's
 * outputs in its template, as a caller's template would, so an output the player sends while it
 * mounts, such as the report of a move the first `position` asks for, reaches the law.
 */
@Component({
  selector: 'test-held-audio-player',
  imports: [AudioPlayer],
  template: `@if (law(); as law) {
    <pm-audio-player
      [src]="law.src"
      [label]="law.label"
      [duration]="law.duration"
      [position]="law.position"
      (play)="law.onPlay?.()"
      (ended)="law.onEnded?.()"
      (positionChange)="law.onPositionChange?.($event)"
    />
  }`,
})
class Held {
  readonly law = signal<AudioPlayerLawProps | undefined>(undefined)
}

audioPlayerLaw({
  shell: 'Angular',
  async mount(props) {
    const { ref } = await mountComponent(Held)
    const held = ref.instance as Held
    held.law.set(props)
    ref.changeDetectorRef.detectChanges()
    await new Promise<void>((settle) => requestAnimationFrame(() => settle()))
    return {
      async set(next) {
        held.law.update((law) => (law === undefined ? law : { ...law, ...next }))
        ref.changeDetectorRef.detectChanges()
        // The member's watchers run after the application renders, not in `detectChanges`, so
        // two sets in a row would reach them as one. A frame lets each set reach the member.
        await new Promise<void>((settle) => requestAnimationFrame(() => settle()))
      },
    }
  },
})
