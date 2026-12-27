type BrandLogoProps = {
  className?: string
}

export function BrandLogo({ className = '' }: BrandLogoProps) {
  return (
    <span className={className}>
      <img
        alt="LogicTechSprout Growth"
        draggable={false}
        className="h-full w-full object-contain"
        height={87}
        src="/techsprout-logo-160.webp"
        srcSet="/techsprout-logo-160.webp 240w, /techsprout-logo.webp 600w"
        sizes="(max-width: 640px) 130px, 160px"
        width={240}
      />
    </span>
  )
}
