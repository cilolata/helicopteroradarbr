import type React from 'react'

interface Props {
  href: string
  children: React.ReactNode
}

export function ExternalLink({ href, children }: Props) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="text-blue-400 hover:text-blue-300 text-[11px] underline"
    >
      {children}
    </a>
  )
}
