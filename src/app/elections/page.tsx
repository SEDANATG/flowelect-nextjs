'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';

type ElectionPageState = 'loading' | 'empty' | 'error';

const statusCopy: Record<Exclude<ElectionPageState, 'loading'>, {
  eyebrow: string;
  title: string;
  description: string;
}> = {
  empty: {
    eyebrow: 'Aucune élection publiée',
    title: 'Les élections ne sont pas encore disponibles',
    description:
      'La commission électorale n’a pas encore publié d’élection ouverte sur la plateforme. Revenez bientôt ou consultez le guide pour préparer votre inscription.',
  },
  error: {
    eyebrow: 'Service temporairement indisponible',
    title: 'Nous n’arrivons pas à charger les élections',
    description:
      'La plateforme n’a pas pu joindre le service électoral pour le moment. Vous pouvez réessayer dans quelques instants.',
  },
};

function StatusIcon({ state }: { state: ElectionPageState }) {
  if (state === 'loading') {
    return (
      <div className="h-12 w-12 rounded-full border-2 border-hcte-100 border-t-hcte animate-spin" />
    );
  }

  return (
    <div className="h-14 w-14 rounded-full bg-hcte-50 text-hcte flex items-center justify-center">
      <svg className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
        {state === 'empty' ? (
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
        ) : (
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4.5m0 3.75h.008v.008H12v-.008ZM10.29 3.86 1.82 18a1.875 1.875 0 0 0 1.61 2.83h17.14A1.875 1.875 0 0 0 22.18 18L13.71 3.86a1.875 1.875 0 0 0-3.42 0Z" />
        )}
      </svg>
    </div>
  );
}

export default function ElectionsPage() {
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [state, setState] = useState<ElectionPageState>('loading');
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (authLoading) return;

    if (isAuthenticated) {
      router.replace('/dashboard');
      return;
    }

    async function redirect() {
      try {
        const settings = await api.getSettings();
        const defaultId = settings.data?.default_election_id;

        if (defaultId && defaultId > 0) {
          router.replace(`/elections/${defaultId}`);
          return;
        }

        // Fallback: no default configured, try first available election
        const result = await api.getElections();
        if (result.success && result.data && result.data.length > 0) {
          router.replace(`/elections/${result.data[0].id}`);
          return;
        }

        setState('empty');
      } catch {
        setState('error');
      }
    }
    redirect();
  }, [router, isAuthenticated, authLoading, retryCount]);

  const handleRetry = () => {
    setState('loading');
    setRetryCount((value) => value + 1);
  };

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <section className="min-h-[calc(100vh-17rem)] flex items-center">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
            <div className="grid lg:grid-cols-[1fr_0.85fr] gap-8 items-stretch">
              <div className="bg-white border border-gray-200 rounded-lg shadow-sm p-6 sm:p-8">
                <StatusIcon state={state} />

                {state === 'loading' ? (
                  <>
                    <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-hcte">
                      Chargement
                    </p>
                    <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900">
                      Recherche de l’élection en cours
                    </h1>
                    <p className="mt-3 text-gray-600 leading-7">
                      Nous vérifions les informations publiées par la commission électorale.
                    </p>
                  </>
                ) : (() => {
                  const copy = statusCopy[state];

                  return (
                  <>
                    <p className="mt-6 text-sm font-semibold uppercase tracking-wide text-hcte">
                      {copy.eyebrow}
                    </p>
                    <h1 className="mt-2 text-2xl sm:text-3xl font-bold text-gray-900">
                      {copy.title}
                    </h1>
                    <p className="mt-3 text-gray-600 leading-7">
                      {copy.description}
                    </p>

                    <div className="mt-7 flex flex-col sm:flex-row gap-3">
                      {state === 'error' && (
                        <button
                          type="button"
                          onClick={handleRetry}
                          className="inline-flex items-center justify-center gap-2 rounded bg-hcte px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-hcte-light focus:outline-none focus:ring-2 focus:ring-hcte focus:ring-offset-2"
                        >
                          <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.02 9.35h4.02V5.33M20.04 9.35A8.25 8.25 0 1 0 21 13.25" />
                          </svg>
                          Réessayer
                        </button>
                      )}
                      <Link
                        href="/guide"
                        className="inline-flex items-center justify-center rounded border border-gray-300 bg-white px-5 py-3 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-hcte focus:ring-offset-2"
                      >
                        Consulter le guide
                      </Link>
                    </div>
                  </>
                  );
                })()}
              </div>

              <aside className="bg-hcte text-white rounded-lg p-6 sm:p-8 flex flex-col justify-between">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-wide text-hcte-100">
                    HCTE 2026
                  </p>
                  <h2 className="mt-2 text-2xl font-bold">
                    Votre espace électoral reste accessible
                  </h2>
                  <p className="mt-3 text-white/80 leading-7">
                    Les inscriptions, candidatures, campagnes et résultats seront accessibles ici dès leur publication officielle.
                  </p>
                </div>

                <div className="mt-8 grid gap-3 text-sm">
                  <div className="flex items-center gap-3 rounded bg-white/10 px-4 py-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
                    Suivez les informations officielles
                  </div>
                  <div className="flex items-center gap-3 rounded bg-white/10 px-4 py-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-hcte-100" />
                    Préparez vos documents d’inscription
                  </div>
                  <div className="flex items-center gap-3 rounded bg-white/10 px-4 py-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-white" />
                    Revenez vérifier l’ouverture du scrutin
                  </div>
                </div>
              </aside>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}
