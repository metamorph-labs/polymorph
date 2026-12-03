// Writes the seeded library's pictures: one SVG per row of PICTURES into `src/art/`, and
// `src/art/index.json`, which says what each shows. Run it with `node scripts/art.mjs` from the
// app's folder. Every picture is drawn from a seeded generator, so a run writes the same files.

import { Buffer } from 'node:buffer'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'art')

// Five colours from light to dark, then an accent.
const MOODS = {
  dawn: ['#FBE3C8', '#F6B89A', '#D97B7B', '#7A5C8E', '#2F3559', '#FFD27A'],
  noon: ['#DDF1FA', '#9CD3EA', '#4FA3C7', '#2C6E8F', '#17405A', '#FFF4C2'],
  dusk: ['#FAD4A6', '#F08A6B', '#B5506B', '#5C3A6E', '#231F3F', '#FFE9B0'],
  night: ['#3A4C82', '#27356A', '#1A2548', '#101830', '#080C18', '#F4EBC9'],
  fog: ['#EEF0EE', '#CFD8D6', '#A3B4B2', '#6F8584', '#3E5152', '#F7F3E8'],
  autumn: ['#F8E7C9', '#EDB96A', '#D2792F', '#8E4A26', '#3F2A1E', '#FFF1D0'],
  moss: ['#E9F0D8', '#B9CF98', '#7FA468', '#48704B', '#223D2E', '#F6F1C8'],
  desert: ['#FCE9D2', '#F2C38F', '#DD9457', '#A65E3A', '#4E2F2A', '#FFF6DA'],
  ocean: ['#D8F0EE', '#8ED1CF', '#3FA3A8', '#1F6F7D', '#103F52', '#FDF6E3'],
  candy: ['#FFE3EC', '#FFB3C7', '#F2779B', '#8E5BD0', '#3A2A6B', '#FFF2B8'],
  slate: ['#E6E8EC', '#B9C0CB', '#7E8898', '#4A5263', '#232836', '#F2B84B'],
  clay: ['#F4E4D7', '#E2B79A', '#C47E5E', '#7E4B3A', '#33221D', '#9EC3B0'],
}

const RATIOS = {
  '3:2': [1500, 1000],
  '2:3': [1000, 1500],
  '1:1': [1200, 1200],
  '4:3': [1600, 1200],
  '16:9': [1600, 900],
  '4:5': [1200, 1500],
}

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const hash = (text) => [...text].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) >>> 0, 7)
const n = (value) => Math.round(value * 10) / 10
const between = (r, low, high) => low + r() * (high - low)
const pick = (r, list) => list[Math.floor(r() * list.length)]

const rect = (x, y, w, h, fill, extra = '') =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${fill}"${extra}/>`
const circle = (cx, cy, radius, fill, extra = '') =>
  `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(radius)}" fill="${fill}"${extra}/>`
