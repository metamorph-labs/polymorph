import type { Cite } from './types'

/**
 * What the scripted assistant knows how to write for each seeded project: the summary it gives,
 * and one document, table, chart, script and screen. The assistant's library turns these into
 * timed turns. A project a person creates has no playbook, and the library writes from its
 * sources alone.
 */

export interface Point {
  /** A bold label and a sentence. The library writes the citation mark after it. */
  label: string
  text: string
  cite: Cite
}

export interface Playbook {
  projectId: string
  /** The prompts an empty conversation offers. */
  prompts: string[]
  summary: { lead: string; points: Point[]; close: string }
  brief: { title: string; markdown: string; cites: Cite[]; reply: string; questions: string[] }
  table: {
    title: string
    columns: string[]
    rows: (string | number)[][]
    cites: Cite[]
    reply: string
  }
  chart: {
    title: string
    form: 'bar' | 'line'
    unit: string
    columns: string[]
    rows: (string | number)[][]
    /** The query the assistant asks to run before it draws the chart. */
    query: string
    table: string
    cites: Cite[]
    reply: string
  }
  code: { title: string; language: string; text: string; test: string; reply: string }
  screen: { title: string; spec: unknown; reply: string }
  send: { to: string; subject: string; body: string }
}

const cite = (sourceId: string, paragraph: number): Cite => ({ sourceId, paragraph })

