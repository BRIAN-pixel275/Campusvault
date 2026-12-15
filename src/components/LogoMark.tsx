interface LogoMarkProps {
  size?: number
  className?: string
}

// The CampusVault app mark (the two peaks on emerald), served from /public
function LogoMark({ size = 40, className }: LogoMarkProps) {
  return (
    <img
      src="/favicon.svg"
      width={size}
      height={size}
      alt="CampusVault"
      className={className}
    />
  )
}

export default LogoMark