const ellipse = (cx, cy, rx, ry, fill, extra = '') =>
  `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${extra}/>`
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}"${extra}/>`
const line = (d, stroke, width, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${n(width)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`

/** A vertical gradient over the whole picture, and the paint that names it. */
function sky(id, top, bottom, stop = 1) {
  return {
    def: `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="${stop}" stop-color="${bottom}"/></linearGradient>`,
    fill: `url(#${id})`,
  }
}

/** A filled ridge line from edge to edge, down to the bottom of the picture. */
function ridge(r, w, h, base, amp, rough = 0) {
  const phases = [r() * 6.3, r() * 6.3, r() * 6.3]
  const rates = [between(r, 1.2, 2.2), between(r, 3, 5), between(r, 7, 11)]
  const points = []
  for (let step = 0; step <= 60; step += 1) {
    const x = (w * step) / 60
    const t = (step / 60) * 6.3
    const y =
      base -
      amp *
        (0.55 * Math.sin(t * rates[0] + phases[0]) +
          0.3 * Math.sin(t * rates[1] + phases[1]) +
          0.15 * Math.sin(t * rates[2] + phases[2])) -
      rough * amp * (r() - 0.5)
    points.push(`${n(x)},${n(y)}`)
  }
  return `M0,${h} L${points.join(' L')} L${w},${h} Z`
}

const sun = (r, w, h, color, low = 0.18, high = 0.45) =>
  circle(
    between(r, w * 0.2, w * 0.8),
    between(r, h * low, h * high),
    Math.min(w, h) * between(r, 0.05, 0.09),
    color,
  )

function clouds(r, w, h, color, count = 4) {
  let out = ''
  for (let i = 0; i < count; i += 1) {
    const cx = between(r, 0, w)
    const cy = between(r, h * 0.08, h * 0.34)
    const size = between(r, w * 0.05, w * 0.1)
    out += `<g fill="${color}" opacity="0.7">${ellipse(cx, cy, size * 1.6, size * 0.42, color)}${ellipse(cx - size * 0.6, cy - size * 0.22, size * 0.7, size * 0.4, color)}${ellipse(cx + size * 0.5, cy - size * 0.3, size * 0.8, size * 0.5, color)}</g>`
  }
  return out
}

const SCENES = {
  mountains(r, w, h, p, id, opts = {}) {
    const g = sky(`${id}-s`, p[0], p[1])
    let body = rect(0, 0, w, h, g.fill) + sun(r, w, h, p[5])
    const tones = [p[1], p[2], p[3], p[4]]
    tones.forEach((tone, i) => {
      body += path(
        ridge(r, w, h, h * (0.48 + i * 0.13), h * (0.16 - i * 0.025), 0.5),
        tone,
        i === 0 ? ' opacity="0.8"' : '',
      )
    })
    if (opts.lake) {
      const lake = sky(`${id}-l`, p[1], p[3])
      body += rect(0, h * 0.78, w, h * 0.22, lake.fill)
      for (let i = 0; i < 16; i += 1) {
        const y = between(r, h * 0.8, h * 0.98)
        const x = between(r, 0, w * 0.85)
        body += line(
          `M${n(x)},${n(y)} h${n(between(r, w * 0.04, w * 0.16))}`,
          p[5],
          h * 0.004,
          ' opacity="0.45"',
        )
      }
      return { defs: g.def + lake.def, body }
    }
    return { defs: g.def, body }
  },
  lakeNight(r, w, h, p, id) {
    const g = sky(`${id}-s`, p[2], p[0])
    let body = rect(0, 0, w, h, g.fill)
    for (let i = 0; i < 90; i += 1) {
      body += circle(
        between(r, 0, w),
        between(r, 0, h * 0.55),
        between(r, 0.8, 2.6),
        p[5],
        ` opacity="${n(between(r, 0.4, 1))}"`,
      )
    }
    const mx = between(r, w * 0.25, w * 0.75)
    body += circle(mx, h * 0.2, Math.min(w, h) * 0.06, p[5])
    body += circle(
      mx + Math.min(w, h) * 0.025,
      h * 0.19,
      Math.min(w, h) * 0.05,
      p[1],
      ' opacity="0.55"',
    )
    body += path(ridge(r, w, h, h * 0.58, h * 0.12, 0.5), p[2])
    body += path(ridge(r, w, h, h * 0.66, h * 0.08, 0.4), p[3])
    body += rect(0, h * 0.7, w, h * 0.3, p[4])
    for (let i = 0; i < 22; i += 1) {
      const y = between(r, h * 0.72, h * 0.97)
      const span = between(r, w * 0.02, w * 0.1) * (1 - (y / h - 0.7))
      body += line(
        `M${n(mx - span + between(r, -20, 20))},${n(y)} h${n(span * 2)}`,
        p[5],
        h * 0.004,
        ' opacity="0.5"',
      )
    }
    return { defs: g.def, body }
  },
  dunes(r, w, h, p, id) {
    const g = sky(`${id}-s`, p[0], p[1])
    let body = rect(0, 0, w, h, g.fill) + sun(r, w, h, p[5], 0.14, 0.34)
    ;[p[1], p[2], p[3], p[4]].forEach((tone, i) => {
      const base = h * (0.52 + i * 0.13)
      body += path(ridge(r, w, h, base, h * 0.1), tone)
      body += path(
        ridge(r, w, h, base + h * 0.07, h * 0.07),
        p[Math.min(4, i + 2)],
        ' opacity="0.25"',
      )
    })
    return { defs: g.def, body }
  },
  coast(r, w, h, p, id, opts = {}) {
    const g = sky(`${id}-s`, p[0], p[1])
    const sea = sky(`${id}-w`, p[2], p[3])
    const horizon = h * 0.52
    let body = rect(0, 0, w, h, g.fill) + sun(r, w, h, p[5], 0.14, 0.4) + clouds(r, w, h, p[5], 3)
    body += rect(0, horizon, w, h - horizon, sea.fill)
    for (let i = 0; i < 46; i += 1) {
      const y = between(r, horizon + 6, h * 0.92)
      const depth = (y - horizon) / (h - horizon)
      body += line(
        `M${n(between(r, 0, w))},${n(y)} q${n(w * 0.012 * (1 + depth * 2))},${n(-4 - depth * 6)} ${n(w * 0.03 * (1 + depth * 2))},0`,
        p[5],
        2 + depth * 3,
        ' opacity="0.55"',
      )
    }
    const left = r() > 0.5
    const edge = left ? 0 : w
    const reach = (left ? 1 : -1) * w * between(r, 0.3, 0.46)
    const top = horizon - h * between(r, 0.1, 0.2)
    body += path(
      `M${edge},${n(top)} C${n(edge + reach * 0.4)},${n(top - h * 0.03)} ${n(edge + reach * 0.7)},${n(top + h * 0.04)} ${n(edge + reach)},${n(horizon + h * 0.03)} L${n(edge + reach * 1.15)},${n(horizon + h * 0.09)} L${edge},${n(horizon + h * 0.2)} Z`,
      p[4],
    )
    body += path(
      `M${edge},${n(top + h * 0.02)} C${n(edge + reach * 0.35)},${n(top)} ${n(edge + reach * 0.6)},${n(top + h * 0.05)} ${n(edge + reach * 0.8)},${n(horizon)} L${edge},${n(horizon + h * 0.04)} Z`,
      p[3],
      ' opacity="0.7"',
    )
    if (opts.lighthouse) {
      const lx = edge + reach * 0.55
      const ly = top + h * 0.035
      const size = h * 0.2
      body += path(
        `M${n(lx - size * 0.11)},${n(ly)} L${n(lx - size * 0.07)},${n(ly - size)} L${n(lx + size * 0.07)},${n(ly - size)} L${n(lx + size * 0.11)},${n(ly)} Z`,
        p[5],
      )
      body += rect(lx - size * 0.093, ly - size * 0.6, size * 0.186, size * 0.16, p[2])
      body += rect(lx - size * 0.1, ly - size * 1.14, size * 0.2, size * 0.14, p[4])
      body += path(
        `M${n(lx - size * 0.12)},${n(ly - size * 1.14)} L${n(lx)},${n(ly - size * 1.3)} L${n(lx + size * 0.12)},${n(ly - size * 1.14)} Z`,
        p[2],
      )
      body += path(
        `M${n(lx)},${n(ly - size * 1.07)} L${n(lx - (left ? -1 : 1) * w * 0.5)},${n(ly - size * 1.5)} L${n(lx - (left ? -1 : 1) * w * 0.5)},${n(ly - size * 0.8)} Z`,
        p[5],
        ' opacity="0.28"',
      )
    }
    body += path(
      `M0,${h} L0,${n(h * 0.9)} C${n(w * 0.3)},${n(h * 0.84)} ${n(w * 0.6)},${n(h * 0.97)} ${w},${n(h * 0.88)} L${w},${h} Z`,
      p[0],
    )
    body += line(
      `M0,${n(h * 0.9)} C${n(w * 0.3)},${n(h * 0.84)} ${n(w * 0.6)},${n(h * 0.97)} ${w},${n(h * 0.88)}`,
      p[5],
      h * 0.012,
      ' opacity="0.9"',
    )
    return { defs: g.def + sea.def, body }
  },
  marsh(r, w, h, p, id) {
    const g = sky(`${id}-s`, p[0], p[1])
    let body = rect(0, 0, w, h, g.fill) + sun(r, w, h, p[5], 0.2, 0.4)
    body += path(ridge(r, w, h, h * 0.5, h * 0.03), p[2], ' opacity="0.7"')
    const water = sky(`${id}-w`, p[1], p[2])
    body += rect(0, h * 0.54, w, h * 0.46, water.fill)
    for (let band = 0; band < 5; band += 1) {
      const y = h * (0.6 + band * 0.08)
      body += path(
        `M${n(between(r, -w * 0.2, w * 0.3))},${n(y)} q${n(w * 0.2)},${n(-h * 0.03)} ${n(w * 0.45)},0 t${n(w * 0.5)},0 v${n(h * 0.035)} q${n(-w * 0.3)},${n(h * 0.02)} ${n(-w * 0.95)},0 Z`,
        band % 2 === 0 ? p[3] : p[4],
        ' opacity="0.85"',
      )
    }
    for (let i = 0; i < 70; i += 1) {
      const x = between(r, 0, w)
      const y = between(r, h * 0.66, h)
      const tall = between(r, h * 0.08, h * 0.22)
      const lean = between(r, -18, 18)
      body += line(
        `M${n(x)},${n(y)} q${n(lean * 0.3)},${n(-tall * 0.6)} ${n(lean)},${n(-tall)}`,
        p[4],
        3,
      )
      if (r() > 0.55)
        body += ellipse(
          x + lean,
          y - tall,
          5,
          16,
          p[3],
          ` transform="rotate(${n(lean)} ${n(x + lean)} ${n(y - tall)})"`,
        )
    }
    for (let i = 0; i < 5; i += 1) {
      const x = between(r, w * 0.1, w * 0.9)
      const y = between(r, h * 0.12, h * 0.36)
      const span = between(r, 10, 22)
      body += line(
        `M${n(x - span)},${n(y)} q${n(span / 2)},${n(-span / 2)} ${n(span)},0 q${n(span / 2)},${n(-span / 2)} ${n(span)},0`,
        p[4],
        3,
      )
    }
    return { defs: g.def + water.def, body }
  },
  forest(r, w, h, p, id) {
    const g = sky(`${id}-s`, p[0], p[1])
    let body = rect(0, 0, w, h, g.fill)
    ;[p[1], p[2], p[3], p[4]].forEach((tone, row) => {
      const base = h * (0.56 + row * 0.15)
      const size = h * (0.16 + row * 0.07)
      const count = Math.round(w / (size * 0.42))
      for (let i = 0; i <= count; i += 1) {
        const x = (w * i) / count + between(r, -size * 0.2, size * 0.2)
        const tall = size * between(r, 0.8, 1.35)
        const wide = tall * 0.34
        const y = base + between(r, -h * 0.02, h * 0.02)
        body += path(
          `M${n(x)},${n(y - tall)} L${n(x + wide * 0.6)},${n(y - tall * 0.55)} L${n(x + wide * 0.35)},${n(y - tall * 0.55)} L${n(x + wide * 0.85)},${n(y - tall * 0.2)} L${n(x + wide * 0.4)},${n(y - tall * 0.2)} L${n(x + wide)},${n(y + h * 0.3)} L${n(x - wide)},${n(y + h * 0.3)} L${n(x - wide * 0.4)},${n(y - tall * 0.2)} L${n(x - wide * 0.85)},${n(y - tall * 0.2)} L${n(x - wide * 0.35)},${n(y - tall * 0.55)} L${n(x - wide * 0.6)},${n(y - tall * 0.55)} Z`,
          tone,
        )
      }
      if (row < 3) body += rect(0, base - h * 0.02, w, h * 0.12, p[0], ' opacity="0.28"')
    })
    return { defs: g.def, body }
  },
  city(r, w, h, p, id, opts = {}) {
    const g = sky(`${id}-s`, p[3], p[1])
    const ground = opts.water ? h * 0.72 : h
    let body = rect(0, 0, w, h, g.fill)
    body += circle(
      between(r, w * 0.15, w * 0.85),
      h * between(r, 0.14, 0.3),
      Math.min(w, h) * 0.06,
      p[5],
    )
    ;[p[2], p[3], p[4]].forEach((tone, row) => {
      let x = -between(r, 0, w * 0.05)
      while (x < w) {
        const wide = between(r, w * 0.05, w * 0.12)
        const tall = ground * between(r, 0.2, 0.5) * (1 - row * 0.18)
        const top = ground - tall
        body += rect(x, top, wide, tall + 2, tone)
        if (r() > 0.6)
          body += rect(x + wide * 0.4, top - tall * 0.12, wide * 0.08, tall * 0.12, tone)
        if (row > 0) {
          const cols = Math.max(2, Math.floor(wide / 26))
          const rows = Math.floor(tall / 34)
          for (let cy = 0; cy < rows; cy += 1) {
            for (let cx = 0; cx < cols; cx += 1) {
              if (r() > (row === 2 ? 0.55 : 0.8)) {
                body += rect(
                  x + 9 + (cx * (wide - 18)) / cols,
                  top + 12 + cy * 34,
                  Math.max(6, (wide - 18) / cols - 8),
                  16,
                  p[5],
                  ` opacity="${row === 2 ? 0.9 : 0.5}"`,
                )
              }
            }
          }
        }
        x += wide + between(r, -4, 10)
      }
    })
    if (opts.water) {
      body += rect(0, ground, w, h - ground, p[4])
      for (let i = 0; i < 60; i += 1) {
        const y = between(r, ground + 6, h - 6)
        body += line(
          `M${n(between(r, 0, w))},${n(y)} h${n(between(r, 14, 70))}`,
          r() > 0.6 ? p[5] : p[2],
          3,
          ' opacity="0.5"',
        )
      }
    }
    return { defs: g.def, body }
  },
  fields(r, w, h, p, id, opts = {}) {
    const g = sky(`${id}-s`, p[1], p[0])
    let body = rect(0, 0, w, h, g.fill) + clouds(r, w, h, p[5], 5)
    body += path(ridge(r, w, h, h * 0.55, h * 0.05), p[2], ' opacity="0.8"')
    body += path(ridge(r, w, h, h * 0.66, h * 0.04), p[3])
    body += path(
      `M0,${h} L0,${n(h * 0.78)} Q${n(w * 0.5)},${n(h * 0.68)} ${w},${n(h * 0.8)} L${w},${h} Z`,
      p[opts.gold ? 5 : 2],
    )
    for (let i = -8; i <= 24; i += 1) {
      const x = (w * i) / 16
      body += line(
        `M${n(w * 0.5 + (x - w * 0.5) * 0.25)},${n(h * 0.73)} L${n(x)},${h}`,
        p[3],
        4,
        ' opacity="0.45"',
      )
    }
    const tx = between(r, w * 0.2, w * 0.8)
    const ty = h * 0.66
    const size = h * between(r, 0.12, 0.17)
    body += rect(tx - size * 0.06, ty - size * 0.7, size * 0.12, size * 0.8, p[4])
    body += circle(tx, ty - size, size * 0.55, p[4])
    body += circle(tx - size * 0.4, ty - size * 0.75, size * 0.36, p[4])
    body += circle(tx + size * 0.42, ty - size * 0.8, size * 0.4, p[4])
    body += circle(tx + size * 0.12, ty - size * 1.1, size * 0.3, p[3], ' opacity="0.6"')
    return { defs: g.def, body }
  },
  portrait(r, w, h, p, id, opts = {}) {
    const skin = pick(r, ['#F2CDB0', '#E3B08C', '#C98D66', '#A66A45', '#7C4A2E', '#5A3421'])
    const shade = '#000000'
    const hair = pick(r, [
      '#1F1A1A',
      '#3B2A20',
      '#6B4226',
      '#A8672E',
      '#D9B26A',
      '#8B8E96',
      '#B7412E',
    ])
    const style = opts.hair ?? pick(r, ['short', 'long', 'bun', 'curly', 'cap', 'bob'])
    const cx = w / 2
    const hr = Math.min(w, h) * 0.17
    const cy = h * 0.4
    const rx = hr * 0.84
    let body = rect(0, 0, w, h, p[0])
    body += circle(cx + between(r, -w * 0.08, w * 0.08), h * 0.46, Math.min(w, h) * 0.4, p[1])
    body += circle(
      w * between(r, 0.1, 0.9),
      h * between(r, 0.08, 0.2),
      Math.min(w, h) * 0.07,
      p[5],
      ' opacity="0.9"',
    )
    if (style === 'long')
      body += rect(
        cx - hr * 1.12,
        cy - hr * 1.05,
        hr * 2.24,
        hr * 2.9,
        hair,
        ` rx="${n(hr * 1.05)}"`,
      )
    if (style === 'bob')
      body += rect(
        cx - hr * 1.08,
        cy - hr * 1.05,
        hr * 2.16,
        hr * 2.0,
        hair,
        ` rx="${n(hr * 0.9)}"`,
      )
    if (style === 'bun') body += circle(cx, cy - hr * 1.3, hr * 0.46, hair)
    if (style === 'curly') {
      for (let i = 0; i < 13; i += 1) {
        const angle = Math.PI * (1 + i / 12)
        body += circle(
          cx + Math.cos(angle) * hr * 0.95,
          cy - hr * 0.1 + Math.sin(angle) * hr * 1.02,
          hr * 0.36,
          hair,
        )
      }
    }
    // Shoulders, then the neck over them.
    body += path(
      `M${n(cx - hr * 2.5)},${h} C${n(cx - hr * 2.4)},${n(cy + hr * 1.75)} ${n(cx - hr * 1.2)},${n(cy + hr * 1.6)} ${n(cx)},${n(cy + hr * 1.6)} C${n(cx + hr * 1.2)},${n(cy + hr * 1.6)} ${n(cx + hr * 2.4)},${n(cy + hr * 1.75)} ${n(cx + hr * 2.5)},${h} Z`,
      p[3],
    )
    body += rect(cx - hr * 0.36, cy + hr * 0.55, hr * 0.72, hr * 1.2, skin, ` rx="${n(hr * 0.3)}"`)
    body += path(
      `M${n(cx - hr * 0.36)},${n(cy + hr * 0.95)} Q${n(cx)},${n(cy + hr * 1.3)} ${n(cx + hr * 0.36)},${n(cy + hr * 0.95)} L${n(cx + hr * 0.36)},${n(cy + hr * 0.75)} L${n(cx - hr * 0.36)},${n(cy + hr * 0.75)} Z`,
      shade,
      ' opacity="0.14"',
    )
    body += path(
      `M${n(cx - hr * 0.62)},${n(cy + hr * 1.62)} L${n(cx)},${n(cy + hr * 2.2)} L${n(cx + hr * 0.62)},${n(cy + hr * 1.62)} Q${n(cx)},${n(cy + hr * 1.95)} ${n(cx - hr * 0.62)},${n(cy + hr * 1.62)} Z`,
      p[4],
      ' opacity="0.55"',
    )
    body += ellipse(cx, cy, rx, hr, skin)
    body += ellipse(cx - rx, cy + hr * 0.08, hr * 0.12, hr * 0.2, skin)
    body += ellipse(cx + rx, cy + hr * 0.08, hr * 0.12, hr * 0.2, skin)
    // The fringe: the top of the head, swept to one side.
    const sweep = r() > 0.5 ? 1 : -1
    if (style === 'cap') {
      body += path(
        `M${n(cx - rx * 1.06)},${n(cy - hr * 0.2)} A${n(rx * 1.06)},${n(hr * 1.02)} 0 0 1 ${n(cx + rx * 1.06)},${n(cy - hr * 0.2)} Z`,
        p[2],
      )
      body += rect(
        cx - rx * 1.12,
        cy - hr * 0.36,
        rx * 2.24,
        hr * 0.26,
        p[4],
        ` rx="${n(hr * 0.1)}"`,
      )
      body += circle(cx, cy - hr * 1.2, hr * 0.14, p[4])
    } else {
      body += path(
        `M${n(cx - rx * 1.03)},${n(cy - hr * 0.05)} A${n(rx * 1.03)},${n(hr * 1.04)} 0 0 1 ${n(cx + rx * 1.03)},${n(cy - hr * 0.05)} Q${n(cx + sweep * rx * 0.5)},${n(cy - hr * 0.72)} ${n(cx - sweep * rx * 1.03)},${n(cy - hr * 0.05)} Z`,
        hair,
      )
    }
    body += circle(cx - rx * 0.4, cy + hr * 0.1, hr * 0.055, '#2A1F1F')
    body += circle(cx + rx * 0.4, cy + hr * 0.1, hr * 0.055, '#2A1F1F')
    body += line(
      `M${n(cx - rx * 0.26)},${n(cy + hr * 0.5)} Q${n(cx)},${n(cy + hr * 0.66)} ${n(cx + rx * 0.26)},${n(cy + hr * 0.5)}`,
      '#2A1F1F',
      hr * 0.045,
      ' opacity="0.75"',
    )
    if (opts.glasses) {
      body += `<g fill="none" stroke="${p[4]}" stroke-width="${n(hr * 0.045)}">${circle(cx - rx * 0.4, cy + hr * 0.1, hr * 0.2, 'none')}${circle(cx + rx * 0.4, cy + hr * 0.1, hr * 0.2, 'none')}<path d="M${n(cx - rx * 0.17)},${n(cy + hr * 0.08)} h${n(rx * 0.34)}"/></g>`
    }
    if (opts.earring) body += circle(cx + rx * 1.02, cy + hr * 0.34, hr * 0.07, p[5])
    return { defs: '', body }
  },
  product(r, w, h, p, id, opts = {}) {
    const floor = h * 0.66
    const s = Math.min(w, h) / 1000
    let body = rect(0, 0, w, floor, p[0]) + rect(0, floor, w, h - floor, p[1])
    body += circle(
      w * between(r, 0.12, 0.3),
      h * between(r, 0.14, 0.26),
      Math.min(w, h) * 0.11,
      p[5],
      ' opacity="0.7"',
    )
    body += ellipse(w / 2, floor + 110 * s, 300 * s, 34 * s, p[4], ' opacity="0.22"')
    const items = {
      mug: () =>
        `<circle cx="170" cy="0" r="82" fill="none" stroke="${p[3]}" stroke-width="42"/>` +
        rect(-160, -150, 320, 300, p[3], ' rx="36"') +
        rect(-160, -150, 320, 46, p[4], ' rx="23"') +
        rect(-160, 60, 320, 36, p[5], ' opacity="0.85"') +
        line('M-60,-190 q-30,-40 0,-80 t0,-80', p[5], 14, ' opacity="0.8"') +
        line('M30,-190 q-30,-40 0,-80 t0,-80', p[5], 14, ' opacity="0.8"'),
      bottle: () =>
        rect(-44, -330, 88, 130, p[3]) +
        rect(-56, -372, 112, 56, p[2], ' rx="12"') +
        rect(-110, -220, 220, 370, p[3], ' rx="56"') +
        rect(-110, -90, 220, 130, p[5]) +
        rect(-70, -62, 140, 18, p[4], ' rx="9"') +
        rect(-70, -26, 90, 18, p[2], ' rx="9"') +
        rect(-84, -190, 26, 290, p[5], ' rx="13" opacity="0.25"'),
      camera: () =>
        rect(-130, -230, 210, 90, p[3], ' rx="20"') +
        rect(-290, -170, 580, 320, p[4], ' rx="44"') +
        rect(-290, -80, 580, 150, p[3]) +
        circle(30, -10, 132, p[4]) +
        circle(30, -10, 104, p[2]) +
        circle(30, -10, 66, p[4]) +
        circle(8, -34, 20, p[5], ' opacity="0.8"') +
        rect(-250, -140, 86, 44, p[5], ' rx="10"') +
        circle(214, -200, 26, p[2]),
      headphones: () =>
        line('M-210,60 A210,240 0 0 1 210,60', p[4], 46) +
        rect(-272, 10, 112, 250, p[3], ' rx="50"') +
        rect(160, 10, 112, 250, p[3], ' rx="50"') +
        rect(-226, 46, 46, 178, p[2], ' rx="22"') +
        rect(180, 46, 46, 178, p[2], ' rx="22"'),
      lamp: () =>
        path('M-150,-60 L-80,-280 L80,-280 L150,-60 Z', p[3]) +
        path('M-150,-60 L150,-60 L330,150 L-330,150 Z', p[5], ' opacity="0.35"') +
        rect(-14, -60, 28, 190, p[4]) +
        ellipse(0, 140, 130, 26, p[4]) +
        circle(0, -40, 26, p[5]),
      microphone: () =>
        rect(-86, -330, 172, 300, p[3], ' rx="86"') +
        line(
          'M-70,-250 h140 M-80,-200 h160 M-80,-150 h160 M-70,-100 h140',
          p[4],
          12,
          ' opacity="0.6"',
        ) +
        line('M-140,-140 A140,150 0 0 0 140,-140', p[4], 26) +
        rect(-14, 10, 28, 130, p[4]) +
        ellipse(0, 144, 150, 26, p[4]) +
        circle(0, -10, 16, p[5]),
      plant: () =>
        ellipse(-70, -150, 60, 150, p[3], ' transform="rotate(-24 -70 -150)"') +
        ellipse(70, -170, 60, 160, p[2], ' transform="rotate(22 70 -170)"') +
        ellipse(0, -220, 54, 170, p[3]) +
        ellipse(-150, -60, 46, 120, p[2], ' transform="rotate(-52 -150 -60)"') +
        ellipse(150, -70, 46, 120, p[3], ' transform="rotate(54 150 -70)"') +
        path('M-130,-20 L130,-20 L100,150 L-100,150 Z', p[4]) +
        rect(-146, -50, 292, 50, p[4], ' rx="12"') +
        rect(-146, -50, 292, 16, p[5], ' opacity="0.25"'),
      cassette: () =>
        rect(-300, -190, 600, 380, p[4], ' rx="30"') +
        rect(-250, -150, 500, 210, p[5], ' rx="16"') +
        rect(-250, -150, 500, 54, p[2]) +
        rect(-170, -60, 340, 96, p[4], ' rx="48"') +
        circle(-100, -12, 34, p[5]) +
        circle(100, -12, 34, p[5]) +
        circle(-100, -12, 12, p[4]) +
        circle(100, -12, 12, p[4]) +
        path('M-170,190 L-130,96 L130,96 L170,190 Z', p[3]) +
        circle(-90, 150, 12, p[5]) +
        circle(90, 150, 12, p[5]),
      radio: () =>
        line('M170,-170 L290,-380', p[4], 12) +
        rect(-300, -170, 600, 340, p[3], ' rx="40"') +
        rect(-260, -130, 280, 260, p[4], ' rx="24"') +
        Array.from({ length: 5 }, (_, row) =>
          Array.from({ length: 5 }, (_, col) =>
            circle(-216 + col * 48, -96 + row * 48, 12, p[2]),
          ).join(''),
        ).join('') +
        rect(60, -130, 200, 70, p[5], ' rx="12"') +
        line('M130,-130 v70', p[2], 8) +
        circle(110, 50, 54, p[4]) +
        circle(110, 50, 18, p[5]) +
        circle(220, 80, 26, p[4]),
    }
    body += `<g transform="translate(${n(w / 2)} ${n(floor - 60 * s)}) scale(${n(s * 1.05)})">${items[opts.item]()}</g>`
    return { defs: '', body }
  },
  texture(r, w, h, p, id, opts = {}) {
    let body = rect(0, 0, w, h, p[0])
    const tones = [p[1], p[2], p[3], p[4], p[5]]
    const kinds = {
      stripes: () => {
        const band = Math.min(w, h) * 0.07
        let out = `<g transform="rotate(-32 ${w / 2} ${h / 2})">`
        for (let i = -20, k = 0; i < 40; i += 1, k += 1) {
          const wide = band * pick(r, [0.5, 1, 1, 1.6])
          out += rect(-w, i * band, w * 3, wide * 0.72, tones[k % 4])
        }
        return `${out}</g>`
      },
      terrazzo: () => {
        let out = ''
        for (let i = 0; i < 170; i += 1) {
          const cx = between(r, 0, w)
          const cy = between(r, 0, h)
          const size = between(r, 12, 54)
          const corners = 3 + Math.floor(r() * 3)
          const start = r() * 6.3
          const points = Array.from({ length: corners }, (_, k) => {
            const angle = start + (k / corners) * 6.3
            const reach = size * between(r, 0.6, 1)
            return `${n(cx + Math.cos(angle) * reach)},${n(cy + Math.sin(angle) * reach)}`
          })
          out += `<polygon points="${points.join(' ')}" fill="${pick(r, tones)}"/>`
        }
        return out
      },
      shingle: () => {
        let out = rect(0, 0, w, h, p[3])
        for (let i = 0; i < 260; i += 1) {
          const cx = between(r, 0, w)
          const cy = between(r, 0, h)
          const size = between(r, 18, 62)
          out += ellipse(
            cx,
            cy,
            size,
            size * between(r, 0.55, 0.85),
            pick(r, [p[0], p[1], p[1], p[2], p[5]]),
            ` transform="rotate(${n(between(r, 0, 180))} ${n(cx)} ${n(cy)})"`,
          )
        }
        return out
      },
      waves: () => {
        let out = ''
        const bands = 9
        for (let i = 0; i < bands; i += 1) {
          const y = (h * i) / bands
          const amp = h * 0.035
          const span = w / 6
          let d = `M0,${n(y)}`
          for (let k = 0; k < 6; k += 1)
            d += ` q${n(span / 2)},${n(k % 2 === 0 ? -amp : amp)} ${n(span)},0`
          out += path(`${d} V${h} H0 Z`, tones[i % 4])
        }
        return out
      },
      tiles: () => {
        let out = ''
        const cols = Math.round(w / (Math.min(w, h) / 6))
        const size = w / cols
        for (let y = 0; y * size < h; y += 1) {
          for (let x = 0; x < cols; x += 1) {
            const corner = Math.floor(r() * 4)
            const ox = x * size + (corner % 2) * size
            const oy = y * size + (corner > 1 ? size : 0)
            out += rect(x * size, y * size, size, size, tones[(x + y) % 2])
            out += `<clipPath id="${id}-c${x}-${y}"><rect x="${n(x * size)}" y="${n(y * size)}" width="${n(size)}" height="${n(size)}"/></clipPath>`
            out += circle(
              ox,
              oy,
              size * 0.92,
              tones[2 + ((x + y * 3) % 3)],
              ` clip-path="url(#${id}-c${x}-${y})"`,
            )
            out += circle(ox, oy, size * 0.5, p[0], ` clip-path="url(#${id}-c${x}-${y})"`)
          }
        }
        return out
      },
      dots: () => {
        let out = rect(0, 0, w, h, p[4])
        const gap = Math.min(w, h) / 26
        for (let y = 0; y * gap < h + gap; y += 1) {
          for (let x = 0; x * gap < w + gap; x += 1) {
            const swell = 0.5 + 0.5 * Math.sin(x * 0.32 + Math.sin(y * 0.25) * 2.4)
            out += circle(
              x * gap + (y % 2) * gap * 0.5,
              y * gap,
              gap * (0.1 + swell * 0.38),
              swell > 0.72 ? p[5] : p[1],
            )
          }
        }
        return out
      },
      contours: () => {
        let out = ''
        const centres = [
          [w * 0.3, h * 0.4],
          [w * 0.74, h * 0.66],
        ]
        centres.forEach(([cx, cy], which) => {
          const wobble = [r() * 6.3, r() * 6.3]
          for (let ring = 1; ring <= 11; ring += 1) {
            const reach = ring * Math.min(w, h) * 0.045
            const points = Array.from({ length: 48 }, (_, k) => {
              const angle = (k / 48) * 6.283
              const push =
                1 +
                0.16 * Math.sin(angle * 3 + wobble[0]) +
                0.08 * Math.sin(angle * 5 + wobble[1] + ring * 0.2)
              return `${n(cx + Math.cos(angle) * reach * push)},${n(cy + Math.sin(angle) * reach * push * 0.8)}`
            })
            out += `<polygon points="${points.join(' ')}" fill="none" stroke="${ring % 4 === 0 ? p[4] : p[which + 2]}" stroke-width="${ring % 4 === 0 ? 5 : 2.5}"/>`
          }
        })
        return out
      },
      weave: () => {
        let out = rect(0, 0, w, h, p[4])
        const cell = Math.min(w, h) / 10
        for (let y = 0; y * cell < h; y += 1) {
          for (let x = 0; x * cell < w; x += 1) {
            const flat = (x + y) % 2 === 0
            out += flat
              ? rect(
                  x * cell - cell * 0.1,
                  y * cell + cell * 0.2,
                  cell * 1.2,
                  cell * 0.6,
                  tones[(x * 2 + y) % 3],
                  ` rx="${n(cell * 0.12)}"`,
                )
              : rect(
                  x * cell + cell * 0.2,
                  y * cell - cell * 0.1,
                  cell * 0.6,
                  cell * 1.2,
                  tones[(x + y * 2) % 3],
                  ` rx="${n(cell * 0.12)}"`,
                )
          }
        }
        return out
      },
      brush: () => {
        let out = ''
        for (let i = 0; i < 16; i += 1) {
          const y = between(r, -h * 0.05, h * 1.05)
          out += line(
            `M${n(between(r, -w * 0.1, w * 0.2))},${n(y)} C${n(w * 0.3)},${n(y + between(r, -h * 0.2, h * 0.2))} ${n(w * 0.6)},${n(y + between(r, -h * 0.2, h * 0.2))} ${n(between(r, w * 0.8, w * 1.1))},${n(y + between(r, -h * 0.1, h * 0.1))}`,
            pick(r, tones),
            between(r, h * 0.03, h * 0.11),
            ` opacity="${n(between(r, 0.7, 1))}"`,
          )
        }
        return out
      },
      checks: () => {
        let out = ''
        const cell = Math.min(w, h) / 8
        for (let i = 0; i * cell < w; i += 2)
          out += rect(i * cell, 0, cell, h, p[2], ' opacity="0.55"')
        for (let i = 0; i * cell < h; i += 2)
          out += rect(0, i * cell, w, cell, p[2], ' opacity="0.55"')
        for (let i = 0; i * cell < w; i += 1)
          out += rect(i * cell + cell * 0.46, 0, cell * 0.08, h, p[5], ' opacity="0.7"')
        for (let i = 0; i * cell < h; i += 1)
          out += rect(0, i * cell + cell * 0.46, w, cell * 0.08, p[5], ' opacity="0.7"')
        return out
      },
    }
    body += kinds[opts.kind]()
    return { defs: '', body }
  },
}

// key, scene, options, mood, ratio, name, alt, album, tags, kind
const PICTURES = [
  [
    'saltmarsh-first-light',
    'marsh',
    {},
    'dawn',
    '3:2',
    'Saltmarsh at first light',
    'A pink dawn over a saltmarsh, with reeds in still water and birds overhead',
    'tideline',
    ['marsh', 'dawn', 'water'],
    'landscape',
  ],
  [
    'lighthouse-gull-point',
    'coast',
    { lighthouse: true },
    'noon',
    '3:2',
    'Lighthouse at Gull Point',
    'A white lighthouse on a dark headland above a blue sea, its beam crossing the sky',
    'tideline',
    ['lighthouse', 'sea', 'summer'],
    'landscape',
  ],
  [
    'low-tide-flats',
    'coast',
    {},
    'fog',
    '16:9',
    'Low tide, the flats',
    'A grey sea and a low headland in mist, with pale sand in front',
    'covers',
    ['tide', 'fog', 'sea'],
    'landscape',
  ],
  [
    'harbour-wall',
    'coast',
    { lighthouse: true },
    'dusk',
    '4:3',
    'Harbour wall, last ferry',
    'A harbour light on a headland at sunset over a purple sea',
    'tideline',
    ['harbour', 'dusk', 'sea'],
    'landscape',
  ],
  [
    'kelp-cove',
    'coast',
    {},
    'ocean',
    '4:5',
    'Kelp cove from the path',
    'A green sea in a cove under a headland, seen from above',
    'covers',
    ['kelp', 'sea', 'summer'],
    'landscape',
  ],
  [
    'three-ridges',
    'mountains',
    {},
    'fog',
    '3:2',
    'Three ridges in haze',
    'Grey mountain ridges fading into haze, one behind another',
    'high-ground',
    ['mountain', 'haze'],
    'landscape',
  ],
  [
    'col-at-dusk',
    'mountains',
    {},
    'dusk',
    '16:9',
    'The col at dusk',
    'Mountain ridges in orange and purple under a low sun',
    'high-ground',
    ['mountain', 'dusk'],
    'landscape',
  ],
  [
    'tarn-mirror',
    'mountains',
    { lake: true },
    'noon',
    '3:2',
    'Tarn like a mirror',
    'Blue mountains above a still lake with light on the water',
    'high-ground',
    ['lake', 'mountain', 'summer'],
    'landscape',
  ],
  [
    'night-tarn',
    'lakeNight',
    {},
    'night',
    '3:2',
    'Night over the tarn',
    'A moon and stars over dark hills and a lake that holds the moonlight',
    'covers',
    ['night', 'stars', 'lake'],
    'landscape',
  ],
  [
    'dune-sea',
    'dunes',
    {},
    'desert',
    '16:9',
    'Dune sea, late afternoon',
    'Rolling sand dunes in orange and brown under a pale sun',
    null,
    ['dunes', 'desert'],
    'landscape',
  ],
  [
    'sand-ribs',
    'dunes',
    {},
    'dawn',
    '1:1',
    'Sand ribs at dawn',
    'Soft pink and violet dunes at dawn',
    'covers',
    ['dunes', 'dawn'],
    'landscape',
  ],
  [
    'pine-rows',
    'forest',
    {},
    'moss',
    '2:3',
    'Pine rows in the rain',
    'Rows of green pines, each row darker than the one behind it',
    'canopy',
    ['forest', 'rain'],
    'landscape',
  ],
  [
    'fog-wood',
    'forest',
    {},
    'fog',
    '3:2',
    'Fog in the old wood',
    'Grey pines standing in fog',
    'canopy',
    ['forest', 'fog'],
    'landscape',
  ],
  [
    'larch-stand',
    'forest',
    {},
    'autumn',
    '4:5',
    'Larch stand in October',
    'Conifers in orange and brown autumn colour',
    'canopy',
    ['forest', 'autumn'],
    'landscape',
  ],
  [
    'rooftops-blue-hour',
    'city',
    {},
    'night',
    '3:2',
    'Rooftops, blue hour',
    'A city skyline at night with lit windows under a pale moon',
    'after-dark',
    ['city', 'night'],
    'landscape',
  ],
  [
    'quay-lights',
    'city',
    { water: true },
    'dusk',
    '16:9',
    'Quay lights',
    'Buildings along a quay at dusk, their lights broken up on the water',
    'after-dark',
    ['city', 'dusk', 'harbour'],
    'landscape',
  ],
  [
    'tower-row',
    'city',
    {},
    'candy',
    '2:3',
    'Tower row at sunset',
    'Tall buildings in pink and violet light',
    'after-dark',
    ['city', 'dusk'],
    'landscape',
  ],
  [
    'barley-field',
    'fields',
    { gold: true },
    'noon',
    '3:2',
    'Barley before the cut',
    'A pale gold field under a blue sky with one tree on the rise',
    null,
    ['field', 'summer'],
    'landscape',
  ],
  [
    'one-oak',
    'fields',
    {},
    'autumn',
    '4:3',
    'The one oak',
    'A single dark oak on an orange hillside',
    'high-ground',
    ['field', 'tree', 'autumn'],
    'landscape',
  ],
  [
    'reed-bed',
    'marsh',
    {},
    'moss',
    '4:3',
    'Reed bed, still water',
    'Green reeds standing in still water with birds above',
    'tideline',
    ['marsh', 'water', 'birds'],
    'landscape',
  ],
  [
    'portrait-mara',
    'portrait',
    { hair: 'curly', earring: true },
    'candy',
    '4:5',
    'Mara, studio portrait',
    'An illustrated portrait of a woman with curly hair on a pink ground',
    'crew',
    ['portrait', 'team'],
    'portrait',
  ],
  [
    'portrait-jun',
    'portrait',
    { hair: 'short', glasses: true },
    'ocean',
    '1:1',
    'Jun at the desk',
    'An illustrated portrait of a man with short hair and round glasses on a teal ground',
    'crew',
    ['portrait', 'team'],
    'portrait',
  ],
  [
    'portrait-tessa',
    'portrait',
    { hair: 'long' },
    'dawn',
    '4:5',
    'Tessa, between shoots',
    'An illustrated portrait of a woman with long hair on a peach ground',
    'crew',
    ['portrait', 'team'],
    'portrait',
  ],
  [
    'portrait-dev',
    'portrait',
    { hair: 'cap' },
    'slate',
    '1:1',
    'Dev in the edit hat',
    'An illustrated portrait of a man in a knitted hat on a grey ground',
    'crew',
    ['portrait', 'team'],
    'portrait',
  ],
  [
    'portrait-wren',
    'portrait',
    { hair: 'bob', glasses: true },
    'moss',
    '4:5',
    'Wren, new headshot',
    'An illustrated portrait of a person with a bob and glasses on a green ground',
    'crew',
    ['portrait', 'team'],
    'portrait',
  ],
  [
    'guest-odile',
    'portrait',
    { hair: 'bun', earring: true },
    'dusk',
    '2:3',
    'Odile Ferreira, ferry pilot',
    'An illustrated portrait of a woman with her hair in a bun on an orange ground',
    'guests',
    ['portrait', 'guest'],
    'portrait',
  ],
  [
    'guest-bram',
    'portrait',
    { hair: 'short' },
    'ocean',
    '4:5',
    'Bram Achterberg, kelp farmer',
    'An illustrated portrait of a man with short hair on a sea-green ground',
    'guests',
    ['portrait', 'guest'],
    'portrait',
  ],
  [
    'guest-sunniva',
    'portrait',
    { hair: 'long', glasses: true },
    'clay',
    '1:1',
    'Sunniva Dahl, lighthouse keeper',
    'An illustrated portrait of a woman with long hair and glasses on a clay ground',
    'guests',
    ['portrait', 'guest'],
    'portrait',
  ],
  [
    'guest-kofi',
    'portrait',
    { hair: 'cap' },
    'autumn',
    '2:3',
    'Kofi Mensah-Lund, boat builder',
    'An illustrated portrait of a man in a woollen hat on an amber ground',
    'guests',
    ['portrait', 'guest'],
    'portrait',
  ],
  [
    'enamel-mug',
    'product',
    { item: 'mug' },
    'ocean',
    '1:1',
    'Enamel mug, tide blue',
    'A teal enamel mug with steam rising from it',
    'shop',
    ['product', 'shop'],
    'product',
  ],
  [
    'field-flask',
    'product',
    { item: 'bottle' },
    'clay',
    '4:5',
    'Field flask',
    'A brown flask with a cream label',
    'shop',
    ['product', 'shop'],
    'product',
  ],
  [
    'postcards-mixtape',
    'product',
    { item: 'cassette' },
    'candy',
    '4:3',
    'Postcards mixtape',
    'A violet cassette tape with a pale label',
    'shop',
    ['product', 'shop', 'audio'],
    'product',
  ],
  [
    'studio-fern',
    'product',
    { item: 'plant' },
    'moss',
    '4:5',
    'Fern in the studio window',
    'A leafy plant in a dark green pot',
    'press',
    ['studio', 'plant'],
    'product',
  ],
  [
    'old-rangefinder',
    'product',
    { item: 'camera' },
    'slate',
    '4:3',
    'The old rangefinder',
    'A dark grey camera with a large lens, seen from the front',
    'kit',
    ['kit', 'camera'],
    'product',
  ],
  [
    'monitoring-cans',
    'product',
    { item: 'headphones' },
    'dusk',
    '1:1',
    'Monitoring cans',
    'A pair of purple over-ear headphones',
    'kit',
    ['kit', 'audio'],
    'product',
  ],
  [
    'desk-mic',
    'product',
    { item: 'microphone' },
    'night',
    '2:3',
    'Desk mic, pop shield off',
    'A studio microphone on a desk stand against deep blue',
    'kit',
    ['kit', 'audio'],
    'product',
  ],
  [
    'edit-desk-lamp',
    'product',
    { item: 'lamp' },
    'autumn',
    '4:5',
    'Edit desk lamp',
    'A brown desk lamp throwing a cone of warm light',
    'kit',
    ['kit', 'studio'],
    'product',
  ],
  [
    'forecast-radio',
    'product',
    { item: 'radio' },
    'desert',
    '4:3',
    'Shipping forecast radio',
    'A tan portable radio with a round dial and an aerial',
    'kit',
    ['kit', 'audio'],
    'product',
  ],
  [
    'deckchair-stripe',
    'texture',
    { kind: 'stripes' },
    'candy',
    '1:1',
    'Deckchair stripe',
    'Diagonal stripes in pink and violet',
    'surfaces',
    ['texture', 'stripe'],
    'texture',
  ],
  [
    'terrazzo-cafe',
    'texture',
    { kind: 'terrazzo' },
    'clay',
    '4:3',
    'Terrazzo, café floor',
    'Small angular chips in clay colours on a pale floor',
    'surfaces',
    ['texture', 'stone'],
    'texture',
  ],
  [
    'wave-bands',
    'texture',
    { kind: 'waves' },
    'ocean',
    '16:9',
    'Wave bands',
    'Wavy horizontal bands in sea greens',
    'surfaces',
    ['texture', 'sea'],
    'texture',
  ],
  [
    'quarter-tiles',
    'texture',
    { kind: 'tiles' },
    'dusk',
    '1:1',
    'Quarter-circle tiles',
    'Square tiles, each with a quarter circle in a corner, in sunset colours',
    'surfaces',
    ['texture', 'tile'],
    'texture',
  ],
  [
    'halftone-swell',
    'texture',
    { kind: 'dots' },
    'slate',
    '3:2',
    'Halftone swell',
    'Rows of dots that grow and shrink like a swell, on dark grey',
    'surfaces',
    ['texture', 'print'],
    'texture',
  ],
  [
    'chart-contours',
    'texture',
    { kind: 'contours' },
    'fog',
    '4:3',
    'Chart contours',
    'Contour lines around two hills, as on a chart',
    'surfaces',
    ['texture', 'map'],
    'texture',
  ],
  [
    'net-weave',
    'texture',
    { kind: 'weave' },
    'moss',
    '1:1',
    'Net weave',
    'A basket weave in greens',
    'surfaces',
    ['texture', 'weave'],
    'texture',
  ],
  [
    'brush-test',
    'texture',
    { kind: 'brush' },
    'autumn',
    '3:2',
    'Brush test, tar and rust',
    'Broad brush strokes in rust, amber and dark brown',
    'press',
    ['texture', 'paint'],
    'texture',
  ],
  [
    'oilcloth-check',
    'texture',
    { kind: 'checks' },
    'dawn',
    '1:1',
    'Oilcloth check',
    'A gingham check in rose with a fine yellow line',
    'surfaces',
    ['texture', 'check'],
    'texture',
  ],
  [
    'shingle-close',
    'texture',
    { kind: 'shingle' },
    'fog',
    '3:2',
    'Shingle, close',
    'Grey and white pebbles packed together',
    null,
    ['texture', 'stone', 'tide'],
    'texture',
  ],
]

// A seeded edit: the part of a picture a second version keeps. key, x, y, width, height, note.
const CROPS = [
  ['lighthouse-gull-point', 0, 0, 1000, 1000, 'Cropped to 1:1'],
  ['col-at-dusk', 200, 0, 1200, 900, 'Cropped to 4:3'],
  ['portrait-wren', 100, 150, 1000, 1000, 'Cropped to 1:1'],
  ['quay-lights', 400, 0, 1200, 900, 'Cropped to 4:3'],
]

mkdirSync(OUT, { recursive: true })

const crops = []
const index = PICTURES.map(([key, scene, options, mood, ratio, name, alt, album, tags, kind]) => {
  const [width, height] = RATIOS[ratio]
  const palette = MOODS[mood]
  const { defs, body } = SCENES[scene](rng(hash(key)), width, height, palette, key, options)
  const label = alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${label}"><defs>${defs}<clipPath id="${key}-frame"><rect width="${width}" height="${height}"/></clipPath></defs><g clip-path="url(#${key}-frame)">${body}</g></svg>\n`
  writeFileSync(join(OUT, `${key}.svg`), svg)
  for (const [of, x, y, cw, ch, note] of CROPS) {
    if (of !== key) continue
    const cropped = svg.replace(
      `width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"`,
      `width="${cw}" height="${ch}" viewBox="${x} ${y} ${cw} ${ch}"`,
    )
    writeFileSync(join(OUT, `${key}--crop.svg`), cropped)
    crops.push({
      key: `${key}--crop`,
      of: key,
      note,
      width: cw,
      height: ch,
      bytes: Buffer.byteLength(cropped),
    })
  }
  return {
    key,
    name,
    alt,
    album,
    tags,
    kind,
    width,
    height,
    bytes: Buffer.byteLength(svg),
    palette: palette.slice(0, 5),
  }
})

writeFileSync(
  join(OUT, 'index.json'),
  `${JSON.stringify({ note: 'Written by scripts/art.mjs. One entry for each SVG beside this file.', pictures: index, crops }, null, 2)}\n`,
)
process.stdout.write(
  `${index.length} pictures, ${index.reduce((sum, entry) => sum + entry.bytes, 0)} bytes` + '\n',
)
