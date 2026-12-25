import type { DiscPattern, DiscPhoto, DiscVariant, Kind, Status, TagEffect, Tier, Wishlist, WishlistItem } from './types'

export const BLACK = '#171614'
export const PATTERNS: DiscPattern[] = ['solid', 'marble', 'splatter', 'half']
const KINDS: Kind[] = ['vinyl', 'cd']
const STATUSES: Status[] = ['wanted', 'acquired', 'archived']

/** El disco y el formato con que empieza cada tipo: vinilo negro o CD plateado. */
export const defaults = (kind: Kind): { disc: DiscVariant; format: string } => ({
  disc: { pattern: 'solid', colors: [kind === 'cd' ? '#c9ced1' : BLACK], translucent: false, labelColor: null, wear: 0 },
  format: kind === 'cd' ? 'CD' : 'LP 12"',
})

export const blankItem = (tierId: string, kind: Kind = 'vinyl'): WishlistItem => ({
  id: crypto.randomUUID(),
  kind,
  title: '',
  artist: '',
  year: null,
  pressingYear: null,
  country: '',
  label: '',
  catalogNumber: '',
  barcode: '',
  ...defaults(kind),
  cover: null,
  tracklist: [],
  tierId,
  tags: [],
  notes: { why: '', avoid: '' },
  status: 'wanted',
  addedAt: new Date().toISOString(),
  source: null,
})

// --- Validación: lista.json se puede editar a mano ---

type Raw = Record<string, unknown>
const obj = (v: unknown): Raw => (v && typeof v === 'object' ? (v as Raw) : {})
const str = (v: unknown, max = 300) => (typeof v === 'string' ? v.slice(0, max) : '')
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const year = (v: unknown) => (Number.isInteger(v) && (v as number) > 1850 && (v as number) < 2200 ? (v as number) : null)
const oneOf = <T,>(v: unknown, options: T[]) => (options.includes(v as T) ? (v as T) : options[0])
const hex = (v: unknown) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null)

export function httpsUrl(v: unknown): string | null {
  try {
    return new URL(String(v)).protocol === 'https:' ? String(v) : null
  } catch {
    return null
  }
}

function parseDisc(v: unknown): DiscVariant {
  const d = obj(v)
  const colors = list(d.colors).map(hex).filter((c) => c !== null).slice(0, 3)
  return {
    pattern: oneOf(d.pattern, PATTERNS),
    colors: colors.length ? colors : [BLACK],
    translucent: d.translucent === true,
    labelColor: hex(d.labelColor),
    wear: typeof d.wear === 'number' ? Math.min(1, Math.max(0, d.wear)) : 0,
  }
}

/** Sin una foto válida queda ausente, para que se vuelva a buscar. */
function parsePhoto(v: unknown): DiscPhoto | null | undefined {
  if (v === null) return null
  const p = obj(v)
  const url = httpsUrl(p.url)
  const [x, y, r] = [p.x, p.y, p.r].map((n) => (typeof n === 'number' && n > 0 && n < 2 ? n : null))
  return url && x && y && r ? { url, x, y, r, whole: p.whole === true } : undefined
}

function parseItem(v: unknown, tiers: Tier[]): WishlistItem | null {
  const i = obj(v)
  if (!str(i.id) || !str(i.title)) return null
  const notes = obj(i.notes)
  const source = obj(i.source)
  const url = httpsUrl(source.url)
  return {
    id: str(i.id),
    kind: oneOf(i.kind, KINDS),
    title: str(i.title),
    artist: str(i.artist),
    year: year(i.year),
    pressingYear: year(i.pressingYear),
    country: str(i.country, 60),
    label: str(i.label),
    catalogNumber: str(i.catalogNumber, 80),
    barcode: str(i.barcode, 40),
    format: str(i.format, 80),
    cover: httpsUrl(i.cover),
    tracklist: list(i.tracklist).map((t) => str(t)).filter(Boolean).slice(0, 80),
    disc: parseDisc(i.disc),
    disc2: i.disc2 ? parseDisc(i.disc2) : undefined,
    discPhoto: parsePhoto(i.discPhoto),
    drawn: i.drawn === true || undefined,
    tierId: tiers.find((t) => t.id === i.tierId)?.id ?? tiers[0].id,
    tags: [...new Set(list(i.tags).map((t) => str(t, 40)).filter(Boolean))].slice(0, 20),
    notes: { why: str(notes.why, 2000), avoid: str(notes.avoid, 2000) },
    status: oneOf(i.status, STATUSES),
    addedAt: str(i.addedAt, 40),
    source: url
      ? { provider: 'musicbrainz', externalId: str(source.externalId, 60), url, query: str(source.query), fetchedAt: str(source.fetchedAt, 40) }
      : null,
  }
}

