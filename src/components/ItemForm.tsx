import { useState, type FormEvent } from 'react'
import { defaults, httpsUrl, PATTERNS } from '../model'
import type { DiscPattern, DiscVariant, Kind, Tier, WishlistItem } from '../types'
import { Disc, labelColorOf } from './Disc'
import { KindPicker } from './KindPicker'
import { Record } from './Record'
import { Tag } from './Tag'

const PATTERN_NAMES: { [P in DiscPattern]: string } = { solid: 'Color sólido', marble: 'Mármol', splatter: 'Splatter', half: 'Mitad y mitad' }
const COLOR_NAMES = ['Base', 'Segundo color', 'Tercer color']
const colorCount = (d: DiscVariant) => (d.pattern === 'solid' ? 1 : d.pattern === 'half' ? 2 : 3)
const COMMON_TAGS = ['grail', 'edición limitada', 'urgente', 'para regalar']

export function ItemForm({ initial, tiers, knownTags, onSave, onCancel }: {
  initial: WishlistItem
  tiers: Tier[]
  knownTags: string[]
  onSave: (item: WishlistItem) => void
  onCancel: () => void
}) {
  const [item, setItem] = useState(initial)
  const [newTag, setNewTag] = useState('')
  const [open, setOpen] = useState(!initial.title)
  const [tracks, setTracks] = useState(initial.tracklist.join('\n'))
  const set = (patch: Partial<WishlistItem>) => setItem((i) => ({ ...i, ...patch }))
  const setDisc = (patch: Partial<DiscVariant>) => setItem((i) => ({ ...i, disc: { ...i.disc, ...patch } }))

  const cd = item.kind === 'cd'
  // lo que sigue como venía de fábrica cambia con el tipo; lo elegido a mano se conserva
  const setKind = (kind: Kind) => {
    const [from, to] = [defaults(item.kind), defaults(kind)]
    set({
      kind,
      disc: JSON.stringify(item.disc) === JSON.stringify(from.disc) ? to.disc : item.disc,
      format: item.format === from.format ? to.format : item.format,
    })
  }
  const setPattern = (pattern: DiscPattern) => {
    const { colors } = item.disc
    // un patrón de dos colores con uno solo definido no se vería
    setDisc({ pattern, colors: pattern !== 'solid' && colors.length < 2 ? [colors[0], '#f1eee6'] : colors })
  }
  const toggleTag = (t: string) => set({ tags: item.tags.includes(t) ? item.tags.filter((x) => x !== t) : [...item.tags, t] })
  const addTag = () => {
    const t = newTag.trim().toLowerCase()
    if (t && !item.tags.includes(t)) set({ tags: [...item.tags, t] })
    setNewTag('')
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const t = newTag.trim().toLowerCase()
    onSave({
      ...item,
      title: item.title.trim(),
      artist: item.artist.trim(),
      cover: item.cover?.trim() || null,
      tags: t && !item.tags.includes(t) ? [...item.tags, t] : item.tags,
      tracklist: tracks.split('\n').map((l) => l.trim()).filter(Boolean),
      disc: cd ? { ...defaults('cd').disc, colors: item.disc.colors.slice(0, 1) } : { ...item.disc, colors: item.disc.colors.slice(0, colorCount(item.disc)) },
    })
  }
  const text = (key: 'title' | 'artist' | 'label' | 'catalogNumber' | 'barcode' | 'format' | 'country', name: string, required = false) => (
    <label>{name}<input value={item[key]} required={required} maxLength={200} onChange={(e) => set({ [key]: e.target.value })} /></label>
  )
  const year = (key: 'year' | 'pressingYear', name: string) => (
    <label>{name}<input type="number" min={1860} max={2199} value={item[key] ?? ''} onChange={(e) => set({ [key]: e.target.value ? Number(e.target.value) : null })} /></label>
  )

  return (
    <form className="item-form" onSubmit={submit}>
      <div className="preview">
        <Record item={item} pulled />
        <p><strong>{item.title || 'Sin título'}</strong><span>{item.artist}</span></p>
      </div>

      <div className="fields">
        <KindPicker value={item.kind} onChange={setKind} />
        <fieldset>
          <legend>Nivel</legend>
          <div className="choices">
            {tiers.map((t) => (
              <label key={t.id} className="choice"><input type="radio" name="tier" checked={item.tierId === t.id} onChange={() => set({ tierId: t.id })} /><span title={t.note}>{t.name}</span></label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Etiquetas</legend>
          <div className="tags">
            {[...new Set([...COMMON_TAGS, ...knownTags, ...item.tags])].map((t) => <Tag key={t} tag={t} active={item.tags.includes(t)} onToggle={() => toggleTag(t)} />)}
            <input className="tag-input" value={newTag} maxLength={40} placeholder="Otra etiqueta" aria-label="Agregar otra etiqueta" onChange={(e) => setNewTag(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }} onBlur={addTag} />
          </div>
        </fieldset>

        <label>Por qué lo quiero<textarea rows={2} maxLength={2000} value={item.notes.why} onChange={(e) => set({ notes: { ...item.notes, why: e.target.value } })} /></label>
        <label>Qué {cd ? 'edición' : 'prensaje'} evitar<textarea rows={2} maxLength={2000} value={item.notes.avoid} onChange={(e) => set({ notes: { ...item.notes, avoid: e.target.value } })} /></label>

        <fieldset>
          <legend>Disco</legend>
          {cd ? (
            <div className="disc-options">
              <label className="swatch"><input type="color" value={item.disc.colors[0]} onChange={(e) => setDisc({ colors: [e.target.value] })} />Color impreso en el CD</label>
            </div>
          ) : (<>
          <div className="choices patterns">
            {PATTERNS.map((p) => (
              <label key={p} className="choice">
                <input type="radio" name="pattern" checked={item.disc.pattern === p} onChange={() => setPattern(p)} />
                <span><Disc disc={{ ...item.disc, pattern: p, wear: 0, colors: p !== 'solid' && item.disc.colors.length < 2 ? [item.disc.colors[0], '#f1eee6'] : item.disc.colors }} title="" artist="" seed={item.id} />{PATTERN_NAMES[p]}</span>
              </label>
            ))}
          </div>
          <div className="disc-options">
            {COLOR_NAMES.slice(0, colorCount(item.disc)).map((name, n) => (
              <label key={name} className="swatch"><input type="color" value={item.disc.colors[n] ?? item.disc.colors.at(-1)} onChange={(e) => setDisc({ colors: Object.assign([...item.disc.colors], { [n]: e.target.value }) })} />{name}</label>
            ))}
            <label className="swatch"><input type="color" value={labelColorOf(item.disc, item.id, item.title)} onChange={(e) => setDisc({ labelColor: e.target.value })} />Galleta (centro)</label>
            <label className="check"><input type="checkbox" checked={item.disc.translucent} onChange={(e) => setDisc({ translucent: e.target.checked })} />Translúcido</label>
            <label className="wear">Desgaste<input type="range" min={0} max={1} step={0.05} value={item.disc.wear} onChange={(e) => setDisc({ wear: Number(e.target.value) })} /></label>
          </div>
          </>)}
        </fieldset>

        {/* un campo inválido dentro de un details cerrado bloquearía el envío sin explicación */}
        <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)} onInvalidCapture={() => setOpen(true)}>
          <summary>Datos del disco</summary>
          <div className="grid">
            {text('title', 'Título', true)}
            {text('artist', 'Artista')}
            {year('year', 'Año original')}
            {year('pressingYear', 'Año de esta edición')}
            {text('label', 'Sello')}
            {text('catalogNumber', 'Número de catálogo')}
            {text('format', 'Formato')}
            {text('country', 'País')}
            {text('barcode', 'Código de barras')}
            <label>Portada (enlace https)<input type="url" value={item.cover ?? ''} onChange={(e) => {
              const ok = !e.target.value || httpsUrl(e.target.value)
              e.target.setCustomValidity(ok ? '' : 'La portada tiene que ser un enlace que empiece con https://')
              set({ cover: e.target.value || null })
            }} /></label>
            <label className="wide">Canciones, una por línea<textarea rows={6} value={tracks} onChange={(e) => setTracks(e.target.value)} /></label>
          </div>
        </details>

        <div className="actions sticky">
          <button type="submit" className="primary">Guardar disco</button>
          <button type="button" onClick={onCancel}>Cancelar</button>
        </div>
      </div>
    </form>
  )
}
