import { BLACK, defaults } from './model'
import type { DiscVariant, Kind, WishlistItem } from './types'

const API = 'https://musicbrainz.org/ws/2/'
const UUID = /[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i

// --- Color del disco a partir de texto como "translucent red with black splatter" ---

const COLORS: Record<string, string> = {
  black: BLACK, negro: BLACK, white: '#f1eee6', blanco: '#f1eee6', red: '#c4232b', rojo: '#c4232b',
  blue: '#2456b0', azul: '#2456b0', cobalt: '#1f3fae', green: '#2c8a4b', verde: '#2c8a4b', olive: '#6b7032',
  yellow: '#efc420', amarillo: '#efc420', orange: '#ec6d1e', naranja: '#ec6d1e', pink: '#ef8fb0', rosa: '#ef8fb0',
  purple: '#6d3a9c', violeta: '#6d3a9c', morado: '#6d3a9c', gold: '#c99a35', dorado: '#c99a35',
  silver: '#b4b8bc', plateado: '#b4b8bc', grey: '#85888a', gray: '#85888a', gris: '#85888a',
  brown: '#6f4628', marron: '#6f4628', cream: '#ece0bd', crema: '#ece0bd', bone: '#e6dcc4', turquoise: '#26a7a5', turquesa: '#26a7a5',
}
const CLEAR = 'translucent|transparent|clear|translucido|transparente'
const CLEAR_HEX = '#dce6e8'
const COLOR = Object.keys(COLORS).join('|')

export function suggestDisc(text: string): DiscVariant | null {
  const plain = text
    .normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(new RegExp(`\\b(${COLOR}) labels?\\b`, 'g'), '') // "red labels" habla de la galleta, no del disco
  const translucent = new RegExp(`\\b(${CLEAR})\\b`).test(plain)
  // "clear red" es un rojo translúcido; "clear with red splatter" es una base transparente
  const merged = plain
    .replace(new RegExp(`\\b(?:${CLEAR})\\s+(${COLOR})\\b`, 'g'), '$1')
    .replace(new RegExp(`\\b(${COLOR})\\s+(?:${CLEAR})\\b`, 'g'), '$1')
  const found = [...merged.matchAll(new RegExp(`\\b(?:${COLOR}|${CLEAR})\\b`, 'g'))].map((m) => COLORS[m[0]] ?? CLEAR_HEX)
  let colors = [...new Set(found)].slice(0, 3)

  const pattern = /splatter|salpicad/.test(plain) ? 'splatter'
    : /\bhalf\b(?!.speed)|mitad/.test(plain) ? 'half'
    : /marbl|marmol|jaspead|swirl|smoke|humo/.test(plain) ? 'marble'
    : 'solid'

  if (pattern === 'solid') {
    if (!colors.length) return null
    colors = colors.slice(0, 1)
  }
  if (!colors.length) colors = ['#85888a']
  if (pattern !== 'solid' && colors.length === 1) colors.push(colors[0] === COLORS.white ? BLACK : COLORS.white)
  return { pattern, colors, translucent, labelColor: null, wear: 0 }
}

// --- Interpretar lo que se pega en el campo ---

export type Parsed =
  | { type: 'release'; id: string }
  | { type: 'discogs'; url: string; text: string }
  | { type: 'barcode'; code: string }
  | { type: 'text'; text: string }

const slugText = (s = '') => {
  try {
    s = decodeURIComponent(s)
  } catch { /* slug con % suelto: sirve tal cual */ }
  return s.replace(/\.\w+$/, '').replace(/^\d+-/, '').replace(/[-_+]+/g, ' ').trim()
}

export function parseInput(raw: string): Parsed {
  const text = raw.trim()
  if (/^https?:\/\//i.test(text) && URL.canParse(text)) {
    const url = new URL(text)
    const last = url.pathname.split('/').filter(Boolean).at(-1)
    if (url.hostname.endsWith('musicbrainz.org') && url.pathname.startsWith('/release/')) {
      const id = url.pathname.match(UUID)?.[0]
      if (id) return { type: 'release', id }
    }
    const discogs = url.hostname.endsWith('discogs.com') && url.pathname.match(/\/release\/(\d+)/)
    if (discogs) return { type: 'discogs', url: `https://www.discogs.com/release/${discogs[1]}`, text: slugText(last) }
    return { type: 'text', text: slugText(last) }
  }
  const digits = text.replace(/[\s-]/g, '')
  if (/^\d{8,14}$/.test(digits)) return { type: 'barcode', code: digits }
  return { type: 'text', text }
}

const FORMAT: { [K in Kind]: string } = { vinyl: 'format:(*vinyl*)', cd: 'format:(*cd*)' }
const quote = (s: string) => `"${s.replace(/["\\]/g, '')}"`

/** El formato ordena, no filtra: MusicBrainz tiene pocos vinilos de muchos artistas. */
export function textQuery(text: string, kind: Kind) {
  const words = text.split(/[\s/]+/).filter((w) => /[\p{L}\p{N}]/u.test(w))
  const all = words.map((w) => `(release:${quote(w)} OR artist:${quote(w)})`).join(' AND ')
  // un número de catálogo siempre lleva alguna cifra
  return `+(${/\d/.test(text) ? `(${all}) OR catno:${quote(text)}` : all}) ${FORMAT[kind]}^100`
}

const NOISE = new RegExp(`\\b(?:${COLOR}|${CLEAR}|vinyl|vinilo|vinilos|lp|cds?|disco|by|de|splatter|salpicado|marbled?|marmol|half|mitad|swirl|smoke|edition|edicion|limited|limitada)\\b`, 'gi')
export const stripNoise = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').replace(NOISE, ' ').replace(/\s+/g, ' ').trim()

// --- MusicBrainz: sin clave, con CORS abierto y ~1 petición por segundo ---

interface MbRelease {
  id: string
  title: string
  date?: string
  country?: string
  barcode?: string
  disambiguation?: string
  'artist-credit'?: { name: string; joinphrase?: string }[]
  'label-info'?: { 'catalog-number'?: string; label?: { name: string } }[]
  'release-group'?: { id: string; 'primary-type'?: string; 'first-release-date'?: string }
  media?: { format?: string; tracks?: { number: string; title: string }[] }[]
}

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener('abort', () => (clearTimeout(t), reject(signal.reason)), { once: true })
  })

