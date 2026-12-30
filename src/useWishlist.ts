import { useCallback, useEffect, useRef, useState } from 'react'
import { findDiscPhoto } from './discPhoto'
import { parseWishlist } from './model'
import type { Wishlist, WishlistItem } from './types'

/** Solo se edita con `npm run dev`; el sitio publicado es siempre de lectura. */
export const OWNER = import.meta.env.DEV
const PATH = './lista.json'

async function read(): Promise<Wishlist> {
  const res = await fetch(PATH, { cache: 'no-cache' })
  if (!res.ok) throw new Error(`lista.json: ${res.status}`)
  const raw = await res.json()
  const list = parseWishlist(raw)
  // si el archivo se tocó a mano y algo no se entiende, no abrir para editar: guardar borraría esa parte
  if (!list || (OWNER && list.items.length !== raw.items?.length)) throw new Error('lista.json tiene datos que no se entienden')
  return list
}

export function useWishlist() {
  const [data, setData] = useState<Wishlist | null>(null)
  const [failed, setFailed] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const latest = useRef(data)
  latest.current = data
  const synced = useRef<Wishlist | null>(null) // lo último que se sabe que está en el archivo
  const queue = useRef(Promise.resolve())

  const load = useCallback(async () => {
    const before = latest.current
    if (before !== synced.current) return
    try {
      const found = await read()
      if (latest.current !== before || JSON.stringify(found) === JSON.stringify(before)) return
      synced.current = found
      setData(found)
    } catch (e) {
      console.error(e)
      if (!before) setFailed(true)
    }
  }, [])

  const write = useCallback(() => {
    // de a una: dos escrituras cruzadas podrían dejar la versión vieja
    queue.current = queue.current.then(async () => {
      const next = latest.current
      if (!next || next === synced.current) return
      try {
        const res = await fetch(PATH, { method: 'PUT', body: JSON.stringify(next, null, 2) })
        if (res.status !== 204) throw new Error(String(res.status)) // un 200 sería otro servidor respondiendo cualquier cosa
        synced.current = next
        setUnsaved(false)
      } catch {
        setUnsaved(true)
      }
    })
  }, [])

  useEffect(() => {
    load()
    if (!OWNER) return
    // adoptar enseguida lo que se cambie en otra pestaña o a mano; al volver a esta, por si se perdió el aviso
    import.meta.hot?.on('lista', load)
    window.addEventListener('focus', load)
    return () => {
      import.meta.hot?.off('lista', load)
      window.removeEventListener('focus', load)
    }
  }, [load])

  useEffect(() => {
    if (OWNER) write()
  }, [data, write])

  useEffect(() => {
    if (!unsaved) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const update = (fn: (w: Wishlist) => Wishlist) => setData((d) => d && fn(d))
  const setItems = (fn: (items: WishlistItem[]) => WishlistItem[]) => update((d) => ({ ...d, items: fn(d.items) }))

  // busca de a una las fotos de disco que faltan; las que fallan se reintentan al volver a abrir la página
  const [skipped, setSkipped] = useState<string[]>([])
  const keyOf = (i: WishlistItem) => `${i.id} ${i.kind} ${i.source?.url}`
  const pending = OWNER ? data?.items.find((i) => i.source && i.discPhoto === undefined && !skipped.includes(keyOf(i))) : undefined
  const key = pending && keyOf(pending)
  useEffect(() => {
    if (!pending || !key) return
    const control = new AbortController()
    findDiscPhoto(pending, control.signal)
      .then(async (discPhoto) => {
        await load() // esta pestaña puede llevar rato atrás: no guardar encima de lo cambiado en otra
        if (!control.signal.aborted) setItems((all) => all.map((i) => (keyOf(i) === key && i.discPhoto === undefined ? { ...i, discPhoto } : i)))
      })
      .catch(() => control.signal.aborted || setSkipped((s) => [...s, key]))
    return () => control.abort()
  }, [key])

  return { data, failed, unsaved, retry: write, update, setItems }
}
