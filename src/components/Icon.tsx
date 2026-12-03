export default function Icon({ name, size }: { name: string; size?: number }) {
  return (
    <svg className="ico" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}