export function parseWishlist(v: unknown): Wishlist | null {
  const w = obj(v)
  const tiers = list(w.tiers).flatMap((raw) => {
    const t = obj(raw)
    return str(t.id) ? [{ id: str(t.id), name: str(t.name, 24), note: str(t.note, 80), color: hex(t.color) ?? '#d8432e' }] : []
  })
  if (w.version !== 1 || !tiers.length) return null
  return {
    version: 1,
    title: str(w.title, 80),
    sample: w.sample === true,
    tagColors: Object.fromEntries(Object.entries(obj(w.tagColors)).filter(([, color]) => hex(color))) as Record<string, string>,
    tagEffects: Object.fromEntries(Object.entries(obj(w.tagEffects)).filter(([, effect]) => TAG_EFFECTS.includes(effect as TagEffect))) as Record<string, TagEffect>,
    tiers,
    items: list(w.items).flatMap((i) => parseItem(i, tiers) ?? []),
  }
}

// --- Etiquetas ---

const TAG_COLORS = ['#f0b323', '#ef8fb0', '#7cc4b8', '#e9774f', '#b9c94e']
export const TAG_EFFECTS: TagEffect[] = ['shine', 'holo', 'pulse']
export const cleanTag = (s: string) => s.trim().toLowerCase()
export const tagColor = (tag: string, chosen: Record<string, string>) =>
  hex(chosen[tag]) ?? TAG_COLORS[[...tag].reduce((n, c) => (n * 7 + c.charCodeAt(0)) >>> 0, 0) % TAG_COLORS.length]

/** Cambia el nombre en todos los discos y conserva color y efecto. Si ya existe una con ese nombre, se juntan y quedan los de esa. */
export function renameTag(w: Wishlist, from: string, to: string): Wishlist {
  const { [from]: _, ...others } = w.tagColors ?? {}
  const { [from]: effect, ...effects } = w.tagEffects ?? {}
  const exists = w.items.some((i) => i.tags.includes(to))
  return {
    ...w,
    tagColors: exists ? others : { ...others, [to]: tagColor(from, w.tagColors ?? {}) },
    tagEffects: exists || !effect ? effects : { ...effects, [to]: effect },
    items: w.items.map((i) => (i.tags.includes(from) ? { ...i, tags: [...new Set(i.tags.map((t) => (t === from ? to : t)))] } : i)),
  }
}

// --- Filtros y orden ---

export interface Filters {
  text: string
  kind: Kind | ''
  tags: string[]
  tierId: string
  decade: string
  status: Status
}
export const NO_FILTERS: Filters = { text: '', kind: '', tags: [], tierId: '', decade: '', status: 'wanted' }

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
export const decadeOf = (i: WishlistItem) => (i.year ? String(Math.floor(i.year / 10) * 10) : '')

export function filterItems(items: WishlistItem[], f: Filters) {
  const words = fold(f.text).split(/\s+/).filter(Boolean)
  return items.filter((i) => {
    const haystack = fold([i.title, i.artist, i.label, i.catalogNumber, i.barcode, ...i.tags].join(' '))
    return (
      i.status === f.status &&
      (!f.kind || i.kind === f.kind) &&
      (!f.tierId || i.tierId === f.tierId) &&
      (!f.decade || decadeOf(i) === f.decade) &&
      f.tags.every((t) => i.tags.includes(t)) &&
      words.every((w) => haystack.includes(w))
    )
  })
}

/** Mueve un ítem a un nivel, antes de `beforeId` o al final si es null. */
export function moveItem(items: WishlistItem[], id: string, tierId: string, beforeId: string | null) {
  const item = items.find((i) => i.id === id)
  if (!item || beforeId === id) return items
  const rest = items.filter((i) => i.id !== id)
  const at = beforeId ? rest.findIndex((i) => i.id === beforeId) : -1
  rest.splice(at < 0 ? rest.length : at, 0, { ...item, tierId })
  return rest
}

/** Tinta legible sobre un color elegido por la persona. */
export function inkOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#191712' : '#ffffff'
}
