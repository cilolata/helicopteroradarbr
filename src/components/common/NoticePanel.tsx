import React from "react";

interface Props {
  onClose: () => void;
}

export function NoticePanel({ onClose }: Props) {
  return (
    <div className="hidden md:block absolute bottom-3 right-3 z-20 w-72 space-y-1.5">
      <div
        className="relative bg-gray-950/92 backdrop-blur-md rounded-xl
                      border border-white/[0.07] shadow-2xl p-3 pr-7 space-y-1.5"
      >
        <button
          onClick={onClose}
          title="Fechar avisos"
          className="absolute top-2 right-2 text-gray-500 hover:text-white transition-colors text-base leading-none"
        >
          ✕
        </button>
        <div className="flex gap-1.5 items-start">
          <span className="text-amber-400 text-sm shrink-0 mt-px">⚠</span>
          <p className="text-xs text-amber-300/80 leading-snug">
            Histórico de voos disponível apenas para o município de São Paulo.
          </p>
        </div>
        <div className="flex gap-1.5 items-start">
          <span className="text-gray-500 text-sm shrink-0 mt-px">ℹ</span>
          <p className="text-xs text-gray-400 leading-snug">
            Dados abertos: <span className="text-gray-300">ANAC</span> (registro
            de aeronaves) e{" "}
            <span className="text-gray-300">Prefeitura de SP</span>{" "}
            (helipontos).
          </p>
        </div>
      </div>
    </div>
  );
}
