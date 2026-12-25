import type { KeyboardEvent } from 'react'
import type { WishlistItem } from '../types'
import { Record } from './Record'
import { Tag } from './Tag'

export function Tile({ item, onOpen, onKeyDown }: { item: WishlistItem; onOpen: () => void; onKeyDown?: (e: KeyboardEvent) => void }) {
  return (
    <button type="button" className="tile" data-id={item.id} onClick={onOpen} onKeyDown={onKeyDown} aria-label={[item.title, item.artist].filter(Boolean).join(', ')} aria-describedby={onKeyDown && 'ayuda-orden'}>
      <Record item={item}>{item.tags[0] && <Tag tag={item.tags[0]} />}</Record>
    </button>
  )
}
