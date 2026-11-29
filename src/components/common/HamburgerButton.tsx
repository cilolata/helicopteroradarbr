import React from "react";

interface Props {
  open: boolean;
  onClick: () => void;
}

export function HamburgerButton({ open, onClick }: Props) {
  return (
    <button
      onClick={onClick}
      className="md:hidden absolute top-3 left-3 z-30
                 bg-gray-900/90 backdrop-blur-sm text-white p-2.5
                 rounded-xl shadow-lg border border-white/10"
      aria-label="Menu"
      title={open ? "Fechar painel lateral" : "Abrir painel lateral"}
    >
      {open ? (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      ) : (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4 6h16M4 12h16M4 18h16"
          />
        </svg>
      )}
    </button>
  );
}