async function mb<T>(path: string, signal: AbortSignal): Promise<T | null> {
  // MusicBrainz contesta 503 a menudo aunque se respete su límite: reintentar es lo normal
  for (let attempt = 0; attempt < 6; attempt++) {
    if (attempt) await wait(1200, signal)
    const res = await fetch(API + path, { headers: { Accept: 'application/json' }, signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]) })
    if (res.ok) return res.json()
    if (res.status === 404 || res.status === 400) return null
  }
  throw new Error('MusicBrainz no responde')
}

const yearOf = (date?: string) => Number(date?.slice(0, 4)) || null

function countryName(code = '') {
  if (code === 'XE') return 'Europa'
  if (code === 'XW') return 'Mundial'
  try {
    return code ? (new Intl.DisplayNames('es', { type: 'region' }).of(code) ?? code) : ''
  } catch {
    return code
  }
}

export interface Candidate {
  id: string
  kind: Kind
  title: string
  artist: string
  year: number | null
  country: string
  label: string
  catalogNumber: string
  barcode: string
  format: string
  comment: string
  thumb: string | null
  /** MusicBrainz no tiene el álbum en el formato pedido: sirven sus datos, no los de la edición. */
  albumOnly?: boolean
}

const isKind = (format: string | undefined, kind: Kind) => (kind === 'cd' ? /cd/i : /vinyl/i).test(format ?? '')

