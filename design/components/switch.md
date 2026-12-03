# Switch

An on/off control for a setting that takes effect as soon as it is toggled. A choice that
waits for a form submit uses Checkbox.

Radix `@radix-ui/react-switch`. One size.

## Anatomy

```
[root <label> row]
  [track (Radix root)]
    [thumb]
  [label text?]
```

The row is the hit target (min-height `--pm-control-height-sm`).

## API

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `label` | `string` | — | visible inline label; `aria-label` required if omitted (settings rows label it externally; SettingsRow wires `aria-labelledby`) |
| `checked` / `defaultChecked` / `onCheckedChange(boolean)` | — | — | Radix contract |
| `disabled` | `boolean` | `false` | |
| `name`, `value`, `id` | native passthrough | — | |

Attributes on track: `data-state="on|off"` (mapped from Radix `checked|unchecked`),
`data-disabled?`, `data-required?` (mirrored from injected `aria-required`).

**Required marker**: the same recipe and reasoning as `checkbox.md`. The label appends
`content: " *" / ""` in `--pm-danger-text` when `data-required` is set.

## Dimensions (token-derived, density-stable)

- Thumb: `--pm-icon-size-md` (16) circle — radius `--pm-radius-pill`.
- Track: height `calc(var(--pm-icon-size-md) + var(--pm-space-2))` (20);
  width `calc(var(--pm-icon-size-md) * 2 + var(--pm-space-2))` (36);
  radius `--pm-radius-pill`; thumb inset `calc(var(--pm-space-2) / 2)` (2).
- Thumb travel: `calc(100% - var(--pm-icon-size-md) - var(--pm-space-2))`, so the thumb
  ends with the same inset on both sides. Gap track→label `--pm-space-3`; label `text.sm`
  `--pm-text-primary`.

The pill shape applies **in every geometry, including sharp**, because a rectangular
switch looks like a button. `radius.pill` is a lawful constant (9999), not derived from
the geometry. Terminal's switch is its only rounded object. This is intended: the shape
identifies the control.

## Recipe (exact tokens)

Track transitions `background-color, border-color`; the thumb has no transition of its own
and springs on `translate` (see Motion).

| State | Tokens |
| --- | --- |
| off rest | track bg `--pm-bg-subtle` · track border `1px solid --pm-border-field` (Checkbox's control edge) · thumb bg `--pm-text-muted` · thumb border transparent · thumb shadow `--pm-shadow-raised` |
| off hover | track border `--pm-border-strong` · track bg `--pm-bg-surface` |
| on rest | track bg `--pm-accent-bg` · track border `--pm-accent-bg` · thumb bg `--pm-accent-contrast` · thumb border transparent |
| on hover | track bg `--pm-accent-bg-hover` |
| disabled off | track bg `--pm-bg-subtle` · border `--pm-border-subtle` · thumb bg `--pm-bg-subtle` · thumb border `--pm-border-subtle` |
| disabled on | track bg `--pm-border-subtle` · thumb bg `--pm-bg-surface` |

**The off thumb is drawn in `--pm-text-muted`.** The thumb's position is the state's first
signal, so the thumb must be seen where it rests. A thumb in `--pm-bg-surface` on a
`--pm-bg-subtle` track is the colour of the card it sits on, and in a dark pairing its hairline
border and its shadow do not show it either: in plain with neutral, dark, the thumb, its border
and the track's border each measure under 1.6:1 against the card. `--pm-text-muted` measures at
least 3.1:1 against the track and 3.4:1 against every surface the Switch sits on, in every
shipped pairing and mode, over WCAG 1.4.11's 3:1 for the part that shows a component's state. The on thumb is
`--pm-accent-contrast` on the accent fill, which the on-a-solid-fill floor holds.
| disabled label | `--pm-text-disabled` |
| focus | ring **around the track** with a `--pm-space-1` gap, in `--pm-border-focus-solid`, on or off (conventions §4, the around placement) |

## States

| Entry | Render | Expect |
| --- | --- | --- |
| off | `<Switch label="…" />` | `data-state="off"` |
| on | `defaultChecked` | `data-state="on"` |
| required | via FormField `required` | `data-required`, marker visible |
| disabled off / on | `disabled` (± `defaultChecked`) | `data-disabled` |
| unlabeled | `aria-label="…"` | `aria-label` present |

`requiredSelectors`: `:hover`, `:focus-visible`, `[data-state="on"]`,
`[data-disabled]`, `[data-required]`.

## Motion

Thumb position: the `switch.thumb` binding, spring `snappy`, run by the motion engine in
every web renderer (`followPlace`): the recipe places the thumb by its state with no
transition, and the thumb springs from where it is on screen to its new place. The spring
keeps its velocity and can be interrupted mid-flight, so toggling rapidly never makes the
thumb jump. Track colour over `--pm-motion-duration-control` ×
`--pm-motion-easing-standard`. At `none` and under reduced motion the thumb jumps; at
`none` the colour snaps too.

## Icons

None. There are no glyphs in the track; the thumb position and the label carry the
state.

## A11y

Radix switch semantics (`role="switch"`, `aria-checked`, Space/Enter). A real `<label>`
associates the row. A switch that draws its `label` keeps it as its name, and a person who speaks
the words they see names it (WCAG 2.5.3): an outside label, as a SettingsRow's `aria-labelledby`,
then describes the switch. Only a switch with no label of its own is named by an outside label. The state must be readable without colour: the thumb position
(left/right) is the main signal, and colour is secondary.

```contract
role control switch
name control from label when off
key Space selects on control when off
key Enter selects on control when off
```

## Agent

An agent reads whether the switch is on and whether it is disabled, and turns it on or off. A
change goes through the member's own value, so `onCheckedChange` reports an agent's change as it
reports a person's, whether or not the caller controls `checked`, and the setting takes effect at
once, as a person's toggle does.

```agent
state checked boolean as control aria-checked
state disabled boolean
action check sets checked calls onCheckedChange
action uncheck sets checked calls onCheckedChange
```
