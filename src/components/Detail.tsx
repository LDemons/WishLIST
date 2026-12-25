import { motion } from 'motion/react'
import { useState, type CSSProperties } from 'react'
import { useDiscogs } from '../discogs'
import { inkOn } from '../model'
import { FADE, FLIGHT } from '../motion'
import type { Status, Tier, WishlistItem } from '../types'
import { Modal } from './Modal'
import { Record } from './Record'
import { Tag } from './Tag'

interface Props {
  item: WishlistItem
  tier: Tier
  /** Sin esto, la ficha es de solo lectura. */
  owner?: { onEdit: () => void; onStatus: (s: Status) => void; onDelete: () => void }
  onClose: () => void
}

export function Detail({ item, tier, owner, onClose }: Props) {
  const discogs = useDiscogs(item)
  const [confirming, setConfirming] = useState(false)
  const pressing = [item.pressingYear, item.country].filter(Boolean).join(', ')
  const facts = [
    ['Año', item.year], ['Esta edición', pressing], ['Sello', item.label],
    ['Catálogo', item.catalogNumber], ['Formato', item.format], ['Código', item.barcode],
  ].filter(([, v]) => v)

  return (
    <Modal label={`${item.title}, ${item.artist}`} className="detail" onClose={onClose}>
      <motion.div className="stage" style={{ '--tier': tier.color, '--on-tier': inkOn(tier.color) } as CSSProperties} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE}>
        <span className="stage-tier">{tier.name}</span>
      </motion.div>
      <div className="stage-record"><Record item={discogs ? { ...item, discPhoto: discogs.photo } : item} pulled /></div>
      <motion.div className="info" initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, transition: FADE }} transition={{ ...FLIGHT, delay: 0.08 }}>
        <h2>{item.title}</h2>
        <p className="artist">{item.artist}</p>
        {item.tags.length > 0 && <div className="tags">{item.tags.map((t) => <Tag key={t} tag={t} />)}</div>}
        {item.notes.why && <div className="note"><h3>Por qué lo quiero</h3><p>{item.notes.why}</p></div>}
        {item.notes.avoid && <div className="note avoid"><h3>Qué evitar</h3><p>{item.notes.avoid}</p></div>}
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        {item.tracklist.length > 0 && <><h3>Canciones</h3><ol className="tracks">{item.tracklist.map((t, i) => <li key={i}>{t}</li>)}</ol></>}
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
    </Modal>
  )
}