/** `wanted` decide cuando la edición trae los dos formatos o ninguno. */
export function describeMedia(media: { format?: string }[], wanted: Kind): { kind: Kind; format: string } {
  const has = (kind: Kind) => media.some((m) => isKind(m.format, kind))
  const other: Kind = wanted === 'cd' ? 'vinyl' : 'cd'
  const kind = !has(wanted) && has(other) ? other : wanted
  const discs = media.filter((m) => isKind(m.format, kind))
  const times = discs.length > 1 ? `${discs.length}×` : ''
  if (kind === 'cd') return { kind, format: `${times}CD` }
  return { kind, format: `${times}LP ${discs[0]?.format?.match(/^(\d+)"/)?.[1] ?? '12'}"` }
}

function toCandidate(r: MbRelease, wanted: Kind): Candidate {
  const label = r['label-info']?.find((l) => l.label && l.label.name !== '[no label]')
  return {
    id: r.id,
    title: r.title,
    artist: r['artist-credit']?.map((a) => a.name + (a.joinphrase ?? '')).join('') ?? '',
    year: yearOf(r.date),
    country: countryName(r.country),
    label: label?.label?.name ?? '',
    catalogNumber: (r['label-info']?.[0]?.['catalog-number'] ?? '').replace('[none]', ''),
    barcode: r.barcode ?? '',
    ...describeMedia(r.media ?? [], wanted),
    comment: r.disambiguation ?? '',
    thumb: r['release-group'] ? `https://coverartarchive.org/release-group/${r['release-group'].id}/front-250` : null,
  }
}

const asAlbum = (c: Candidate, kind: Kind): Candidate =>
  ({ ...c, kind, format: defaults(kind).format, year: null, country: '', label: '', catalogNumber: '', barcode: '', comment: '', albumOnly: true })

/** Primero las ediciones en el formato pedido; después, una vez cada uno, los álbumes que no lo tienen. */
export function toCandidates(releases: MbRelease[], wanted: Kind): Candidate[] {
  const editions = releases.filter((r) => r.media?.some((m) => isKind(m.format, wanted)))
  const seen = new Set(editions.map((r) => r['release-group']?.id))
  const albums = releases.filter((r) => {
    const group = r['release-group']?.id
    return !seen.has(group) && seen.add(group)
  })
  const isSingle = (r: MbRelease) => Number(r['release-group']?.['primary-type'] === 'Single')
  return [
    ...editions.map((r) => toCandidate(r, wanted)),
    ...albums.toSorted((a, b) => isSingle(a) - isSingle(b)).map((r) => asAlbum(toCandidate(r, wanted), wanted)),
  ]
}

export interface SearchResult {
  candidates: Candidate[]
  /** Texto del que se puede deducir el color cuando la edición no lo dice. */
  hint: string
}

/** Si se pidió un color, las ediciones de ese color van primero. */
export function byColor<T extends { comment: string }>(candidates: T[], hint: string): T[] {
  const wanted = suggestDisc(hint)
  if (!wanted) return candidates
  const score = (c: T) => {
    const disc = suggestDisc(c.comment)
    if (!disc) return 0
    return disc.colors.filter((x) => wanted.colors.includes(x)).length * 2 + Number(disc.pattern === wanted.pattern)
  }
  return candidates.toSorted((a, b) => score(b) - score(a))
}

