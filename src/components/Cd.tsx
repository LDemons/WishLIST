import { memo } from 'react'
import { inkOn } from '../model'
import type { DiscPhoto } from '../types'
import { Photo } from './Photo'

const clip = (s: string) => (s.length > 24 ? `${s.slice(0, 23)}…` : s)

/** La cara impresa de un CD: borde de espejo, impresión, anillo plateado y centro transparente. */
export const Cd = memo(function Cd({ color, title, artist, photo }: { color: string; title: string; artist: string; photo?: DiscPhoto | null }) {
  return (
    <svg className="disc-art" viewBox="0 0 200 200" aria-hidden="true">
      {/* anillos con trazo grueso: el hueco del centro queda vacío de verdad */}
      <g fill="none">
        <circle cx="100" cy="100" r="22.5" stroke="#eef2f3" strokeOpacity=".5" strokeWidth="19" />
        <circle cx="100" cy="100" r="13.4" stroke="#fff" strokeOpacity=".9" strokeWidth="1" />
        <circle cx="100" cy="100" r="25" stroke="#7d868a" strokeOpacity=".7" strokeWidth=".8" />
        <circle cx="100" cy="100" r="65.5" stroke="#c3cacd" strokeWidth="67" />
        <circle cx="100" cy="100" r="67.5" stroke={color} strokeWidth="59" />
        <circle cx="100" cy="100" r="38" stroke="#000" strokeOpacity=".22" strokeWidth=".7" />
        <circle cx="100" cy="100" r="32.3" stroke="#6d767a" strokeWidth=".8" />
        <circle cx="100" cy="100" r="98.6" stroke="#000" strokeOpacity=".25" strokeWidth=".7" />
      </g>
      <g fill={inkOn(color)} textAnchor="middle" className="cd-print">
        <text x="100" y="42" fontSize="13">{clip(title)}</text>
        <text x="100" y="168" fontSize="10">{clip(artist)}</text>
      </g>
      {photo && <Photo photo={photo} r={99} hole={12.5} />}
    </svg>
  )
})
