import { motion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { inkOn, moveItem } from '../model'
import type { Tier, WishlistItem } from '../types'
import { Tile } from './Tile'

interface Props {
  tiers: Tier[]
  /** Ya filtrados. */
  items: WishlistItem[]
  /** Con filtros activos no se muestran bateas vacías. */
  hideEmpty: boolean
  /** Los discos se arrastran. */
  movable: boolean
  /** Además se editan los niveles. */
  editing: boolean
  onOpen: (id: string) => void
  onItems: (fn: (items: WishlistItem[]) => WishlistItem[]) => void
  onTiers: (fn: (tiers: Tier[]) => Tier[]) => void
  onRemoveTier: (tier: Tier) => void
  say: (message: string) => void
}

interface Drop { tierId: string; beforeId: string | null }

const plural = (n: number) => (n === 1 ? '1 disco' : `${n} discos`)

export function TierBoard({ tiers, items, hideEmpty, movable, editing, onOpen, onItems, onTiers, onRemoveTier, say }: Props) {
  const [drop, setDrop] = useState<Drop | null>(null)
  const [held, setHeld] = useState<string | null>(null)
  const [pointed, setPointed] = useState<string | null>(null)
  const dragged = useRef(false)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const nudged = useRef<string | null>(null)
  const byTier = (id: string) => items.filter((i) => i.tierId === id)

  const findDrop = (x: number, y: number, id: string): Drop | null => {
    const under = document.elementsFromPoint(x, y)
    const tierId = under.find((el) => el instanceof HTMLElement && el.dataset.tier)?.getAttribute('data-tier')
    if (!tierId) return null
    const slots = [...document.querySelectorAll<HTMLElement>(`[data-tier="${CSS.escape(tierId)}"] [data-slot]`)].filter((s) => s.dataset.slot !== id)
    const next = slots.find((s) => {
      const b = s.getBoundingClientRect()
      return y < b.bottom && x < b.left + b.width / 2
    })
    return { tierId, beforeId: next?.dataset.slot ?? null }
  }

  // con un disco en la mano, la página avanza sola al acercarse al borde
  useEffect(() => {
    if (!held) return
    let frame = requestAnimationFrame(function step() {
      if (!pointer.current) return // ya se soltó
      const { x, y } = pointer.current
      const edge = 90
      const by = y < edge ? y - edge : y > innerHeight - edge ? y - innerHeight + edge : 0
      if (by) {
        window.scrollBy(0, by / 6)
        setDrop(findDrop(x, y, held))
      }
      frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [held])

  const place = (id: string, tierId: string, beforeId: string | null) => {
    const item = items.find((i) => i.id === id)!
    onItems((all) => moveItem(all, id, tierId, beforeId))
    const others = byTier(tierId).filter((i) => i.id !== id)
    const at = beforeId ? others.findIndex((i) => i.id === beforeId) + 1 : others.length + 1
    say(`${item.title}: nivel ${tiers.find((t) => t.id === tierId)!.name}, posición ${at}.`)
  }

  const nudge = (e: KeyboardEvent, item: WishlistItem) => {
    const row = byTier(item.tierId)
    const at = row.indexOf(item)
    const tierAt = tiers.findIndex((t) => t.id === item.tierId)
    let to: Drop | null = null
    if (e.key === 'ArrowLeft' && at > 0) to = { tierId: item.tierId, beforeId: row[at - 1].id }
    if (e.key === 'ArrowRight' && at < row.length - 1) to = { tierId: item.tierId, beforeId: row[at + 2]?.id ?? null }
    if (e.key === 'ArrowUp' && tierAt > 0) to = { tierId: tiers[tierAt - 1].id, beforeId: null }
    if (e.key === 'ArrowDown' && tierAt < tiers.length - 1) to = { tierId: tiers[tierAt + 1].id, beforeId: null }
    if (!e.key.startsWith('Arrow')) return
    e.preventDefault()
    if (!to) return
    place(item.id, to.tierId, to.beforeId)
    nudged.current = item.id
  }
  // al cambiar de nivel React vuelve a montar el disco: se le devuelve el foco
  useEffect(() => {
    if (nudged.current) document.querySelector<HTMLElement>(`.board [data-id="${CSS.escape(nudged.current)}"]`)?.focus()
    nudged.current = null
  }, [items])

  const patchTier = (id: string, patch: Partial<Tier>) => onTiers((all) => all.map((t) => (t.id === id ? { ...t, ...patch } : t)))
  const shiftTier = (from: number, by: number) => onTiers((all) => {
    const next = [...all]
    next.splice(from + by, 0, ...next.splice(from, 1))
    return next
  })

  return (
    <div className={['board', movable && 'movable', editing && 'editing'].filter(Boolean).join(' ')}>
      {movable && <p id="ayuda-orden" className="hint">Arrastra los discos para ordenarlos. Con teclado: enfoca uno y usa las flechas.</p>}
      {tiers.map((tier, n) => {
        const row = byTier(tier.id)
        if (!row.length && hideEmpty && !editing) return null
        const shown = row.find((i) => i.id === pointed)
        return (
          <section key={tier.id} className="bin" data-tier={tier.id} data-drop={drop?.tierId === tier.id || undefined} style={{ '--tier': tier.color, '--on-tier': inkOn(tier.color) } as CSSProperties}>
            <header className="divider">
              {editing ? (
                <>
                  <input className="tier-name" value={tier.name} maxLength={24} aria-label="Nombre del nivel" onChange={(e) => patchTier(tier.id, { name: e.target.value })} />
                  <input className="tier-note" value={tier.note} maxLength={80} aria-label={`Descripción del nivel ${tier.name}`} placeholder="Descripción" onChange={(e) => patchTier(tier.id, { note: e.target.value })} />
                  <div className="tier-tools">
                    <button type="button" aria-label={`Subir nivel ${tier.name}`} disabled={n === 0} onClick={() => shiftTier(n, -1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 12l6-6 6 6" /></svg></button>
                    <button type="button" aria-label={`Bajar nivel ${tier.name}`} disabled={n === tiers.length - 1} onClick={() => shiftTier(n, 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 8l6 6 6-6" /></svg></button>
                    <input type="color" value={tier.color} aria-label={`Color del nivel ${tier.name}`} onChange={(e) => patchTier(tier.id, { color: e.target.value })} />
                    <button type="button" aria-label={`Quitar nivel ${tier.name}`} disabled={tiers.length === 1} onClick={() => onRemoveTier(tier)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg></button>
                  </div>
                </>
              ) : (
                <>
                  <h2 data-long={tier.name.length > 2 || undefined}>{tier.name}</h2>
                  <p>{tier.note}</p>
                </>
              )}
            </header>
            <ul className="crate">
              {row.map((item) => (
                <li key={item.id} data-kind={item.kind} data-slot={item.id} data-held={held === item.id || undefined} data-before={(drop?.beforeId === item.id && held !== item.id) || undefined} onPointerEnter={() => setPointed(item.id)} onPointerLeave={() => setPointed(null)} onFocus={() => setPointed(item.id)} onBlur={() => setPointed(null)}>
                  <motion.div
                    drag={movable}
                    dragSnapToOrigin
                    dragMomentum={false}
                    whileDrag={{ scale: 1.08, zIndex: 20 }}
                    onDragStart={(e) => { const p = e as PointerEvent; dragged.current = true; pointer.current = { x: p.clientX, y: p.clientY }; setHeld(item.id) }}
                    onDrag={(e) => { const p = e as PointerEvent; pointer.current = { x: p.clientX, y: p.clientY }; setDrop(findDrop(p.clientX, p.clientY, item.id)) }}
                    onDragEnd={(e) => {
                      pointer.current = null
                      const p = e as PointerEvent
                      const to = findDrop(p.clientX, p.clientY, item.id)
                      if (to) place(item.id, to.tierId, to.beforeId)
                      setDrop(null)
                      setHeld(null)
                      setTimeout(() => (dragged.current = false)) // el click que sigue al soltar no abre la ficha
                    }}
                  >
                    <Tile item={item} onOpen={() => !dragged.current && onOpen(item.id)} onKeyDown={movable ? (e) => nudge(e, item) : undefined} />
                  </motion.div>
                </li>
              ))}
              {drop?.tierId === tier.id && !drop.beforeId && <li className="drop-end" aria-hidden="true" />}
              {!row.length && <li className="crate-empty">{movable ? 'Suelta aquí un disco' : 'Batea vacía'}</li>}
            </ul>
            <p className="lip" aria-hidden="true">{shown ? <><strong>{shown.title}</strong> {shown.artist}</> : plural(row.length)}</p>
          </section>
        )
      })}
    </div>
  )
}
