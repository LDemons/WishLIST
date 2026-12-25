import { motion } from 'motion/react'
import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { inkOn } from '../model'
import { FLIGHT, LID, PULL, TUCK } from '../motion'
import type { WishlistItem } from '../types'
import { Cd } from './Cd'
import { Disc } from './Disc'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * El objeto físico. Capas, de atrás hacia delante:
 * - Vinilo: disco (arte que gira + brillo fijo) → funda (portada, ringwear, reflejo).
 * - CD: bandeja → disco con su irisado → tapa con bisagra (portada, plástico, reflejo).
 * `pulled` saca el disco; sin él, asoma y reacciona al hover por CSS.
 */
export function Record({ item, pulled = false, children }: { item: WishlistItem; pulled?: boolean; children?: ReactNode }) {
  const [broken, setBroken] = useState<string | null>(null)
  const body = useRef<HTMLDivElement>(null)
  const gloss = useRef<HTMLDivElement>(null)
  const shine = useRef<HTMLDivElement>(null)

  // estilo directo sobre el nodo: a la velocidad del puntero no se vuelve a renderizar React
  const tilt = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || still()) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - box.left) / box.width - 0.5
    const y = (e.clientY - box.top) / box.height - 0.5
    body.current!.style.transform = `rotateX(${(-y * 13).toFixed(1)}deg) rotateY(${(x * 15).toFixed(1)}deg)`
    gloss.current!.style.transform = `translate(${(x * 60).toFixed(1)}%, ${(y * 60).toFixed(1)}%)`
    shine.current!.style.transform = `rotate(${(x * 50 + y * 20).toFixed(1)}deg)`
  }
  const rest = () => [body, gloss, shine].forEach((r) => r.current?.style.removeProperty('transform'))

  const cover = item.cover && item.cover !== broken ? item.cover : null
  const base = item.disc.colors[0]

  const cd = item.kind === 'cd'
  const front = cover ? (
    <img src={cover} alt="" draggable={false} decoding="async" onError={() => setBroken(cover)} />
  ) : (
    <div className="sleeve-blank">
      <strong>{item.title || 'Sin título'}</strong>
      <span>{item.artist}</span>
    </div>
  )

  return (
    <motion.div className={cd ? 'record cd' : 'record'} layoutId={`record-${item.id}`} transition={FLIGHT} onPointerMove={tilt} onPointerLeave={rest}>
      <div className="record-body" ref={body} key={item.kind}>
        {cd && <div className="tray" />}
        <motion.div
          className={pulled ? 'disc' : 'disc disc-peek'}
          initial={false}
          {...(pulled && { initial: { x: '4%', rotate: -200 }, animate: { x: cd ? '60%' : '54%', rotate: 0 }, exit: { x: '4%', rotate: -60, transition: TUCK }, transition: PULL })}
        >
          {cd ? <><Cd color={base} title={item.title} artist={item.artist} /><div className="rainbow" ref={shine} /></> : <Disc disc={item.disc} title={item.title} artist={item.artist} seed={item.id} />}
        </motion.div>
        {!cd && <div className={pulled ? 'disc disc-shine disc-shine-out' : 'disc disc-shine disc-peek'} ref={shine} />}
        <motion.div
          className={cd ? (pulled ? 'case' : 'case case-peek') : 'sleeve'}
          style={{ '--base': base, '--on-base': inkOn(base) } as CSSProperties}
          initial={false}
          {...(cd && pulled && { initial: { rotateY: 0 }, animate: { rotateY: -22 }, exit: { rotateY: 0, transition: TUCK }, transition: LID })}
        >
          {cd ? <div className="booklet">{front}</div> : front}
          {!cd && item.disc.wear > 0 && <div className="ringwear" style={{ opacity: item.disc.wear }} />}
          <div className="gloss" ref={gloss} />
        </motion.div>
      </div>
      {children}
    </motion.div>
  )
}