const NIGHT_BUSES: Playbook = {
  projectId: 'night-buses',
  prompts: [
    'Draft a brief for the council from these sources',
    'What do the sources say riders want most?',
    'Compare the three fare options in a table',
    'Chart boardings by hour of the night',
  ],
  summary: {
    lead: 'Across the seven sources, the same picture comes up from the survey, the data and both interviews.',
    points: [
      {
        label: 'Night riders are workers.',
        text: '61 percent of riders are travelling to or from a job, and only 22 percent are coming home from an evening out.',
        cite: cite('rider-survey', 1),
      },
      {
        label: 'They want frequency first.',
        text: '38 percent would ride more with a bus every 15 minutes. A new route came last, at 9 percent.',
        cite: cite('rider-survey', 3),
      },
      {
        label: 'The wait is the unsafe part.',
        text: 'Seventeen of the 46 night stops have no working light, and the five worst stops carry a fifth of all boardings.',
        cite: cite('stop-audit', 1),
      },
      {
        label: 'Demand holds up late.',
        text: 'A third of night boardings happen after two in the morning, when each route runs only every 40 minutes.',
        cite: cite('boardings-notes', 1),
      },
      {
        label: 'Another city has tried it.',
        text: 'When Corran doubled frequency on its original routes, ridership rose 41 percent and four fifths of the growth came on those routes.',
        cite: cite('corran-case', 1),
      },
    ],
    close:
      'The sources disagree only about fares. The finance memo sets a flat fare against spending the same money on frequency, and does not choose.',
  },
  brief: {
    title: 'Night buses: a brief for the council',
    cites: [
      cite('rider-survey', 3),
      cite('boardings-notes', 2),
      cite('stop-audit', 2),
      cite('fare-memo', 3),
    ],
    reply:
      'I wrote the brief and opened it beside this conversation. It leads with the recommendation, because a council paper is read from the top: run the N4 and N7 every 20 minutes and light the five worst stops [1][3]. The fare section sets out the three options without choosing, as the finance memo does [4]. The hospital timing is the detail I would check with the operator before it goes out [2].',
    questions: [
      'Can the operator staff a 20 minute service on the N4 and N7 without new drivers?',
      'Would the hospital move handover by ten minutes if the bus could not move?',
      'Does the tap data undercount Fenwick and Harbour enough to change the ranking of stops?',
    ],
    markdown: `# Night buses after midnight

## Recommendation

Run the N4 and N7 every 20 minutes from midnight to two, and light the five worst stops before winter. Hold the fare where it is for one year and measure.

## Who rides at night

The night network carries 2,410 boardings on an average weeknight. Most riders are going to or from work: hospital staff, cleaners, hotel and warehouse workers. They pay single fares because their shifts change from week to week.

## What they asked for

- A bus every 15 minutes was the first choice of 38 percent of riders.
- Lit and sheltered stops came second at 27 percent.
- A cheaper fare came third at 18 percent, and a new route last at 9 percent.

## Where the wait is worst

Seventeen of 46 stops have no working light. The five worst are St Aldric's Hospital, Fenwick Estate, Harbour Road depot, Canal Street and Northgate Circus, and together they carry a fifth of night boardings. Lighting all seventeen costs about £41,000.

## The hospital

St Aldric's is the busiest stop on the network, and two thirds of its riders board between 00:10 and 00:40. The N4 leaves at 00:20 and 00:50. A departure at 00:35 would meet the end of the late shift.

## Fares

The finance office sets out three options: a flat £2 fare, a £4 nightly cap, or the same money spent on frequency. The survey ranks frequency above price, and Corran's experience points the same way.

## What we do not know

Cash fares are undercounted in Fenwick and Harbour, so boardings there are a floor.
`,
  },
  table: {
    title: 'Fare options compared',
    columns: [
      'Option',
      'What changes',
      'Cost a year (£)',
      'Who it helps most',
      'Riders who chose it (%)',
    ],
    rows: [
      ['A: flat £2 fare', 'Night single falls from £3.20 to £2', 310000, 'Every paying rider', 18],
      [
        'B: £4 nightly cap',
        'A return costs no more than two day singles',
        120000,
        'Riders who travel both ways',
        18,
      ],
      [
        'C: frequency',
        'One extra bus an hour on the N4, all night',
        310000,
        'Riders at the busiest stops',
        38,
      ],
      ['Lighting only', 'Solar columns at 17 dark stops', 41000, 'Riders who wait in the dark', 27],
    ],
    cites: [
      cite('fare-memo', 1),
      cite('fare-memo', 2),
      cite('fare-memo', 3),
      cite('stop-audit', 3),
      cite('rider-survey', 3),
    ],
    reply:
      'The table is open beside the conversation. I put the lighting fix next to the three fare options because it competes for the same money and costs a seventh as much [4]. The last column is the share of riders who named that change as the one that would make them ride more [5], so options A and B share the "cheaper fare" answer. The costs are the finance office\'s own [1][2][3].',
  },
  chart: {
    title: 'Weeknight boardings by hour',
    form: 'bar',
    unit: 'boardings',
    columns: ['Hour', 'N4', 'N7', 'N11'],
    rows: [
      ['00:00', 340, 257, 123],
      ['01:00', 289, 218, 103],
      ['02:00', 227, 171, 82],
      ['03:00', 156, 118, 56],
      ['04:00', 128, 96, 46],
    ],
    table: 'boardings_q3',
    query: `SELECT strftime('%H:00', tapped_at) AS hour,
       route,
       ROUND(COUNT(*) / 65.0) AS boardings
FROM boardings_q3
WHERE weekday BETWEEN 1 AND 5
  AND time(tapped_at) < '05:00'
GROUP BY hour, route
ORDER BY hour, route;`,
    cites: [cite('boardings-notes', 0), cite('boardings-notes', 1)],
    reply:
      'The query ran against the boardings file and the chart is open. Boardings fall each hour but never collapse: the hour from two still carries 480 riders across the three routes [2]. The N4 carries nearly half of every hour [1]. Ask me to switch it to lines if you want to compare the slopes.',
  },
  code: {
    title: 'headway_gaps.py',
    language: 'python',
    reply:
      'Here is a script that reads the timetable and lists every gap at a stop longer than a threshold. I wrote it against the columns the boardings notes describe. It reads a file you give it and sends nothing anywhere. Run it with `python headway_gaps.py timetable.csv 25` to list gaps over 25 minutes.',
    text: `import csv
import sys
from datetime import datetime, timedelta


def read_departures(path):
    """Departures by (route, stop), each a sorted list of times."""
    by_stop = {}
    with open(path, newline="") as handle:
        for row in csv.DictReader(handle):
            when = datetime.strptime(row["departs"], "%H:%M")
            by_stop.setdefault((row["route"], row["stop"]), []).append(when)
    for times in by_stop.values():
        times.sort()
    return by_stop


def gaps(times, threshold):
    """Pairs of departures further apart than the threshold."""
    limit = timedelta(minutes=threshold)
    return [(a, b) for a, b in zip(times, times[1:]) if b - a > limit]


def main(path, threshold):
    for (route, stop), times in sorted(read_departures(path).items()):
        for start, end in gaps(times, threshold):
            minutes = int((end - start).total_seconds() // 60)
            print(f"{route:>4}  {stop:<24} {start:%H:%M} -> {end:%H:%M}  {minutes} min")


if __name__ == "__main__":
    main(sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 20)
`,
    test: `

def test_gaps_finds_the_long_wait():
    times = [datetime(1900, 1, 1, 0, 20), datetime(1900, 1, 1, 0, 50), datetime(1900, 1, 1, 1, 5)]
    found = gaps(times, 20)
    assert len(found) == 1
    assert found[0][1] - found[0][0] == timedelta(minutes=30)
`,
  },
  screen: {
    title: 'Rider intercept survey',
    reply:
      'I drew a five question intercept survey as a screen. It is live: fill it in and press the button, and the answers come back to this conversation as data. Nothing is stored or sent anywhere else.',
    spec: {
      spec: 'polymorph-screen/1',
      name: 'RiderIntercept',
      purpose: 'A short survey an interviewer fills in with a rider at a night stop.',
      inputs: [{ name: 'onSubmit', type: '() => void' }],
      root: {
        component: 'Card',
        props: { title: 'Night rider survey' },
        children: [
          {
            component: 'Stack',
            props: { gap: 4 },
            children: [
              {
                component: 'Text',
                props: { tone: 'secondary' },
                children: [
                  'Five questions, about a minute. Asked at the stop, between midnight and five.',
                ],
              },
              {
                component: 'FormField',
                props: { label: 'Why are you travelling tonight?' },
                children: [
                  {
                    component: 'RadioGroup',
                    props: {
                      name: 'purpose',
                      defaultValue: 'work',
                      options: [
                        { $object: { value: 'work', label: 'To or from work' } },
                        { $object: { value: 'out', label: 'An evening out' } },
                        { $object: { value: 'care', label: 'Caring for someone' } },
                        { $object: { value: 'other', label: 'Something else' } },
                      ],
                    },
                  },
                ],
              },
              {
                component: 'FormField',
                props: { label: 'Which route are you waiting for?' },
                children: [
                  {
                    component: 'Select',
                    props: {
                      name: 'route',
                      placeholder: 'Choose a route',
                      options: [
                        { $object: { value: 'N4', label: 'N4 Harbour to Northgate' } },
                        { $object: { value: 'N7', label: 'N7 Centre to Fenwick Estate' } },
                        { $object: { value: 'N11', label: 'N11 Centre to Airport Road' } },
                      ],
                    },
                  },
                ],
              },
              {
                component: 'FormField',
                props: {
                  label: 'How long have you waited?',
                  description: 'In minutes, as the rider says it.',
                },
                children: [
                  {
                    component: 'NumberInput',
                    props: { name: 'waitMinutes', min: 0, max: 120, defaultValue: 20 },
                  },
                ],
              },
              {
                component: 'Checkbox',
                props: { name: 'feltUnsafe', label: 'The rider said the stop feels unsafe' },
              },
              {
                component: 'FormField',
                props: { label: 'What would make you ride more?' },
                children: [{ component: 'Textarea', props: { name: 'wish', rows: 3 } }],
              },
              {
                component: 'Button',
                props: { label: 'Record this answer', icon: 'confirm', onClick: { $: 'onSubmit' } },
              },
            ],
          },
        ],
      },
    },
  },
  send: {
    to: 'transport-committee@marlowequay-council.example',
    subject: 'Night buses: what the evidence says, in five lines',
    body: 'Most night riders are workers. They ask for frequency before price. Seventeen stops are unlit. The hospital bus misses the end of the late shift by fifteen minutes. A full brief follows on Friday.',
  },
}

