const COLORS = ['#f0b323', '#ef8fb0', '#7cc4b8', '#e9774f', '#b9c94e']
const colorOf = (tag: string) => COLORS[[...tag].reduce((n, c) => (n * 7 + c.charCodeAt(0)) >>> 0, 0) % COLORS.length]

/** Etiqueta como el sticker que viene pegado al celofán. Con `onToggle` es un filtro. */
export function Tag({ tag, active, onToggle }: { tag: string; active?: boolean; onToggle?: () => void }) {
  const style = { '--tag': colorOf(tag) } as React.CSSProperties
  return onToggle ? (
    <button type="button" className="tag" style={style} aria-pressed={active} onClick={onToggle}>{tag}</button>
  ) : (
    <span className="tag" style={style}>{tag}</span>
  )
}