export async function searchReleases(raw: string, kind: Kind, signal: AbortSignal): Promise<SearchResult> {
  const search = async (query: string) => {
    const r = await mb<{ releases?: MbRelease[] }>(`release?fmt=json&limit=100&query=${encodeURIComponent(query)}`, signal)
    return r?.releases ?? []
  }
  const parsed = parseInput(raw)

  if (parsed.type === 'release') {
    const r = await mb<MbRelease>(`release/${parsed.id}?fmt=json&inc=labels+artist-credits+release-groups+media`, signal)
    return { candidates: r ? [toCandidate(r, kind)] : [], hint: '' }
  }
  if (parsed.type === 'barcode') {
    // el mismo código circula como UPC (12) y como EAN (13, con un cero delante)
    const bare = parsed.code.replace(/^0+/, '')
    const found = await search(`barcode:(${parsed.code} OR ${bare} OR 0${bare})`)
    return { candidates: found.map((r) => toCandidate(r, kind)), hint: '' }
  }
  if (parsed.type === 'discogs') {
    const rel = await mb<{ relations?: { release?: MbRelease }[] }>(`url?fmt=json&inc=release-rels&resource=${encodeURIComponent(parsed.url)}`, signal)
    const id = rel?.relations?.find((r) => r.release)?.release?.id
    if (id) return searchReleases(`https://musicbrainz.org/release/${id}`, kind, signal)
  }
  if (!/[\p{L}\p{N}]/u.test(parsed.text)) return { candidates: [], hint: '' }

  const hasEdition = (found: Candidate[]) => found.some((c) => !c.albumOnly)
  const exact = toCandidates(await search(textQuery(parsed.text, kind)), kind)
  if (hasEdition(exact)) return { candidates: exact, hint: '' }
  // "nevermind nirvana vinilo azul": lo que sobra describe el prensaje, no el título
  const core = stripNoise(parsed.text)
  if (!core || core === parsed.text) return { candidates: exact, hint: '' }
  const loose = toCandidates(await search(textQuery(core, kind)), kind)
  if (exact.length && !hasEdition(loose)) return { candidates: exact, hint: '' }
  return { candidates: byColor(loose, parsed.text), hint: parsed.text }
}

/** Trae la ficha completa y la vuelca sobre un ítem en blanco. */
export async function fetchDetails(c: Candidate, base: WishlistItem, query: string, hint: string, signal: AbortSignal): Promise<WishlistItem> {
  const r = await mb<MbRelease>(`release/${c.id}?fmt=json&inc=recordings+labels+artist-credits+release-groups`, signal)
  if (!r) throw new Error('Esa edición ya no existe en MusicBrainz')
  const full = c.albumOnly ? asAlbum(toCandidate(r, c.kind), c.kind) : toCandidate(r, c.kind)
  const group = r['release-group']
  const page = c.albumOnly && group ? { type: 'release-group', id: group.id } : { type: 'release', id: r.id }
  return {
    ...base,
    kind: full.kind,
    title: full.title,
    artist: full.artist,
    year: yearOf(group?.['first-release-date']) ?? yearOf(r.date),
    pressingYear: full.year,
    country: full.country,
    label: full.label,
    catalogNumber: full.catalogNumber,
    barcode: full.barcode,
    format: full.format,
    // la portada del álbum, no la de la edición: en prensajes de color suele ser una foto de producto
    cover: group ? `https://coverartarchive.org/release-group/${group.id}/front-500` : null,
    tracklist: r.media?.flatMap((m) => m.tracks ?? []).map((t) => t.title).slice(0, 80) ?? [],
    // en un CD el comentario habla de la edición, no del color de la impresión
    disc: (full.kind === 'vinyl' && (suggestDisc(full.comment) ?? suggestDisc(hint))) || defaults(full.kind).disc,
    source: { provider: 'musicbrainz', externalId: page.id, url: `https://musicbrainz.org/${page.type}/${page.id}`, query, fetchedAt: new Date().toISOString() },
  }
}

/** Sin conexión o sin resultados: "Artista - Título" sigue siendo guardable. */
export function fromText(raw: string, base: WishlistItem): WishlistItem {
  const parsed = parseInput(raw)
  if (parsed.type === 'barcode') return { ...base, title: `Código ${parsed.code}`, barcode: parsed.code }
  const text = ('text' in parsed && parsed.text) || raw.trim()
  const [artist, ...title] = text.split(/\s+[-–—]\s+/)
  return { ...base, ...(title.length ? { artist, title: title.join(' - ') } : { title: text }), disc: (base.kind === 'vinyl' && suggestDisc(text)) || base.disc }
}
