import { fold } from './model'
import type { WishlistItem } from './types'

interface Found {
  id: number
  link: string
  title: string
  nb_tracks: number
  artist: { name: string }
}

export interface Album {
  link: string
  /** Fragmentos de 30 s. Sus enlaces vencen a los 15 minutos: se piden al abrir la ficha y no se guardan. */
  tracks: { title: string; preview: string }[]
}

let calls = 0

/** Deezer no abre CORS: su forma de consultarlo desde una página es JSONP. null = no existe o no contesta. */
function get<T>(path: string): Promise<T | null> {
  return new Promise((resolve) => {
    const name = `deezer${calls++}`
    const script = document.createElement('script')
    const done = (body: (T & { error?: unknown }) | null) => {
      script.remove()
      delete (window as never as Record<string, unknown>)[name]
      resolve(body && !body.error ? body : null)
    }
    Object.assign(window, { [name]: done })
    script.onerror = () => done(null)
    script.src = `https://api.deezer.com/${path}${path.includes('?') ? '&' : '?'}output=jsonp&callback=${name}`
    document.head.append(script)
  })
}

const words = (s: string) => (fold(s).match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')

/** "Romaji / Inglés" se busca entero y por partes; "D o n’ t   L a u g h", con las letras juntas. */
export const namesOf = (title: string) =>
  [...new Set([title, ...title.split(' / ')])].map((t) => (/\s{2,}/.test(t) ? t.split(/\s{2,}/).map((w) => w.replace(/\s/g, '')).join(' ') : t))

/** Del mismo artista, el título exacto (el álbum antes que su single) o uno que lo alargue: "UNDERTALE Soundtrack". */
export function pickAlbum<T extends Omit<Found, 'id' | 'link'>>(found: T[], artist: string, title: string): T | undefined {
  const name = words(title)
  if (!name) return
  const own = found.filter((a) => words(a.artist.name) === words(artist))
  return own.filter((a) => words(a.title) === name).toSorted((a, b) => b.nb_tracks - a.nb_tracks)[0] ?? own.find((a) => words(a.title).startsWith(`${name} `))
}

/** Qué canción de Deezer es cada una de la lista: por nombre y, si los dos discos traen las mismas, por posición. -1 = ninguna. */
export function matchTracks(tracklist: string[], titles: string[]): number[] {
  const found = titles.map(words)
  const byName = tracklist.map((t) => {
    const names = namesOf(t).map(words).filter(Boolean)
    const exact = found.findIndex((f) => names.includes(f))
    return exact >= 0 ? exact : found.findIndex((f) => names.some((n) => f.startsWith(`${n} `)))
  })
  return byName.map((k, i) => (k < 0 && tracklist.length === titles.length && !byName.includes(i) ? i : k))
}

export async function findAlbum({ artist, title, barcode }: WishlistItem): Promise<Album | null> {
  let album: Pick<Found, 'id' | 'link'> | null | undefined = barcode ? await get<Found>(`album/upc:${encodeURIComponent(barcode)}`) : null
  for (const name of album ? [] : namesOf(title)) {
    const found = await get<{ data: Found[] }>(`search/album?limit=25&q=${encodeURIComponent(`${artist} ${name}`)}`)
    album = pickAlbum(found?.data ?? [], artist, name)
    if (album) break
  }
  if (!album) return null
  // la ficha del álbum también trae canciones, pero solo 25
  const list = await get<{ data: Album['tracks'] }>(`album/${album.id}/tracks?limit=200`)
  const tracks = list?.data.filter((t) => t.preview) ?? []
  return tracks.length ? { link: album.link, tracks } : null
}
