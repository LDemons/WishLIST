import { decadeOf, NO_FILTERS, type Filters } from '../model'
import type { Kind, Status, Tier, WishlistItem } from '../types'
import { Tag } from './Tag'

export function FilterBar({ items, tiers, filters, owner, onChange }: {
  items: WishlistItem[]
  tiers: Tier[]
  filters: Filters
  owner: boolean
  onChange: (f: Filters) => void
}) {
  const set = (patch: Partial<Filters>) => onChange({ ...filters, ...patch })
  const inStatus = items.filter((i) => i.status === filters.status)
  const tags = [...new Set([...inStatus.flatMap((i) => i.tags), ...filters.tags])].sort()
  const decades = [...new Set([...inStatus.map(decadeOf), filters.decade])].filter(Boolean).sort()
  return (
    <search className="filters">
      <input type="search" value={filters.text} placeholder="Buscar en la lista" aria-label="Buscar en la lista" onChange={(e) => set({ text: e.target.value })} />
      <select aria-label="Estado" value={filters.status} onChange={(e) => onChange({ ...NO_FILTERS, status: e.target.value as Status })}>
        <option value="wanted">Los busco</option>
        <option value="acquired">Conseguidos</option>
        {owner && <option value="archived">Archivados</option>}
      </select>
      {new Set(items.map((i) => i.kind)).size > 1 && (
        <select aria-label="Formato" value={filters.kind} onChange={(e) => set({ kind: e.target.value as Kind | '' })}>
          <option value="">Vinilos y CD</option>
          <option value="vinyl">Vinilos</option>
          <option value="cd">CD</option>
        </select>
      )}
      <select aria-label="Nivel" value={filters.tierId} onChange={(e) => set({ tierId: e.target.value })}>
        <option value="">Todos los niveles</option>
        {tiers.map((t) => <option key={t.id} value={t.id}>{t.name}{t.note && ` (${t.note})`}</option>)}
      </select>
      <select aria-label="Década" value={filters.decade} onChange={(e) => set({ decade: e.target.value })}>
        <option value="">Toda época</option>
        {decades.map((d) => <option key={d} value={d}>Años {d}</option>)}
      </select>
      <div className="tags" role="group" aria-label="Etiquetas">
        {tags.map((t) => (
          <Tag key={t} tag={t} active={filters.tags.includes(t)} onToggle={() => set({ tags: filters.tags.includes(t) ? filters.tags.filter((x) => x !== t) : [...filters.tags, t] })} />
        ))}
      </div>
    </search>
  )
}
