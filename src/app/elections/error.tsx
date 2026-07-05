'use client';

import { useEffect } from 'react';

export default function ElectionsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Elections section error:', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-xl shadow-lg p-8 text-center">
        <h2 className="text-xl font-bold text-gray-900 mb-2">Erreur de chargement</h2>
        <p className="text-gray-600 mb-6">
          Impossible de charger cette section des élections. Veuillez réessayer.
        </p>
        <button
          onClick={reset}
          className="w-full bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors"
        >
          Réessayer
        </button>
      </div>
    </div>
  );
}
