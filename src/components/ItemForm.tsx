import { useState, type FormEvent } from 'react'
import { useDiscogs } from '../discogs'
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
  // en un álbum doble los controles editan un disco a la vez
  const [second, setSecond] = useState(false)
  const which = second && item.disc2 ? 'disc2' : 'disc'
  const disc = item[which] ?? item.disc
  const seed = which === 'disc2' ? `${item.id}2` : item.id
  const setDisc = (patch: Partial<DiscVariant>) => set({ [which]: { ...disc, ...patch } })

  const cd = item.kind === 'cd'
  // con los datos guardados, para no consultar a Discogs en cada letra que se escribe
  const discogs = useDiscogs({ ...initial, kind: item.kind, discPhoto: item.discPhoto, drawn: item.drawn })
  // una foto del disco entero tapa todo lo que se pueda elegir para él
  const covered = !item.drawn && item.discPhoto?.whole && which === 'disc'
  // lo que sigue como venía de fábrica cambia con el tipo; lo elegido a mano se conserva
  const setKind = (kind: Kind) => {
    const [from, to] = [defaults(item.kind), defaults(kind)]
    const swap = (d: DiscVariant) => (JSON.stringify(d) === JSON.stringify(from.disc) ? to.disc : d)
    set({
      kind,
      discPhoto: undefined, // la foto es de un disco del otro tipo
      disc: swap(item.disc),
      disc2: item.disc2 && swap(item.disc2),
      format: item.format === from.format ? to.format : item.format,
    })
  }
  const setPattern = (pattern: DiscPattern) => {
    const { colors } = disc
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
    const clean = (d: DiscVariant) => (cd ? { ...defaults('cd').disc, colors: d.colors.slice(0, 1) } : { ...d, colors: d.colors.slice(0, colorCount(d)) })
    onSave({
      ...item,
      title: item.title.trim(),
      artist: item.artist.trim(),
      cover: item.cover?.trim() || null,
      tags: t && !item.tags.includes(t) ? [...item.tags, t] : item.tags,
      tracklist: tracks.split('\n').map((l) => l.trim()).filter(Boolean),
      disc: clean(item.disc),
      disc2: item.disc2 && clean(item.disc2),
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
        <Record item={discogs ? { ...item, discPhoto: discogs.photo } : item} pulled />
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
          {item.source && (<>
            <div className="choices" role="group" aria-label="Cómo se ve el disco">
              {['Foto real', 'Lo creo yo'].map((name, n) => (
                <label key={name} className="choice"><input type="radio" name="look" checked={!!item.drawn === !!n} onChange={() => set({ drawn: !!n || undefined })} /><span>{name}</span></label>
              ))}
            </div>
            <p className="hint disc-photo" role="status">
              {item.drawn
                ? 'Se ve el disco que crees aquí, para ti y en la página publicada.'
                : item.discPhoto
                  ? `La foto ${item.discPhoto.whole ? 'cubre todo el disco' : 'va en la galleta; el color del vinilo lo eliges tú'}${item.discPhoto.url.includes(item.source.externalId) ? '' : '. Es de otra edición del álbum'}.`
                  : discogs
                    ? <>Esta foto la ves solo tú; en la página publicada se ve el disco que crees aquí. <a href={discogs.page} target="_blank" rel="noreferrer">Data provided by Discogs</a></>
                    : item.discPhoto === null
                      ? <>No hay foto de este disco, así que se ve el que crees aquí. <button type="button" className="link" onClick={() => set({ discPhoto: undefined })}>Buscar otra vez al guardar</button></>
                      : 'La foto se busca sola al guardar.'}
            </p>
          </>)}
          <label className="check double"><input type="checkbox" checked={!!item.disc2} onChange={(e) => { set({ disc2: e.target.checked ? item.disc : undefined }); setSecond(e.target.checked) }} />Doble: dibujar dos discos</label>
          {item.disc2 && (
            <div className="choices which" role="group" aria-label="Disco que se edita">
              {['Disco 1', 'Disco 2'].map((name, n) => (
                <label key={name} className="choice"><input type="radio" name="which" checked={(which === 'disc2') === !!n} onChange={() => setSecond(!!n)} /><span>{name}</span></label>
              ))}
            </div>
          )}
          {!covered && (cd ? (
            <div className="disc-options">
              <label className="swatch"><input type="color" value={disc.colors[0]} onChange={(e) => setDisc({ colors: [e.target.value] })} />Color impreso en el CD</label>
            </div>
          ) : (<>
          <div className="choices patterns">
            {PATTERNS.map((p) => (
              <label key={p} className="choice">
                <input type="radio" name="pattern" checked={disc.pattern === p} onChange={() => setPattern(p)} />
                <span><Disc disc={{ ...disc, pattern: p, wear: 0, colors: p !== 'solid' && disc.colors.length < 2 ? [disc.colors[0], '#f1eee6'] : disc.colors }} title="" artist="" seed={seed} />{PATTERN_NAMES[p]}</span>
              </label>
            ))}
          </div>
          <div className="disc-options">
            {COLOR_NAMES.slice(0, colorCount(disc)).map((name, n) => (
              <label key={name} className="swatch"><input type="color" value={disc.colors[n] ?? disc.colors.at(-1)} onChange={(e) => setDisc({ colors: Object.assign([...disc.colors], { [n]: e.target.value }) })} />{name}</label>
            ))}
            <label className="swatch"><input type="color" value={labelColorOf(disc, seed, item.title)} onChange={(e) => setDisc({ labelColor: e.target.value })} />Galleta (centro)</label>
            <label className="check"><input type="checkbox" checked={disc.translucent} onChange={(e) => setDisc({ translucent: e.target.checked })} />Translúcido</label>
            <label className="wear">Desgaste<input type="range" min={0} max={1} step={0.05} value={disc.wear} onChange={(e) => setDisc({ wear: Number(e.target.value) })} /></label>
          </div>
          </>))}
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
