import type { Kind } from '../types'

export const KIND_NAMES: { [K in Kind]: string } = { vinyl: 'Vinilo', cd: 'CD' }

export function KindPicker({ value, onChange }: { value: Kind; onChange: (kind: Kind) => void }) {
  return (
    <fieldset className="kind">
      <legend>Formato</legend>
      <div className="choices">
        {(Object.keys(KIND_NAMES) as Kind[]).map((k) => (
          <label key={k} className="choice"><input type="radio" name="kind" checked={value === k} onChange={() => onChange(k)} /><span>{KIND_NAMES[k]}</span></label>
        ))}
      </div>
    </fieldset>
  )
}
