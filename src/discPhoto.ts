import { isKind, mb, type MbRelease } from './autofill'
import { findDisc, type Circle } from './circle'
import type { DiscPhoto, WishlistItem } from './types'

interface CaaImage {
  types: string[]
  thumbnails: { 500?: string; large?: string }
}

/** Las fotos de una edición marcadas como "Medium": el disco, no la funda. */
async function mediumPhotos(release: string, signal: AbortSignal): Promise<string[]> {
  const res = await fetch(`https://coverartarchive.org/release/${release}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) })
  if (res.status === 404) return [] // edición sin fotos
  if (!res.ok) throw new Error(`Cover Art Archive: ${res.status}`)
  const { images } = (await res.json()) as { images: CaaImage[] }
  return images
    .filter((i) => i.types.includes('Medium'))
    .flatMap((i) => i.thumbnails[500] ?? i.thumbnails.large ?? [])
    .map((url) => url.replace(/^http:/, 'https:'))
    .slice(0, 4)
}

export async function measure(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) })
  if (!res.ok) return null
  const photo = await createImageBitmap(await res.blob())
  const scale = 160 / Math.max(photo.width, photo.height)
  const canvas = new OffscreenCanvas(Math.round(photo.width * scale), Math.round(photo.height * scale))
  const pen = canvas.getContext('2d')!
  pen.drawImage(photo, 0, 0, canvas.width, canvas.height)
  photo.close()
  return findDisc(pen.getImageData(0, 0, canvas.width, canvas.height))
}

/**
 * La foto real del disco de un ítem, o null si nadie la subió. Sin conexión lanza un error: no es lo mismo que no haber foto.
 * Si su edición no tiene, prueba con otras del mismo álbum y formato. De un vinilo ajeno solo toma la galleta: el color puede ser otro.
 */
export async function findDiscPhoto({ kind, source }: Pick<WishlistItem, 'kind' | 'source'>, signal: AbortSignal): Promise<DiscPhoto | null> {
  if (!source) return null
  const search = async (r: Pick<MbRelease, 'id' | 'disambiguation'>, own: boolean): Promise<DiscPhoto | null> => {
    const picture = /picture dis[ck]/i.test(r.disambiguation ?? '')
    if (picture && !own) return null
    for (const url of await mediumPhotos(r.id, signal)) {
      const found = await measure(url, signal)
      if (!found) continue
      const photo = (circle: Circle, whole: boolean) => ({ url, ...circle, whole })
      if (kind === 'cd') return photo(found.outer, true)
      if (own && (found.label || picture)) return photo(found.outer, true)
      return photo(found.label ?? found.outer, false)
    }
    return null
  }

  let group = source.externalId
  if (!source.url.includes('/release-group/')) {
    const own = await mb<MbRelease>(`release/${source.externalId}?fmt=json&inc=release-groups`, signal)
    const photo = own && (await search(own, true))
    if (photo || !own?.['release-group']) return photo
    group = own['release-group'].id
  }
  const all = await mb<{ releases?: MbRelease[] }>(`release?fmt=json&limit=100&inc=media&release-group=${group}`, signal)
  const others = (all?.releases ?? []).filter((r) =>
    r.id !== source.externalId && (r['cover-art-archive']?.count ?? 0) > 1 && r.media?.length && r.media.every((m) => isKind(m.format, kind)))
  for (const r of others.slice(0, 8)) {
    const photo = await search(r, false)
    if (photo) return photo
  }
  return null
}
