'use client';

import { sanitizeHtml } from '@/lib/sanitizeHtml';

interface RgpdModalProps {
  policy: string | null;
  onAccept: () => void;
  onClose: () => void;
}

function formatRgpdHtml(policy: string): string {
  return sanitizeHtml(
    policy
      .replace(/\n/g, '<br/>')
      .replace(/ - /g, '</p><ul><li>')
      .replace(/<li>([^<]*?)(?=<li>|<\/p>|$)/g, '<li>$1</li>')
      .replace(/<\/li>(?=\s*[A-ZV])/g, '</li></ul><p>')
  );
}

export default function RgpdModal({ policy, onAccept, onClose }: RgpdModalProps) {
  const html = formatRgpdHtml(policy || 'Politique de protection des données non configurée.');

  return (
    <div
      className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="rgpd-title"
    >
      <div
        className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-6">
          <h2 id="rgpd-title" className="text-xl font-bold text-gray-900">
            Protection des données personnelles
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            aria-label="Fermer la modale"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div
          className="prose prose-sm max-w-none text-gray-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_p]:mb-3"
          dangerouslySetInnerHTML={{ __html: html }}
        />
        <button
          onClick={onAccept}
          className="w-full mt-6 bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors"
        >
          J&apos;accepte
        </button>
      </div>
    </div>
  );
}
