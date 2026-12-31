/** A whole number with its unit, such as an amount. The look is the field of the exchange rate in docs/design/pages/home.html. */
interface Props { label: string; unit: string; digits: number; value: string; autoFocus?: boolean; onChange: (value: string) => void }

export const NumberField = ({ label, unit, digits, value, autoFocus, onChange }: Props) => (
  <label style={{ width: "auto" }}>
    {/* no maxLength: it would cut a pasted "1.250.000" before the dots are gone */}
    <input inputMode="numeric" style={{ width: `${digits}ch` }} aria-label={label} autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, digits))} />{unit}
  </label>
);
