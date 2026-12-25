export type DiscPattern = 'solid' | 'marble' | 'splatter' | 'half'

/** Aspecto físico del disco. Negro clásico = solid + #171614. */
export interface DiscVariant {
  pattern: DiscPattern
  /** Hex #rrggbb. [0] base, [1] y [2] vetas, gotas o segunda mitad. */
  colors: string[]
  /** Aparte del patrón: existen splatters y mitades translúcidos. */
  translucent: boolean
  /** 0 = nuevo, 1 = muy gastado (ringwear en la funda, marcas en el disco). */
  wear: number
}

export type Status = 'wanted' | 'acquired' | 'archived'

/** De dónde salieron los datos autocompletados. */
export interface Source {
  provider: 'musicbrainz'
  externalId: string
  url: string
  /** Lo que se escribió para encontrarlo. */
  query: string
  fetchedAt: string
}

/** Lo común a cualquier categoría. */
interface ItemBase {
  id: string
  title: string
  /** Año de la obra original: es el que usa el filtro por década. */
  year: number | null
  cover: string | null
  tierId: string
  tags: string[]
  notes: { why: string; avoid: string }
  status: Status
  addedAt: string
  source: Source | null
}

export interface VinylItem extends ItemBase {
  kind: 'vinyl'
  artist: string
  /** Año de esta edición concreta. */
  pressingYear: number | null
  country: string
  label: string
  catalogNumber: string
  barcode: string
  format: string
  tracklist: string[]
  disc: DiscVariant
}

/** Una categoría nueva se agrega aquí: `VinylItem | BookItem`. */
export type WishlistItem = VinylItem

export interface Tier {
  id: string
  name: string
  note: string
  color: string
}

/** El orden de `tiers` y de `items` es el orden en pantalla. */
export interface Wishlist {
  version: 1
  title: string
  /** true mientras la lista sea la de ejemplo. */
  sample: boolean
  tiers: Tier[]
  items: WishlistItem[]
}
