'use client';

import { useState, useEffect } from 'react';

const COOKIE_CONSENT_KEY = 'hcte_cookie_consent';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!consent) {
      setVisible(true);
    }
  }, []);

  const accept = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
    setVisible(false);
  };

  const refuse = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'refused');
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/30 z-[9998]" />

      {/* Banner */}
      <div className="fixed bottom-0 left-0 right-0 z-[9999] bg-white border-t border-gray-200 shadow-2xl">
        <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6">
          <div className="flex items-start gap-4">
            <div className="flex-shrink-0 w-10 h-10 bg-hcte-50 rounded-full flex items-center justify-center">
              <svg className="w-5 h-5 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
            </div>

            <div className="flex-1">
              <h3 className="text-base font-semibold text-gray-900 mb-1">Protection de vos données </h3>
              <p className="text-sm text-gray-600 leading-relaxed">
                La plateforme HCTE 2026 utilise des cookies et le stockage local pour assurer le bon fonctionnement du site,
                sauvegarder vos préférences et sécuriser votre session. Aucune donnée n&apos;est partagée avec des tiers à des fins publicitaires.
              </p>

              {showDetails && (
                <div className="mt-4 bg-gray-50 rounded-lg p-4 text-sm text-gray-600 space-y-3">
                  <div>
                    <p className="font-medium text-gray-800 mb-1">Cookies essentiels (obligatoires)</p>
                    <p>Session utilisateur, token d&apos;authentification (JWT), préférences de langue. Ces cookies sont nécessaires au fonctionnement de la plateforme.</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-800 mb-1">Stockage local</p>
                    <p>Sauvegarde de votre consentement, de votre session et de vos préférences d&apos;affichage. Aucune information n&apos;est envoyée à des serveurs externes.</p>
                  </div>
                  <div>
                    <p className="font-medium text-gray-800 mb-1">Géolocalisation</p>
                    <p>Utilisée uniquement lors de l&apos;inscription pour vérifier votre éligibilité (diaspora). La position n&apos;est pas suivie en continu.</p>
                  </div>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  onClick={accept}
                  className="bg-hcte hover:bg-hcte-light text-white font-semibold px-6 py-2 rounded-lg transition-colors text-sm"
                >
                  Accepter
                </button>
                <button
                  onClick={refuse}
                  className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-6 py-2 rounded-lg transition-colors text-sm"
                >
                  Refuser les non-essentiels
                </button>
                <button
                  onClick={() => setShowDetails(!showDetails)}
                  className="text-sm text-hcte hover:text-hcte-light underline font-medium"
                >
                  {showDetails ? 'Masquer les détails' : 'En savoir plus'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