const COLD_CHAIN: Playbook = {
  projectId: 'cold-chain',
  prompts: [
    'Which liner should we switch to, and why?',
    'Draft a decision memo for the packaging switch',
    'Put the three liners side by side in a table',
    'Chart hours under 5 °C for each liner',
  ],
  summary: {
    lead: 'The trial, the refund data and the cost model point the same way, with one condition.',
    points: [
      {
        label: 'Wool is close to polystyrene.',
        text: 'Polystyrene held under 5 degrees for a median of 41 hours and wool for 38. Paper honeycomb managed 27.',
        cite: cite('rig-notes', 2),
      },
      {
        label: 'The box fails on the second day.',
        text: 'Nine in ten warm refunds had spent more than 36 hours in transit, almost all on the 48 hour service in July and August.',
        cite: cite('returns-notes', 3),
      },
      {
        label: 'Customers want rid of polystyrene.',
        text: '212 customers complained about it in six months, and 41 long-standing customers cancelled over packaging waste.',
        cite: cite('complaints-digest', 0),
      },
      {
        label: 'Wool costs more.',
        text: 'It adds about £9,700 a month at current volume, or £5,200 if one liner in four comes back.',
        cite: cite('cost-model', 4),
      },
      {
        label: 'The sleeve is the weak point.',
        text: 'Two wool boxes arrived damp and lost four hours. The supplier offers a thicker sleeve for 6 pence.',
        cite: cite('rig-notes', 4),
      },
    ],
    close:
      'So the answer is wool with the thicker sleeve, plus a fourth gel pack on the 48 hour service. Paper is cheaper but its wall warms after 14 hours, which the food safety memo only allows with a stricter packing guide.',
  },
  brief: {
    title: 'Decision memo: switching the liner',
    cites: [
      cite('rig-notes', 2),
      cite('returns-notes', 3),
      cite('cost-model', 4),
      cite('safety-memo', 1),
    ],
    reply:
      'The memo is open beside this conversation. It recommends wool with the thicker sleeve and says what it costs [3]. I kept the trial numbers in one short section [1] and put the real failure, the second day in transit, ahead of the material choice [2]. The validation section is there because compliance will not sign without thirty logged boxes [4].',
    questions: [
      'Does the thicker sleeve survive the packing line at full speed?',
      'Will the courier accept a fourth gel pack without moving the box up a weight band?',
      'What return rate do we need for wool to cost the same as polystyrene?',
    ],
    markdown: `# Switching the liner

## Decision asked for

Move from the polystyrene shell to the wool felt liner with the thicker sleeve, starting with the 24 hour service in the autumn.

## Why now

Polystyrene is the thing customers complain about most. 212 wrote in about it in six months, and 41 long-standing customers cancelled over it.

## What the trial showed

- Polystyrene stayed under 5 °C for 41 hours.
- Wool stayed under 5 °C for 38 hours, and 43 with a fourth gel pack.
- Paper honeycomb stayed under 5 °C for 27 hours, and its wall warmed after 14.

## Where boxes really fail

Nine in ten warm refunds had been in transit for more than 36 hours. The liner is not the main cause. A missed delivery is. A fourth gel pack on the 48 hour service covers that case for 19 pence.

## What it costs

Wool is £2.18 a liner against £1.42. That is £9,700 a month more at 18,000 boxes, or about £5,200 if one liner in four comes back through the return scheme.

## Before we ship

Compliance needs thirty logged boxes through the summer profile with the worst box under the limit. The supplier's lead time is five weeks.
`,
  },
  table: {
    title: 'Three liners side by side',
    columns: [
      'Liner',
      'Hours under 5 °C',
      'With 4th gel pack',
      'Unit cost (£)',
      'CO2e per box (kg)',
      'Customers rating 4 or 5 (%)',
    ],
    rows: [
      ['Polystyrene shell', 41, 44, 1.42, 1.9, 38],
      ['Wool felt', 38, 43, 2.18, 1.1, 71],
      ['Paper honeycomb', 27, 33, 1.65, 0.8, 0],
    ],
    cites: [
      cite('rig-notes', 2),
      cite('cost-model', 0),
      cite('lifecycle-paper', 0),
      cite('complaints-digest', 2),
    ],
    reply:
      'The comparison is open. Hours are medians from the summer rig [1], costs are per box at 18,000 a month [2] and the carbon figures are for a single trip [3]. Paper has no customer rating yet because nobody has received it [4], so its zero is a gap in the data and not a score.',
  },
  chart: {
    title: 'Hours under 5 °C by liner',
    form: 'bar',
    unit: 'hours',
    columns: ['Liner', 'Three gel packs', 'Four gel packs'],
    rows: [
      ['Polystyrene', 41, 44],
      ['Wool felt', 38, 43],
      ['Paper honeycomb', 27, 33],
    ],
    table: 'rig_loggers',
    query: `SELECT liner,
       gel_packs,
       MEDIAN(hours_under_5c) AS hours
FROM rig_loggers
WHERE position = 'core'
GROUP BY liner, gel_packs
ORDER BY hours DESC;`,
    cites: [cite('rig-notes', 2), cite('rig-notes', 1)],
    reply:
      'The chart is open. With three gel packs only polystyrene and wool clear 36 hours, which is where the warm refunds start [1]. A fourth pack lifts paper to 33 hours, still short of that line. These are core readings. The wall of a paper box warms much sooner [2].',
  },
  code: {
    title: 'hours_under_limit.py',
    language: 'python',
    reply:
      'This script reads the logger export and reports, for each box, how long its core stayed under the limit. It is what I would run on the thirty validation boxes. It reads a local file and prints a table. Use `python hours_under_limit.py loggers.csv 5`.',
    text: `import csv
import sys
from collections import defaultdict
from statistics import median


def hours_under(readings, limit):
    """Hours until the first reading over the limit. Readings are (hour, celsius)."""
    for hour, celsius in sorted(readings):
        if celsius > limit:
            return hour
    return max(hour for hour, _ in readings)


def main(path, limit):
    boxes = defaultdict(list)
    liners = {}
    with open(path, newline="") as handle:
        for row in csv.DictReader(handle):
            if row["position"] != "core":
                continue
            boxes[row["box"]].append((float(row["hour"]), float(row["celsius"])))
            liners[row["box"]] = row["liner"]

    by_liner = defaultdict(list)
    for box, readings in boxes.items():
        by_liner[liners[box]].append(hours_under(readings, limit))

    for liner, hours in sorted(by_liner.items()):
        print(f"{liner:<18} median {median(hours):5.1f} h   worst {min(hours):5.1f} h   n={len(hours)}")


if __name__ == "__main__":
    main(sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 5.0)
`,
    test: `

def test_hours_under_stops_at_the_first_warm_reading():
    readings = [(0, 2.0), (12, 3.5), (24, 4.8), (36, 5.4), (48, 7.0)]
    assert hours_under(readings, 5) == 36
`,
  },
  screen: {
    title: 'Box arrival check',
    reply:
      'I drew the arrival check as a screen a packer or a pilot customer could fill in. It is live. Set the readings and press the button, and the values come back here as data.',
    spec: {
      spec: 'polymorph-screen/1',
      name: 'ArrivalCheck',
      purpose: 'Records the state of one box when it is opened.',
      inputs: [{ name: 'onSubmit', type: '() => void' }],
      root: {
        component: 'Card',
        props: { title: 'Box arrival check' },
        children: [
          {
            component: 'Stack',
            props: { gap: 4 },
            children: [
              {
                component: 'Text',
                props: { tone: 'secondary' },
                children: ['One check per box, as soon as it is opened.'],
              },
              {
                component: 'FormField',
                props: { label: 'Liner' },
                children: [
                  {
                    component: 'RadioGroup',
                    props: {
                      name: 'liner',
                      orientation: 'horizontal',
                      defaultValue: 'wool',
                      options: [
                        { $object: { value: 'polystyrene', label: 'Polystyrene' } },
                        { $object: { value: 'wool', label: 'Wool' } },
                        { $object: { value: 'paper', label: 'Paper' } },
                      ],
                    },
                  },
                ],
              },
              {
                component: 'FormField',
                props: {
                  label: 'Core temperature',
                  description: 'Probe the centre of the payload. The limit is 5 °C.',
                },
                children: [
                  {
                    component: 'NumberInput',
                    props: { name: 'coreCelsius', step: 0.1, suffix: '°C', defaultValue: 3.8 },
                  },
                ],
              },
              {
                component: 'FormField',
                props: { label: 'Hours in transit' },
                children: [
                  {
                    component: 'NumberInput',
                    props: { name: 'transitHours', min: 0, max: 96, defaultValue: 26 },
                  },
                ],
              },
              {
                component: 'Switch',
                props: {
                  name: 'gelFrozen',
                  label: 'Gel packs still part frozen',
                  defaultChecked: true,
                },
              },
              {
                component: 'Checkbox',
                props: { name: 'sleeveTorn', label: 'The liner sleeve is torn or damp' },
              },
              {
                component: 'FormField',
                props: { label: 'Notes' },
                children: [{ component: 'Textarea', props: { name: 'notes', rows: 2 } }],
              },
              {
                component: 'Button',
                props: { label: 'Log this box', icon: 'confirm', onClick: { $: 'onSubmit' } },
              },
            ],
          },
        ],
      },
    },
  },
  send: {
    to: 'ops-leads@saltmarsh-kitchen.example',
    subject: 'Liner trial: the short version',
    body: 'Wool holds 38 hours against 41 for polystyrene. Boxes fail on a second day in transit, not in normal delivery. Recommendation: wool with the thicker sleeve, a fourth gel pack on the 48 hour service. Cost is about £5,200 a month with returns.',
  },
}

