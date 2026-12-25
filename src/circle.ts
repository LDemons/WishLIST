/** Centro y radio, en fracciones del ancho de la foto. */
export interface Circle {
  x: number
  y: number
  r: number
}

export interface Pixels {
  data: ArrayLike<number>
  width: number
  height: number
}

interface Found {
  outer: Circle
  label: Circle | null
  /** Nitidez del borde exterior. */
  score: number
  /** Radio respecto del lado corto de la foto: 0,5 la llena. */
  fill: number
}

const STEPS = 72
const RAYS = Array.from({ length: STEPS }, (_, i) => [Math.cos((i * 2 * Math.PI) / STEPS), Math.sin((i * 2 * Math.PI) / STEPS)])
// medido con 25 fotos reales: los discos dan de 56 para arriba y las portadas o montajes, hasta 42
const MIN_EDGE = 50

/** Cuánto cambia el color al cruzar el círculo. Usa un percentil bajo: el borde tiene que verse en casi toda la vuelta. */
function edge({ data, width, height }: Pixels, x: number, y: number, r: number) {
  const diffs: number[] = []
  for (const [cos, sin] of RAYS) {
    const at = (d: number) => {
      const px = Math.round(x + cos * d)
      const py = Math.round(y + sin * d)
      return px < 0 || py < 0 || px >= width || py >= height ? -1 : (py * width + px) * 4
    }
    const inside = at(r - 1.5)
    const outside = at(r + 1.5)
    if (inside < 0 || outside < 0) continue
    diffs.push(Math.abs(data[inside] - data[outside]) + Math.abs(data[inside + 1] - data[outside + 1]) + Math.abs(data[inside + 2] - data[outside + 2]))
  }
  if (diffs.length < STEPS * 0.7) return 0
  return diffs.sort((a, b) => a - b)[Math.floor(diffs.length * 0.3)]
}

function strongest(p: Pixels, near: { x: number; y: number }, slack: number, min: number, max: number) {
  let best = { x: 0, y: 0, r: 0, score: 0 }
  for (let y = near.y - slack; y <= near.y + slack; y++)
    for (let x = near.x - slack; x <= near.x + slack; x++)
      for (let r = min; r <= max; r++) {
        const score = edge(p, x, y, r)
        if (score > best.score) best = { x, y, r, score }
      }
  return best
}

/**
 * El círculo grande y centrado de una foto (el disco, o su galleta) y, si dentro hay otro de un tercio, ese también:
 * es la proporción entre un LP y su galleta, así que la foto es del disco entero. null = no es la foto de un disco.
 * Pensado para fotos reducidas a unos 160 px: recorre todos los centros y radios posibles.
 */
export function findDisc(p: Pixels): Found | null {
  const side = Math.min(p.width, p.height)
  const outer = strongest(p, { x: p.width / 2, y: p.height / 2 }, Math.round(side * 0.05), side * 0.3, side * 0.5)
  if (outer.score < MIN_EDGE) return null
  const label = strongest(p, outer, 3, outer.r * 0.315, outer.r * 0.355)
  const part = (c: typeof outer): Circle => ({ x: c.x / p.width, y: c.y / p.width, r: c.r / p.width })
  // en la foto de una galleta el agujero del centro se ve el triple de grande que en la de un disco entero: ahí no hay otra galleta dentro
  const hole = strongest(p, outer, 3, outer.r * 0.055, outer.r * 0.095)
  const entire = label.score >= outer.score * 0.3 && hole.score < label.score * 1.5
  return { outer: part(outer), label: entire ? part(label) : null, score: outer.score, fill: outer.r / side }
}
