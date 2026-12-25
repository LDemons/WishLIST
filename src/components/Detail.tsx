import { motion } from 'motion/react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { coverColor, useCoverColor } from '../coverColor'
import { useDiscogs } from '../discogs'
import { inkOn } from '../model'
import { FADE, FLIGHT } from '../motion'
import type { Status, Tier, WishlistItem } from '../types'
import { Modal } from './Modal'
import { Preview } from './Preview'
import { Record } from './Record'
import { Tag } from './Tag'

interface Props {
  item: WishlistItem
  tier: Tier
  /** Sin esto, la ficha es de solo lectura. */
  owner?: { onEdit: () => void; onStatus: (s: Status) => void; onDelete: () => void }
  onClose: () => void
  /** Los discos de al lado. Sin esto no hay flechas. */
  near?: { prev: WishlistItem; next: WishlistItem; onTurn: (id: string) => void }
}

export function Detail({ item, tier, owner, onClose, near }: Props) {
  const discogs = useDiscogs(item)
  const color = useCoverColor(item.cover) ?? tier.color
  const colors = { '--stage': color, '--on-stage': inkOn(color) } as CSSProperties
  const [confirming, setConfirming] = useState(false)
  const info = useRef<HTMLDivElement>(null)
  useEffect(() => {
    info.current!.scrollTop = 0
    setConfirming(false) // confirmar el borrado de un disco no vale para el siguiente
    for (const i of [near?.next, near?.prev]) if (i?.cover) coverColor(i.cover) // listo para cuando se pase a él
  }, [item.id])
  const pressing = [item.pressingYear, item.country].filter(Boolean).join(', ')
  const facts = [
    ['Año', item.year], ['Esta edición', pressing], ['Sello', item.label],
    ['Catálogo', item.catalogNumber], ['Formato', item.format], ['Código', item.barcode],
  ].filter(([, v]) => v)

  return (
    <Modal label={`${item.title}, ${item.artist}`} className="detail" onClose={onClose}>
      <motion.div className="stage" style={colors} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE}>
        <span className="stage-tier">{tier.name}</span>
      </motion.div>
      <div className="stage-record"><Record key={item.id} item={discogs ? { ...item, discPhoto: discogs.photo } : item} pulled /></div>
      {near && (
        <motion.div className="turn" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE}>
          <button type="button" aria-label={`Disco anterior: ${near.prev.title}`} onClick={() => near.onTurn(near.prev.id)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6" /></svg></button>
          <button type="button" aria-label={`Disco siguiente: ${near.next.title}`} onClick={() => near.onTurn(near.next.id)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6" /></svg></button>
        </motion.div>
      )}
      <motion.div ref={info} className="info" style={colors} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: FADE }} transition={{ ...FLIGHT, delay: 0.08 }}>
        <motion.div key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={FADE}>
          <h2>{item.title}</h2>
          <p className="artist">{item.artist}</p>
          {item.tags.length > 0 && <div className="tags">{item.tags.map((t) => <Tag key={t} tag={t} />)}</div>}
          <Preview key={item.id} item={item}>
            {(player, songs) => (
              <>
                {player}
                {item.notes.why && <div className="note"><h3>Por qué lo quiero</h3><p>{item.notes.why}</p></div>}
                {item.notes.avoid && <div className="note avoid"><h3>Qué evitar</h3><p>{item.notes.avoid}</p></div>}
                <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                {songs}
              </>
            )}
          </Preview>
          {discogs && <p className="source">{discogs.look && `Disco: ${discogs.look}. `}Foto solo para ti: <a href={discogs.page} target="_blank" rel="noreferrer">Data provided by Discogs</a></p>}
          {item.source && <p className="source"><a href={item.source.url} target="_blank" rel="noreferrer">Ver en MusicBrainz</a></p>}
          {owner && (
            <div className="actions">
              <button type="button" className="primary" onClick={() => owner.onStatus(item.status === 'wanted' ? 'acquired' : 'wanted')}>{item.status === 'wanted' ? 'Ya lo conseguí' : 'Volver a buscarlo'}</button>
              <button type="button" onClick={owner.onEdit}>Editar</button>
              {item.status !== 'archived' && <button type="button" onClick={() => owner.onStatus('archived')}>Archivar</button>}
              <button type="button" className="danger" onBlur={() => setConfirming(false)} onClick={() => (confirming ? owner.onDelete() : setConfirming(true))}>{confirming ? 'Confirmar: eliminar' : 'Eliminar'}</button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </Modal>
  )
}
