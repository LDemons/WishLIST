import { motion, useIsPresent } from 'motion/react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { FADE } from '../motion'

/** <dialog> nativo: foco atrapado, Esc y fondo inerte vienen con la plataforma. */
export function Modal({ label, className, onClose, closeOnScrim = true, children }: {
  label: string
  className: string
  onClose: () => void
  closeOnScrim?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  // al empezar a cerrarse deja de ser modal: la página responde mientras la funda vuelve a su sitio
  const present = useIsPresent()
  useLayoutEffect(() => {
    if (!present) return
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [present])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => (e.preventDefault(), onClose())}
      onClose={() => present && !ref.current?.open && onClose()}
    >
      <motion.div className="scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE} onClick={closeOnScrim ? onClose : undefined} />
      <div className={`sheet ${className}`}>
        {children}
        <motion.button type="button" className="close" onClick={onClose} aria-label="Cerrar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={FADE}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg>
        </motion.button>
      </div>
    </dialog>
  )
}
