import { useEffect, useRef, useState, type FormEvent } from 'react'
import { fetchDetails, fromText, searchReleases, suggestDisc, type Candidate, type SearchResult } from '../autofill'
import { blankItem } from '../model'
import type { Kind, Tier, WishlistItem } from '../types'
import { Disc } from './Disc'
import { ItemForm } from './ItemForm'
import { KindPicker } from './KindPicker'

type State =
  | { step: 'idle' }
  | { step: 'searching' }
  | { step: 'choose'; result: SearchResult; loading: string | null }
  | { step: 'none' }
  | { step: 'failed' }
  | { step: 'form'; draft: WishlistItem }

export function AddFlow({ tiers, knownTags, onSave, onCancel }: {
  tiers: Tier[]
  knownTags: string[]
  onSave: (item: WishlistItem) => void
  onCancel: () => void
}) {
  const [query, setQuery] = useState('')
  const [state, setState] = useState<State>({ step: 'idle' })
  const [kind, setKind] = useState<Kind>('vinyl')
  const blank = blankItem(tiers.at(-1)!.id, kind)
  const request = useRef<AbortController>(null)
  useEffect(() => () => request.current?.abort(), [])

  /** Cada petición cancela la anterior; una cancelada nunca toca el estado. */
  const run = async (work: (signal: AbortSignal) => Promise<void>) => {
    request.current?.abort()
    const { signal } = (request.current = new AbortController())
    try {
      await work(signal)
    } catch {
      if (!signal.aborted) setState({ step: 'failed' })
    }
  }

  const choose = (c: Candidate, result: SearchResult) =>
    run(async (signal) => {
      setState({ step: 'choose', result, loading: c.id })
      const draft = await fetchDetails(c, blank, query.trim(), result.hint, signal)
      if (!signal.aborted) setState({ step: 'form', draft })
    })

  const search = (kind: Kind) => {
    if (!query.trim()) return
    run(async (signal) => {
      setState({ step: 'searching' })
      const result = await searchReleases(query, kind, signal)
      if (signal.aborted) return
      if (result.candidates.length === 1 && !result.candidates[0].albumOnly) return choose(result.candidates[0], result)
      setState(result.candidates.length ? { step: 'choose', result, loading: null } : { step: 'none' })
    })
  }

  if (state.step === 'form') return <ItemForm initial={state.draft} tiers={tiers} knownTags={knownTags} onSave={onSave} onCancel={onCancel} />

  const byHand = () => {
    request.current?.abort()
    setState({ step: 'form', draft: query.trim() ? fromText(query, blank) : blank })
  }
  const fallback = (
    <div className="actions">
      <button type="button" className="primary" onClick={() => onSave(fromText(query, blank))}>Guardar así y completar después</button>
      <button type="button" onClick={byHand}>Completar a mano</button>
      {state.step === 'failed' && <button type="button" onClick={() => search(kind)}>Reintentar</button>}
    </div>
  )

  return (
    <div className="add">
      <h2>Agregar un disco</h2>
      {/* con una búsqueda ya hecha, cambiar de formato la repite */}
      <KindPicker value={kind} onChange={(k) => { setKind(k); if (state.step !== 'idle') search(k) }} />
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); search(kind) }} className="ask">
        <input autoFocus type="text" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Qué disco buscas" aria-describedby="ayuda-buscar" placeholder="Slowdive Souvlaki" maxLength={300} />
        <button type="submit" className="primary" disabled={!query.trim() || state.step === 'searching'}>Buscar</button>
      </form>
      <p id="ayuda-buscar" className="hint">Título y artista, enlace de Discogs o MusicBrainz, número de catálogo o código de barras.</p>

      <div aria-live="polite">
        {state.step === 'idle' && <button type="button" className="link" onClick={byHand}>Prefiero completarlo a mano</button>}
        {state.step === 'searching' && (
          <>
            <p className="sr">Buscando ediciones</p>
            <ul className="candidates" aria-hidden="true">{[0, 1, 2, 3].map((n) => <li key={n} className="ghost" />)}</ul>
          </>
        )}
        {state.step === 'none' && <div className="fallback"><p><strong>No encontré ese {kind === 'cd' ? 'CD' : 'vinilo'}.</strong> Prueba con menos palabras o guárdalo con lo que escribiste.</p>{fallback}</div>}
        {state.step === 'failed' && <div className="fallback"><p><strong>MusicBrainz no responde ahora.</strong> Puedes guardar el disco igual y completarlo luego.</p>{fallback}</div>}
        {state.step === 'choose' && (
          <>
            <p className="count">{state.result.candidates.length === 1 ? 'Hay un resultado.' : `Hay ${state.result.candidates.length} resultados. ¿Cuál buscas?`}</p>
            <ul className="candidates">
              {state.result.candidates.map((c) => {
                const disc = c.kind === 'vinyl' && suggestDisc(c.comment)
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => choose(c, state.result)} disabled={state.loading !== null} aria-busy={state.loading === c.id}>
                      <span className="thumb">{c.thumb && <img src={c.thumb} alt="" loading="lazy" onError={(e) => (e.currentTarget.hidden = true)} />}</span>
                      <span className="what">
                        <strong>{c.title}</strong>
                        <span>{c.artist}</span>
                        <span className="facts">{c.albumOnly
                          ? `Sin ${c.kind === 'cd' ? 'CD' : 'vinilo'} en MusicBrainz: trae solo los datos del álbum`
                          : [c.year ?? 'Sin fecha', c.country, c.label, c.catalogNumber, c.format].filter(Boolean).join(' · ')}</span>
                        {c.comment && <em>{c.comment}</em>}
                      </span>
                      {disc && <Disc disc={disc} title="" artist="" seed={c.id} />}
                    </button>
                  </li>
                )
              })}
            </ul>
            <button type="button" className="link" onClick={byHand}>Ninguna: completar a mano</button>
          </>
        )}
      </div>
    </div>
  )
}
