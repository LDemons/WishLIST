import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { findAlbum, matchTracks, type Album } from '../deezer'
import type { WishlistItem } from '../types'

const clock = (s: number) => `0:${String(Math.floor(s)).padStart(2, '0')}`
const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 20 20" aria-hidden="true"><path d={d} /></svg>

/** Reproductor de fragmentos y lista de canciones, que `children` ubica en la ficha. Mientras suena, el disco de la ficha gira (`.playing` en styles.css). */
export function Preview({ item, children }: { item: WishlistItem; children: (player: ReactNode, songs: ReactNode) => ReactNode }) {
  const [album, setAlbum] = useState<Album | null>() // undefined = buscando
  const [attempt, setAttempt] = useState(0)
  const [now, setNow] = useState(0)
  const [time, setTime] = useState(0)
  const [on, setOn] = useState(false)
  const ref = useRef<HTMLAudioElement>(null)

  useEffect(() => {
    let gone = false
    setAlbum(undefined)
    setNow(0)
    setTime(0)
    ref.current?.removeAttribute('src')
    findAlbum(item).then((found) => gone || setAlbum(found))
    return () => void (gone = true)
  }, [item.artist, item.title, item.barcode, attempt])

  const matches = useMemo(() => matchTracks(item.tracklist, album?.tracks.map((t) => t.title) ?? []), [item.tracklist, album])
  const tracks = album?.tracks ?? []
  const load = (i: number) => {
    ref.current!.src = tracks[i].preview
    setNow(i)
    setTime(0)
  }
  const play = (i: number) => {
    if (i !== now || !ref.current!.src) load(i)
    ref.current!.play().catch(() => {}) // si el enlace falla, avisa onError
  }
  const length = ref.current?.duration || 30

  const toggle = (i: number) => (on && i === now ? ref.current!.pause() : play(i))

  const songs = item.tracklist.length > 0 && (
    <>
      <h3>Canciones</h3>
      <ol className="tracks">
        {item.tracklist.map((t, i) => (
          <li key={i}>{matches[i] < 0 ? t : <button type="button" aria-current={on && matches[i] === now} className={on && matches[i] === now ? 'sounding' : undefined} onClick={() => toggle(matches[i])}>{t}</button>}</li>
        ))}
      </ol>
    </>
  )
  const player = album === null ? <p className="source">Sin vista previa para este disco.</p> : (
    <div className={on ? 'player playing' : 'player'} role="group" aria-label="Vista previa">
      <div className="actions">
        <button type="button" aria-label="Canción anterior" disabled={now === 0} onClick={() => play(now - 1)}><Icon d="M15 4v12L7 10zM5 4v12" /></button>
        <button type="button" className="primary" aria-label={on ? 'Pausar' : 'Escuchar'} disabled={!album} onClick={() => toggle(now)}><Icon d={on ? 'M7 4v12M13 4v12' : 'M6 4v12l10-6z'} /></button>
        <button type="button" aria-label="Canción siguiente" disabled={now + 1 >= tracks.length} onClick={() => play(now + 1)}><Icon d="M5 4v12l8-6zM15 4v12" /></button>
        <select aria-label="Canción" disabled={!album} value={now} onChange={(e) => play(Number(e.target.value))}>
          {album ? tracks.map((t, i) => <option key={i} value={i}>{t.title}</option>) : <option value={0}>Buscando…</option>}
        </select>
      </div>
      <div className="progress">
        <input type="range" aria-label="Avance" aria-valuetext={clock(time)} min={0} max={length} step={0.1} value={time} disabled={!album} onChange={(e) => setTime((ref.current!.currentTime = Number(e.target.value)))} />
        <span>{clock(time)} / {clock(length)}</span>
        {album && <a href={album.link} target="_blank" rel="noreferrer">Deezer</a>}
      </div>
      {/* un enlace vencido se arregla pidiendo otros */}
      <audio ref={ref} onPlay={() => setOn(true)} onPause={() => setOn(false)} onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onEnded={() => (now + 1 < tracks.length ? play(now + 1) : load(0))} onError={() => (setOn(false), setAttempt((n) => n + 1))} />
    </div>
  )
  return children(player, songs)
}
