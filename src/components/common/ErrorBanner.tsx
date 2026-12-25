interface Props {
  message: string
  onRetry?: () => void
}

export function ErrorBanner({ message, onRetry }: Props) {
  return (
    <div
      className="absolute top-3 left-1/2 -translate-x-1/2 z-50
                 bg-gray-950/95 backdrop-blur-sm text-white text-sm
                 px-4 py-2.5 rounded-xl shadow-xl
                 border border-red-500/40
                 flex items-center gap-3 whitespace-nowrap"
    >
      <span className="text-red-400 text-base leading-none shrink-0">⚠</span>
      <span className="text-gray-200">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="shrink-0 text-xs text-red-300 hover:text-white
                     underline underline-offset-2 transition-colors"
        >
          Tentar agora
        </button>
      )}
    </div>
  )
}
