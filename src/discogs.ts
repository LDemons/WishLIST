import { useEffect, useState } from 'react'
import type { findDisc } from './circle'
import { measure } from './discPhoto'
import type { DiscPhoto, Kind, WishlistItem } from './types'
import { OWNER } from './useWishlist'

interface Found {
  photo: DiscPhoto
  /** Página de la edición en Discogs. */
  page: string
  /** Cómo describe Discogs el disco: "Green Translucent". */
  look: string
}

interface Release {
  uri: string
  formats?: { name: string; text?: string }[]
  images?: { uri: string }[]
}

/** Pasa por el servidor local (vite.config.ts), que pone la clave: aquí nunca llega. */
async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const res = await fetch(`./discogs/${path}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) })
  if (!res.ok) throw new Error(`Discogs: ${res.status}`)
  return res.json()
}

/**
 * Discogs no dice qué muestra cada foto, así que se exige más que en Cover Art Archive: borde nítido y que llene la foto.
 * Umbrales medidos con 85 fotos reales. `exact`: es la edición buscada, así que vale el color del disco y no solo la galleta.
 */
export function bestPhoto(photos: { url: string; found: ReturnType<typeof findDisc> }[], kind: Kind, exact: boolean): DiscPhoto | null {
  const discs = photos.flatMap(({ url, found }) => (found && found.score >= 100 && found.fill >= 0.4 ? [{ url, ...found }] : []))
  const [best] = discs.toSorted((a, b) => Number(!!b.label) - Number(!!a.label) || b.score - a.score)
  if (!best) return null
  const whole = kind === 'cd' || (!!best.label && exact)
  return { url: best.url, ...((!whole && best.label) || best.outer), whole }
}

async function find({ kind, title, artist, barcode, catalogNumber }: WishlistItem, signal: AbortSignal): Promise<Found | null> {
  const search = async (by: Record<string, string>) =>
    (await get<{ results: { id: number; catno?: string }[] }>(`database/search?${new URLSearchParams({ type: 'release', format: kind === 'cd' ? 'CD' : 'Vinyl', ...by })}`, signal)).results
  let results = barcode ? await search({ barcode }) : []
  const exact = results.length > 0
  if (!exact) results = await search({ artist, release_title: title.split(' / ')[0] })
  // un código de barras puede repetirse en cajas con otros álbumes
  const same = results.filter((r) => catalogNumber && r.catno?.includes(catalogNumber))
  for (const { id } of (same.length ? same : results).slice(0, 4)) {
    const release = await get<Release>(`releases/${id}`, signal)
    const urls = (release.images ?? []).slice(0, 14).map((i) => `./discogs/image?url=${encodeURIComponent(i.uri)}`)
    const photo = bestPhoto(await Promise.all(urls.map(async (url) => ({ url, found: await measure(url, signal) }))), kind, exact)
    if (photo) return { photo, page: release.uri, look: (exact && release.formats?.find((f) => f.name === 'Vinyl')?.text) || '' }
  }
  return null
}

const FRESH = 6 * 60 * 60 * 1000
const seen = new Map<string, { at: number; found: Found | null }>()

/**
 * La foto de Discogs de un disco que no tiene otra, solo en `npm run dev`.
 * No se guarda en lista.json: sus reglas prohíben mostrarla con más de 6 horas, y la página publicada es fija.
 */
export function useDiscogs(item: WishlistItem): Found | null {
  const wanted = OWNER && item.discPhoto === null && !item.drawn
  const key = [item.id, item.kind, item.title, item.artist, item.barcode, item.catalogNumber].join('|')
  const [found, setFound] = useState<Found | null>(null)
  useEffect(() => {
    setFound(null)
    if (!wanted) return
    const known = seen.get(key)
    if (known && Date.now() - known.at < FRESH) return setFound(known.found)
    const control = new AbortController()
    find(item, control.signal).then(
      (found) => {
        seen.set(key, { at: Date.now(), found })
        if (!control.signal.aborted) setFound(found)
      },
      (e) => control.signal.aborted || console.warn(e),
    )
    return () => control.abort()
  }, [key, wanted])
  return found
}
