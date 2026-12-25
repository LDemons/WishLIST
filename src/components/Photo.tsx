import { useId } from 'react'
import type { DiscPhoto } from '../types'

/** La foto real sobre el disco dibujado, escalada para que su círculo calce en `r`. Si no carga, queda el dibujo. */
export function Photo({ photo, r, hole }: { photo: DiscPhoto; r: number; hole: number }) {
  const id = useId().replace(/[^\w-]/g, '')
  const width = r / (photo.r * 0.985) // apenas más grande, para que no asome el fondo del escaneo
  return (
    <>
      <mask id={id}>
        <circle cx="100" cy="100" r={r} fill="#fff" />
        <circle cx="100" cy="100" r={hole} fill="#000" />
      </mask>
      <g mask={`url(#${id})`}>
        <image href={photo.url} x={100 - photo.x * width} y={100 - photo.y * width} width={width} />
      </g>
    </>
  )
}
