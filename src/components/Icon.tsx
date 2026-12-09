export default function Icon({ name, size, style }: { name: string; size?: number; style?: React.CSSProperties }) {
  return (
    <svg className="ico" style={{ ...(size ? { width: size, height: size } : null), ...style }} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  )
}
