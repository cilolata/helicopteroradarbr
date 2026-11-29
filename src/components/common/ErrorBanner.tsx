import React from "react";

interface Props {
  message: string;
}

export function ErrorBanner({ message }: Props) {
  return (
    <div
      className="absolute top-3 left-1/2 -translate-x-1/2 z-50
                    bg-red-700/90 text-white text-sm px-4 py-2 rounded-lg shadow-lg"
    >
      {message}
    </div>
  );
}
