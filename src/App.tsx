import { AnimatePresence } from 'motion/react'
import { useCallback, useRef, useState } from 'react'
import { AddFlow } from './components/AddFlow'
import { Collection } from './components/Collection'
import { Detail } from './components/Detail'
import { FilterBar } from './components/FilterBar'
import { ItemForm } from './components/ItemForm'
import { Modal } from './components/Modal'
import { TagEditor, TagStyles } from './components/Tag'
import { TierBoard } from './components/TierBoard'
import { filterItems, NO_FILTERS, renameTag } from './model'
import type { Status, Tier, WishlistItem } from './types'
import { OWNER, useWishlist } from './useWishlist'

type Dialog = { type: 'add' } | { type: 'detail' | 'edit'; id: string }

const DONE: { [S in Status]: string } = { wanted: 'vuelve a la lista de buscados', acquired: 'pasa a Conseguidos', archived: 'queda archivado' }

export function App() {
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  const say = useCallback((text: string) => {
    setMessage(text)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMessage(''), 6000)
  }, [])
  const { data, failed, unsaved, retry, update, setItems } = useWishlist()
  const [view, setView] = useState<'tiers' | 'grid'>('tiers')
  const [filters, setFilters] = useState(NO_FILTERS)
  const [editing, setEditing] = useState(false)
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const returnTo = useRef<string | null>(null)

  if (failed) {
    return (
      <main className="notice">
        <h1>No se pudo abrir la lista</h1>
        <p>{OWNER ? 'El archivo lista.json falta o tiene algo mal escrito. La terminal y la consola dicen qué pasó.' : 'Recarga la página en un momento.'}</p>
      </main>
    )
  }
  if (!data) return <main className="notice"><p>Abriendo la lista…</p></main>

  const { tiers } = data
  const items = filterItems(data.items, filters)
  const filtering = filters !== NO_FILTERS && JSON.stringify({ ...filters, status: 'wanted' }) !== JSON.stringify(NO_FILTERS)
  const arranging = OWNER && editing && view === 'tiers'
  const knownTags = [...new Set(data.items.flatMap((i) => i.tags))]
  const current = dialog && 'id' in dialog ? data.items.find((i) => i.id === dialog.id) : undefined

  // el orden en pantalla: nivel por nivel, con los filtros puestos
  const shown = tiers.flatMap((t) => items.filter((i) => i.tierId === t.id))
  const at = shown.findIndex((i) => i.id === current?.id)
  const near = at >= 0 && shown.length > 1 ? { prev: shown.at(at - 1)!, next: shown[(at + 1) % shown.length], onTurn: (id: string) => open({ type: 'detail', id }) } : undefined

  const open = (d: Dialog) => {
    if ('id' in d) returnTo.current = d.id
    setDialog(d)
  }
  const close = () => setDialog(null)
  const save = (item: WishlistItem) => {
    const isNew = !data.items.some((i) => i.id === item.id)
    setItems((all) => (isNew ? [...all, item] : all.map((i) => (i.id === item.id ? item : i))))
    if (isNew) setFilters(NO_FILTERS) // que el disco nuevo no quede escondido tras un filtro
    returnTo.current = item.id
    close()
    say(`${item.title} ${isNew ? `entra en el nivel ${tiers.find((t) => t.id === item.tierId)!.name}` : 'actualizado'}.`)
  }
  const removeTier = (tier: Tier) => {
    const heir = tiers.find((t) => t.id !== tier.id)!
    const moved = data.items.filter((i) => i.tierId === tier.id).length
    update((d) => ({ ...d, tiers: d.tiers.filter((t) => t.id !== tier.id), items: d.items.map((i) => (i.tierId === tier.id ? { ...i, tierId: heir.id } : i)) }))
    if (filters.tierId === tier.id) setFilters({ ...filters, tierId: '' })
    say(`Nivel ${tier.name} quitado.${moved ? ` Sus discos (${moved}) pasan a ${heir.name}.` : ''}`)
  }
  const rename = (from: string, to: string) => {
    update((d) => renameTag(d, from, to))
    setFilters((f) => ({ ...f, tags: [...new Set(f.tags.map((t) => (t === from ? to : t)))] }))
    say(knownTags.includes(to) ? `${from} se junta con ${to}.` : `${from} ahora se llama ${to}.`)
  }
  // el foco vuelve al disco del que salió la ficha
  const refocus = () => {
    if (document.activeElement !== document.body) return
    const target = returnTo.current && document.querySelector<HTMLElement>(`main [data-id="${CSS.escape(returnTo.current)}"]`)
    ;(target || document.querySelector<HTMLElement>('main button'))?.focus({ preventScroll: true })
    returnTo.current = null
  }

  return (
    <TagStyles value={data}>
    <main>
      <header className="top">
        {OWNER && editing ? (
          <input className="title" value={data.title} maxLength={80} aria-label="Título de la lista" onChange={(e) => update((d) => ({ ...d, title: e.target.value }))} />
        ) : (
          <h1 className="title">{data.title || 'Mi lista'}</h1>
        )}
        <nav className="bar" aria-label="Vista y acciones">
          <div className="segment" role="group" aria-label="Vista">
            <button type="button" aria-pressed={view === 'tiers'} onClick={() => setView('tiers')}>Tierlist</button>
            <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>Colección</button>
          </div>
          {OWNER && (
            <>
              <button type="button" aria-pressed={editing} onClick={() => { setEditing(!editing); if (!editing) setView('tiers') }}>{editing ? 'Listo' : 'Editar lista'}</button>
              <button type="button" className="primary" onClick={() => open({ type: 'add' })}>Agregar disco</button>
            </>
          )}
        </nav>
      </header>

      {unsaved && (
        <p className="unsaved" role="alert">
          Hay cambios sin guardar. Revisa que <code>npm run dev</code> siga abierto y no cierres esta pestaña.
          <button type="button" className="link" onClick={retry}>Reintentar</button>
        </p>
      )}

      {OWNER && data.sample && (
        <p className="sample">
          La lista trae seis discos de ejemplo.
          <button type="button" className="link" onClick={() => { update((d) => ({ ...d, sample: false, items: d.items.filter((i) => !i.id.startsWith('ejemplo-')) })); setFilters(NO_FILTERS) }}>Quitar los ejemplos</button>
          <button type="button" className="link" onClick={() => update((d) => ({ ...d, sample: false }))}>Conservarlos</button>
        </p>
      )}

      {data.items.length > 0 && <FilterBar items={data.items} tiers={tiers} filters={filters} owner={OWNER} onChange={setFilters} />}

      {arranging && knownTags.length > 0 && (
        <TagEditor
          tags={knownTags} onRename={rename}
          onColor={(tag, color) => update((d) => ({ ...d, tagColors: { ...d.tagColors, [tag]: color } }))}
          onEffect={(tag, effect) => update((d) => {
            const { [tag]: _, ...others } = d.tagEffects ?? {}
            return { ...d, tagEffects: effect ? { ...others, [tag]: effect } : others }
          })}
        />
      )}

      {!items.length && !arranging ? (
        <section className="empty">
          <div className="empty-disc" aria-hidden="true" />
          {filtering ? (
            <><h2>Ningún disco coincide</h2><button type="button" onClick={() => setFilters({ ...NO_FILTERS, status: filters.status })}>Quitar filtros</button></>
          ) : filters.status !== 'wanted' ? (
            <><h2>{filters.status === 'acquired' ? 'Todavía no hay discos conseguidos' : 'No hay discos archivados'}</h2><button type="button" onClick={() => setFilters(NO_FILTERS)}>Ver los que busco</button></>
          ) : (
            <><h2>La batea está vacía</h2>{OWNER && <><p>Escribe un título y un artista: la ficha se completa sola.</p><button type="button" className="primary" onClick={() => open({ type: 'add' })}>Agregar el primer disco</button></>}</>
          )}
        </section>
      ) : view === 'tiers' ? (
        <TierBoard
          tiers={tiers} items={items} hideEmpty={filtering} movable={OWNER} editing={arranging} say={say}
          onOpen={(id) => open({ type: 'detail', id })} onItems={setItems}
          onTiers={(fn) => update((d) => ({ ...d, tiers: fn(d.tiers) }))} onRemoveTier={removeTier}
        />
      ) : (
        <Collection items={items} tiers={tiers} onOpen={(id) => open({ type: 'detail', id })} />
      )}

      {arranging && (
        <button type="button" className="add-tier" onClick={() => update((d) => ({ ...d, tiers: [...d.tiers, { id: crypto.randomUUID(), name: 'Nuevo', note: '', color: '#8a5a9e' }] }))}>Agregar nivel</button>
      )}

      <AnimatePresence onExitComplete={() => !dialog && refocus()}>
        {dialog?.type === 'add' && (
          <Modal key="add" label="Agregar un disco" className="editor" onClose={close} closeOnScrim={false}>
            <AddFlow tiers={tiers} knownTags={knownTags} onSave={save} onCancel={close} />
          </Modal>
        )}
        {dialog?.type === 'edit' && current && (
          <Modal key="edit" label={`Editar ${current.title}`} className="editor" onClose={close} closeOnScrim={false}>
            <ItemForm initial={current} tiers={tiers} knownTags={knownTags} onSave={save} onCancel={close} />
          </Modal>
        )}
        {dialog?.type === 'detail' && current && (
          <Detail
            key="detail" item={current} tier={tiers.find((t) => t.id === current.tierId)!} onClose={close} near={near}
            owner={OWNER ? {
              onEdit: () => open({ type: 'edit', id: current.id }),
              onStatus: (status) => { setItems((all) => all.map((i) => (i.id === current.id ? { ...i, status } : i))); close(); say(`${current.title} ${DONE[status]}.`) },
              onDelete: () => { setItems((all) => all.filter((i) => i.id !== current.id)); close(); say(`${current.title} eliminado.`) },
            } : undefined}
          />
        )}
      </AnimatePresence>

      <p className="status" role="status" data-on={message ? '' : undefined}>{message}</p>
    </main>
    </TagStyles>
  )
}
