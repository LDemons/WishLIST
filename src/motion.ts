/** Toda la física vive aquí. Los tiempos de hover y botones están en styles.css. */
export const FLIGHT = { type: 'spring', duration: 0.5, bounce: 0.14 } as const // funda: batea ↔ ficha
export const PULL = { type: 'spring', duration: 0.9, bounce: 0.22, delay: 0.24 } as const // el disco sale rodando
export const LID = { type: 'spring', duration: 0.6, bounce: 0.12, delay: 0.2 } as const // la caja del CD se entreabre antes de que salga
export const TUCK = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const // el disco vuelve antes de cerrar
export const FADE = { duration: 0.2, ease: [0.23, 1, 0.32, 1] } as const
