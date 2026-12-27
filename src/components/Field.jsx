// A label with an input (or a textarea). Extra props go straight to the input.
export default function Field({ label, hint, multiline = false, ...props }) {
  const Input = multiline ? 'textarea' : 'input'
  const hintId = hint ? `${props.name}-hint` : undefined
  return (
    <div className="field">
      <label htmlFor={props.name}>{label}</label>
      <Input id={props.name} aria-describedby={hintId} {...props} />
      {hint && <small id={hintId}>{hint}</small>}
    </div>
  )
}