const ONBOARDING: Playbook = {
  projectId: 'onboarding',
  prompts: [
    'Where do new users drop off, and why?',
    'Draft a one-page plan to fix the first session',
    'Compare our setup with the three rivals',
    'Chart the sign-up funnel',
  ],
  summary: {
    lead: 'The funnel says where people leave and the interviews say why, and they agree.',
    points: [
      {
        label: 'The bank step loses the most people.',
        text: '210 of 820 leave there, and it is the only step whose skip link is below the fold on a phone.',
        cite: cite('funnel-notes', 1),
      },
      {
        label: 'It is asked for too early.',
        text: '39 percent of people who left said exactly that, and the word that comes up most in their own words is "yet".',
        cite: cite('exit-survey', 1),
      },
      {
        label: 'The tax question stalls the rest.',
        text: 'Nine of twelve interviewees are too small to charge VAT, and the screen asks which scheme they use.',
        cite: cite('interview-synthesis', 3),
      },
      {
        label: 'A sent invoice is the whole game.',
        text: 'Of 205 people who sent one, 188 were still active a month later. Of the 795 who did not, 23 were.',
        cite: cite('funnel-notes', 4),
      },
      {
        label: 'Rivals put the invoice first.',
        text: 'Pennywright opens a finished invoice to edit and does not mention the bank until it has been sent.',
        cite: cite('rival-teardown', 0),
      },
    ],
    close:
      'Connecting a bank first does not predict success: people who skip it send an invoice as often as people who connect. It only filters.',
  },
  brief: {
    title: 'First session: a one-page plan',
    cites: [
      cite('funnel-notes', 4),
      cite('exit-survey', 1),
      cite('interview-synthesis', 3),
      cite('rival-teardown', 3),
    ],
    reply:
      'The plan is open beside the conversation. It has one goal, a sent invoice in the first ten minutes [1], and three changes in the order I would ship them. Moving the bank step is first because it is the largest loss and the cheapest fix [2]. The tax change follows the rival pattern of asking a yes or no question with No selected [3][4].',
    questions: [
      'Does moving the bank step lower the share of users who ever connect one?',
      'How many invoices with wrong tax have already been sent, and do we tell those users?',
      'Can the uploader resize a phone photo instead of refusing it?',
    ],
    markdown: `# The first session

## Goal

A new user sends a real invoice within ten minutes of signing up. Everything else in setup can wait until after that.

## Why this goal

Of the people who send an invoice, nine in ten are still active a month later. Of the people who do not, three in a hundred are.

## Three changes, in order

1. Move the bank connection out of setup. Make it a card on the home page with the reason beside it.
2. Replace the VAT scheme question with "Do you charge VAT?" and select No. Show schemes only after a Yes.
3. Open a finished invoice with the user's name on it straight after the email is confirmed.

## What we expect

The bank step loses 210 of every 820 people today. If half of them continue, about 70 more invoices are sent per thousand sign-ups.

## What could go wrong

Fewer people may connect a bank at all. Rivals accept that trade, and our own data shows connecting first does not predict a sent invoice.

## How we will know

Watch one number: the share of sign-ups who send an invoice in their first session. It is 20.5 percent today.
`,
  },
  table: {
    title: 'Setup flows compared',
    columns: [
      'Product',
      'Screens before the product',
      'When the bank is asked',
      'How tax is asked',
      'Minutes to a first invoice',
    ],
    rows: [
      ['Brassline (ours)', 6, 'Step 2 of setup', 'Choose a VAT scheme', 11],
      ['Pennywright', 2, 'After the first invoice is sent', 'Yes or no, No selected', 3],
      ['Quillbook', 14, 'Screen 9 of the questionnaire', 'Scheme and accounting basis', 19],
      ['Mintrow', 1, 'A card on the home page', 'Inferred from turnover', 6],
    ],
    cites: [
      cite('rival-teardown', 0),
      cite('rival-teardown', 1),
      cite('rival-teardown', 2),
      cite('funnel-notes', 0),
    ],
    reply:
      'The comparison is open. Our flow sits between Pennywright, which reaches an invoice in two screens [1], and Quillbook, which takes fourteen [2]. Mintrow is quick but its sandbox confused us twice [3]. The minutes for Brassline are the median from the funnel export for people who did finish [4].',
  },
  chart: {
    title: 'Sign-up funnel',
    form: 'bar',
    unit: 'people',
    columns: ['Step', 'People'],
    rows: [
      ['Signed up', 1000],
      ['Confirmed email', 820],
      ['Past the bank step', 610],
      ['Finished profile', 440],
      ['Created an invoice', 290],
      ['Sent an invoice', 205],
    ],
    table: 'signup_funnel',
    query: `SELECT step_name AS step,
       COUNT(DISTINCT user_id) AS people
FROM signup_funnel
WHERE cohort = 'last_1000'
GROUP BY step_name
ORDER BY MIN(step_order);`,
    cites: [cite('funnel-notes', 0), cite('funnel-notes', 1)],
    reply:
      'The chart is open. Of 1,000 sign-ups, 205 send an invoice [1]. The two steepest drops are the bank step, which loses 210 people, and the gap between the profile and the first invoice, which loses 150 [2].',
  },
  code: {
    title: 'first_session_rate.sql',
    language: 'sql',
    reply:
      'This query gives the one number the plan watches: the share of sign-ups who send an invoice in their first session, by week. A session ends after thirty minutes without an event. I wrote it for the events table the funnel notes describe and have not run it.',
    text: `WITH first_session AS (
  SELECT user_id,
         MIN(occurred_at) AS started_at
  FROM events
  WHERE name = 'signed_up'
  GROUP BY user_id
),
sent_in_session AS (
  SELECT DISTINCT e.user_id
  FROM events e
  JOIN first_session f ON f.user_id = e.user_id
  WHERE e.name = 'invoice_sent'
    AND e.occurred_at < f.started_at + INTERVAL '30 minutes'
)
SELECT date_trunc('week', f.started_at) AS week,
       COUNT(*) AS sign_ups,
       COUNT(s.user_id) AS sent_first_session,
       ROUND(100.0 * COUNT(s.user_id) / COUNT(*), 1) AS rate_percent
FROM first_session f
LEFT JOIN sent_in_session s ON s.user_id = f.user_id
GROUP BY 1
ORDER BY 1;
`,
    test: `

-- Check: the rate for a week can never be above 100 or below 0.
SELECT week
FROM first_session_rate
WHERE rate_percent NOT BETWEEN 0 AND 100;
`,
  },
  screen: {
    title: 'One-screen first invoice',
    reply:
      'I drew the first screen of the new flow: an invoice a new user can send without finishing setup. It is live, so you can try the yes or no tax question. Press the button and the values come back to this conversation.',
    spec: {
      spec: 'polymorph-screen/1',
      name: 'FirstInvoice',
      purpose: 'A new user writes and sends one invoice before any other setup.',
      inputs: [{ name: 'onSend', type: '() => void' }],
      root: {
        component: 'Card',
        props: { title: 'Your first invoice' },
        children: [
          {
            component: 'Stack',
            props: { gap: 4 },
            children: [
              {
                component: 'Text',
                props: { tone: 'secondary' },
                children: [
                  'Three details and it is ready to send. You can change everything later.',
                ],
              },
              {
                component: 'FormField',
                props: { label: 'Your business name' },
                children: [
                  {
                    component: 'Input',
                    props: { name: 'business', defaultValue: 'Juno Mobile Hair' },
                  },
                ],
              },
              {
                component: 'FormField',
                props: { label: 'Who is it for?' },
                children: [
                  {
                    component: 'Input',
                    props: { name: 'customer', placeholder: 'A customer or a company' },
                  },
                ],
              },
              {
                component: 'FormField',
                props: { label: 'Amount' },
                children: [
                  {
                    component: 'NumberInput',
                    props: { name: 'amount', min: 0, prefix: '£', defaultValue: 120 },
                  },
                ],
              },
              {
                component: 'FormField',
                props: {
                  label: 'Do you charge VAT?',
                  description: 'Most people who work alone do not. You can change this later.',
                },
                children: [
                  {
                    component: 'RadioGroup',
                    props: {
                      name: 'chargesVat',
                      orientation: 'horizontal',
                      defaultValue: 'no',
                      options: [
                        { $object: { value: 'no', label: 'No' } },
                        { $object: { value: 'yes', label: 'Yes' } },
                      ],
                    },
                  },
                ],
              },
              {
                component: 'Button',
                props: { label: 'Preview and send', icon: 'send', onClick: { $: 'onSend' } },
              },
            ],
          },
        ],
      },
    },
  },
  send: {
    to: 'product-leads@brassline.example',
    subject: 'Onboarding drop-off: what we found',
    body: 'One in five sign-ups sends an invoice. The bank step loses the most people and is asked for before the product has done anything. The tax question stalls people who are not registered. Plan: invoice first, bank later, a yes or no tax question.',
  },
}

export const PLAYBOOKS: Playbook[] = [NIGHT_BUSES, COLD_CHAIN, ONBOARDING]

export const playbookOf = (projectId: string): Playbook | undefined =>
  PLAYBOOKS.find((playbook) => playbook.projectId === projectId)
