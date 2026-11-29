import React from 'react'

interface Props {
  label:    string
  badge:    React.ReactNode
  children?: React.ReactNode
}

export function PermitSection({ label, badge, children }: Props) {
  return (
    <div className="border border-white/[0.07] rounded-lg p-2 space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wider text-gray-500 font-semibold">
          {label}
        </span>
        {badge}
      </div>
      {children}
    </div>
  )
}
