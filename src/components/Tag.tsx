import { createContext, useContext } from 'react'
import { cleanTag, inkOn, TAG_EFFECTS, tagColor } from '../model'
import type { TagEffect, Wishlist } from '../types'

/** Colores y efectos elegidos en la lista, para que una etiqueta se vea igual en toda la página. */
export const TagStyles = createContext<Pick<Wishlist, 'tagColors' | 'tagEffects'>>({})

const EFFECT_NAMES: { [E in TagEffect]: string } = { shine: 'Brilla', holo: 'Holográfica', pulse: 'Late' }
const effectOf = (tag: string, chosen: Wishlist['tagEffects']) => TAG_EFFECTS.find((e) => e === chosen?.[tag])

/** Etiqueta como el sticker que viene pegado al celofán. Con `onToggle` es un filtro. */
export function Tag({ tag, active, onToggle }: { tag: string; active?: boolean; onToggle?: () => void }) {
  const { tagColors = {}, tagEffects } = useContext(TagStyles)
  const color = tagColor(tag, tagColors)
  const effect = effectOf(tag, tagEffects)
  const style = { '--tag': color, '--on-tag': inkOn(color) } as React.CSSProperties
  return onToggle ? (
    <button type="button" className="tag" data-effect={effect} style={style} aria-pressed={active} onClick={onToggle}>{tag}</button>
  ) : (
    <span className="tag" data-effect={effect} style={style}>{tag}</span>
  )
}

export function TagEditor({ tags, onColor, onEffect, onRename }: { tags: string[]; onColor: (tag: string, color: string) => void; onEffect: (tag: string, effect: TagEffect | undefined) => void; onRename: (from: string, to: string) => void }) {
  const { tagColors = {}, tagEffects } = useContext(TagStyles)
  return (
    <fieldset className="tag-editor">
      <legend>Etiquetas</legend>
      {tags.map((tag) => (
        <div key={tag}>
          <input type="color" value={tagColor(tag, tagColors)} aria-label={`Color de la etiqueta ${tag}`} onChange={(e) => onColor(tag, e.target.value)} />
          <input
            defaultValue={tag} maxLength={40} aria-label={`Nombre de la etiqueta ${tag}`}
            onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
            onBlur={(e) => {
              const to = cleanTag(e.target.value)
              if (to && to !== tag) onRename(tag, to)
              else e.target.value = tag
            }}
          />
          <select value={effectOf(tag, tagEffects) ?? ''} aria-label={`Efecto de la etiqueta ${tag}`} onChange={(e) => onEffect(tag, TAG_EFFECTS.find((x) => x === e.target.value))}>
            <option value="">Sin efecto</option>
            {TAG_EFFECTS.map((e) => <option key={e} value={e}>{EFFECT_NAMES[e]}</option>)}
          </select>
          <Tag tag={tag} />
        </div>
      ))}
    </fieldset>
  )
}
