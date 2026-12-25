import { useEffect, useState } from 'react'

/** El color que más se nota en unos píxeles RGBA; gris si no hay ninguno. Ni muy oscuro ni muy claro, para que el disco resalte encima. */
export function mainColor(pixels: Uint8ClampedArray): string {
  // doce tonos; cada píxel pesa según lo vivo que es
  const hues = Array.from({ length: 12 }, () => ({ weight: 0, rgb: [0, 0, 0] }))
  let light = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = pixels.subarray(i, i + 3)
    const max = Math.max(r, g, b)
    const vivid = max - Math.min(r, g, b)
    light += max * 2 - vivid
    if (!vivid) continue
    const sector = max === r ? (g - b) / vivid + 6 : max === g ? (b - r) / vivid + 2 : (r - g) / vivid + 4
    const hue = hues[Math.round(sector * 2) % 12]
    hue.weight += vivid ** 2
    ;[r, g, b].forEach((c, k) => (hue.rgb[k] += c * vivid ** 2))
  }
  const count = pixels.length / 4
  const best = hues.reduce((a, b) => (b.weight > a.weight ? b : a))
  const gray = light / count / 2
  const rgb = best.weight / count > 60 ? best.rgb.map((c) => c / best.weight) : [gray, gray, gray].map((c) => Math.max(c, 1))
  const max = Math.max(...rgb)
  const own = (max + Math.min(...rgb)) / 510
  const scale = Math.min(Math.min(Math.max(own, 0.36), 0.68) / own, 255 / max)
  return `#${rgb.map((c) => Math.round(c * scale).toString(16).padStart(2, '0')).join('')}`
}

const known = new Map<string, Promise<string | null>>()

/** Color de una portada; null si no se pudo leer. Descargarla tarda cerca de un segundo: conviene pedirlo antes de necesitarlo. */
export function coverColor(cover: string): Promise<string | null> {
  const read = async () => {
    const image = Object.assign(new Image(), { crossOrigin: 'anonymous', src: cover })
    await image.decode()
    const side = 48
    const pen = Object.assign(document.createElement('canvas'), { width: side, height: side }).getContext('2d')!
    pen.drawImage(image, 0, 0, side, side)
    return mainColor(pen.getImageData(0, 0, side, side).data)
  }
  const color = known.get(cover) ?? read().catch(() => (known.delete(cover), null))
  known.set(cover, color)
  return color
}

/** Mientras se lee la portada nueva queda el color anterior. null = todavía ninguno. */
export function useCoverColor(cover: string | null): string | null {
  const [color, setColor] = useState<string | null>(null)
  useEffect(() => {
    if (!cover) return setColor(null)
    let gone = false
    coverColor(cover).then((found) => gone || setColor(found))
    return () => void (gone = true)
  }, [cover])
  return color
}
