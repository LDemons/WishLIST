import { inkOn } from '../model'
import type { Tier, WishlistItem } from '../types'
import { Tile } from './Tile'

export function Collection({ items, tiers, onOpen }: { items: WishlistItem[]; tiers: Tier[]; onOpen: (id: string) => void }) {
  return (
    <ul className="collection">
      {tiers.flatMap((tier) => items.filter((i) => i.tierId === tier.id).map((item) => (
          <li key={item.id} data-kind={item.kind}>
            <Tile item={item} onOpen={() => onOpen(item.id)} />
            <div className="caption">
              <strong>{item.title}</strong>
              <span>{item.artist}{item.year ? `, ${item.year}` : ''}</span>
              <b title={tier.note} style={{ background: tier.color, color: inkOn(tier.color) }}>{tier.name}</b>
            </div>
          </li>
      )))}
    </ul>
  )
}
