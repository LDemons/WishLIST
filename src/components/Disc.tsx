import { memo, useId } from 'react'
import { inkOn } from '../model'
import type { DiscPhoto, DiscVariant } from '../types'
import { Photo } from './Photo'

const LABELS = ['#e8dfc6', '#d8432e', '#f0b323', '#2f7f5f', '#3a62b5']

/** Aleatorio con semilla: cada disco tiene siempre las mismas manchas. */
function random(seed: string) {
  let h = 2166136261
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    h ^= h >>> 16
    return (h >>> 0) / 4294967296
  }
}

/** El color elegido o, si no hay, uno fijo para cada disco. */
export const labelColorOf = (disc: DiscVariant, seed: string, title: string) =>
  disc.labelColor ?? LABELS[Math.floor(random(seed + title)() * LABELS.length)]

const clip = (s: string) => (s.length > 20 ? `${s.slice(0, 19)}…` : s)

/** Vetas: ruido fractal con umbral, teñido de un color. */
function Veins({ id, color, seed, cut }: { id: string; color: string; seed: number; cut: number }) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255)
  return (
    <>
      <filter id={id} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.011 0.026" numOctaves="4" seed={seed} />
        <feColorMatrix values={`0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  9 0 0 0 ${-cut}`} />
      </filter>
      <rect width="200" height="200" filter={`url(#${id})`} />
    </>
  )
}

function Pattern({ disc, seed, id }: { disc: DiscVariant; seed: string; id: string }) {
  const rnd = random(seed)
  const [base, second = base, third = second] = disc.colors
  switch (disc.pattern) {
    case 'solid':
      return null
    case 'half':
      // corte casi horizontal: fuera de la funda solo asoma el lado derecho y deben verse los dos colores
      return <path d="M100 -50C92 40 108 70 100 100S106 160 100 250H250V-50Z" fill={second} transform="rotate(72 100 100)" />
    case 'marble': {
      const n = Math.floor(rnd() * 900)
      return (
        <g transform={`rotate(${n % 180} 100 100)`}>
          <Veins id={`${id}v1`} color={second} seed={n} cut={4.1} />
          {disc.colors[2] && <Veins id={`${id}v2`} color={third} seed={n + 7} cut={4.9} />}
        </g>
      )
    }
    case 'splatter':
      return Array.from({ length: 170 }, (_, i) => {
        const d = 30 + rnd() * 70
        const w = 0.35 + rnd() ** 5 * 4 // muchas motas y pocas gotas grandes
        const tail = w * (2 + rnd() * 7) // la prensa estira la gota hacia el borde
        return <path key={i} d={`M${100 + d} ${100 - w}Q${100 + d - w * 2} 100 ${100 + d} ${100 + w}Q${100 + d + tail / 2} ${100 + w * rnd()} ${100 + d + tail} 100Q${100 + d + tail / 2} ${100 - w * rnd()} ${100 + d} ${100 - w}Z`} fill={i % 3 ? second : third} transform={`rotate(${rnd() * 360} 100 100)`} />
      })
  }
}

export const Disc = memo(function Disc({ disc, title, artist, seed, photo }: { disc: DiscVariant; title: string; artist: string; seed: string; photo?: DiscPhoto | null }) {
  const id = useId().replace(/[^\w-]/g, '')
  const rnd = random(seed + title)
  const label = labelColorOf(disc, seed, title)
  const url = (name: string) => `url(#${id}${name})`
  const scuffs = Math.round(disc.wear * 14)
  return (
    <svg className="disc-art" viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <mask id={`${id}m`}>
          <circle cx="100" cy="100" r="99" fill="#fff" />
          <circle cx="100" cy="100" r="2.6" fill="#000" />
        </mask>
        <radialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx="100" cy="100" r="2.1" spreadMethod="repeat">
          <stop offset="0" stopColor="#000" stopOpacity=".26" />
          <stop offset=".5" stopColor="#fff" stopOpacity=".13" />
          <stop offset="1" stopColor="#000" stopOpacity=".26" />
        </radialGradient>
        <radialGradient id={`${id}e`}>
          <stop offset=".9" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity=".34" />
        </radialGradient>
      </defs>
      <g mask={url('m')}>
        <g opacity={disc.translucent ? 0.74 : 1}>
          <rect width="200" height="200" fill={disc.colors[0]} />
          <Pattern disc={disc} seed={seed} id={id} />
        </g>
        <circle cx="100" cy="100" r="94" fill={url('g')} />
        {[52, 66, 79].map((r) => <circle key={r} cx="100" cy="100" r={r + rnd() * 5} fill="none" stroke="#000" strokeOpacity=".3" strokeWidth="1.1" />)}
        {Array.from({ length: scuffs }, (_, i) => (
          <path key={i} d={`M${40 + rnd() * 90} ${30 + rnd() * 120}q${rnd() * 24} ${rnd() * 14 - 7} ${14 + rnd() * 34} ${rnd() * 18}`} fill="none" stroke="#fff" strokeOpacity={0.12 + rnd() * 0.16} strokeWidth=".5" />
        ))}
        <circle cx="100" cy="100" r="99" fill={url('e')} />
        <circle cx="100" cy="100" r="33" fill={label} />
        <circle cx="100" cy="100" r="33" fill="none" stroke="#000" strokeOpacity=".28" strokeWidth=".8" />
        <circle cx="100" cy="100" r="13" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth=".6" />
        <g fill={inkOn(label)} textAnchor="middle" className="disc-label">
          <text x="100" y="82">{clip(title)}</text>
          <text x="100" y="122">{clip(artist)}</text>
        </g>
        {photo && <Photo photo={photo} r={photo.whole ? 99 : 33} hole={2.6} />}
      </g>
    </svg>
  )
})
