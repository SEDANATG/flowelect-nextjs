'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { StepIndicator } from '@/components/elections/StepIndicator';
import { api } from '@/lib/api';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { useAuth } from '@/hooks/useAuth';
import type { Election } from '@/types';

export default function ElectionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const electionId = parseInt(id, 10);
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useAuth();

  const [election, setElection] = useState<Election | null>(null);
  const [loading, setLoading] = useState(true);

  // Authenticated users go straight to /dashboard — don't expose the election ID in the URL
  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) {
      router.replace('/dashboard');
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (authLoading || isAuthenticated) return;
    async function load() {
      try {
        const result = await api.getElection(electionId);
        if (result.success && result.data) {
          setElection(result.data);
        }
      } catch (err) {
        console.error('Échec du chargement:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [electionId, authLoading, isAuthenticated]);

  if (authLoading || isAuthenticated || loading) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-hcte" />
        </main>
      </>
    );
  }

  if (!election) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <p className="text-gray-500">Élection introuvable.</p>
        </main>
      </>
    );
  }

  const phaseActions: Record<string, { label: string; path: string; description: string }> = {
    pending: {
      label: 'En attente de lancement',
      path: '',
      description: 'Le processus électoral n\'a pas encore démarré. Revenez bientôt.',
    },
    registration: {
      label: 'S\'inscrire sur la liste électorale',
      path: 'inscription',
      description: 'Inscrivez-vous ou mettez à jour vos informations sur la liste électorale.',
    },
    candidacy: {
      label: 'Déposer une candidature',
      path: 'candidature',
      description: 'Soumettez votre dossier de candidature en ligne.',
    },
    campaign: {
      label: 'Voir la campagne',
      path: 'campagne',
      description: 'Découvrez les candidats et leurs programmes.',
    },
    voting: {
      label: 'Voter maintenant',
      path: 'vote',
      description: 'Votez pour le candidat de votre choix de manière sécurisée.',
    },
    counting: {
      label: 'Voir les résultats',
      path: 'resultats',
      description: 'Consultez les résultats en temps réel.',
    },
    closed: {
      label: 'Voir les résultats finaux',
      path: 'resultats',
      description: 'Consultez les résultats définitifs de l\'élection.',
    },
  };

  const currentAction = phaseActions[election.status];

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Titre */}
          <div className="bg-white rounded-xl shadow-sm p-8 mb-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-2">{election.name}</h1>
            <div className="flex flex-wrap gap-4 text-sm text-gray-500">
              <span>
                Du {new Date(election.start_date).toLocaleDateString('fr-FR')} au{' '}
                {new Date(election.end_date).toLocaleDateString('fr-FR')}
              </span>
              <span className="text-hcte font-medium">
                {election.election_type === 'multi_round' ? 'Multi-tours' : 'Tour unique'}
                {election.max_rounds > 1 && ` (${election.max_rounds} tours max)`}
              </span>
            </div>
          </div>

          {/* Timeline des phases */}
          <StepIndicator currentPhase={election.status} currentStep={currentAction?.label || ''} />

          {/* Action principale — contextuelle selon statut utilisateur + phase */}
          <div className="bg-white rounded-xl shadow-sm p-8 mb-8 text-center">
            {election.status === 'pending' && (
              <>
                <p className="text-gray-600 mb-6">Le processus électoral n&apos;a pas encore démarré. Revenez bientôt.</p>
                <div className="inline-flex items-center gap-2 bg-gray-100 text-gray-500 font-medium px-6 py-3 rounded-lg">
                  <svg className="w-5 h-5 animate-pulse" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  En attente du lancement
                </div>
              </>
            )}

            {election.status === 'registration' && (
              <>
                <p className="text-gray-600 mb-6">Inscrivez-vous sur la liste électorale pour participer.</p>
                <div className="flex flex-col sm:flex-row gap-3">
                  <button onClick={() => router.push(`/elections/${electionId}/inscription`)}
                    className="bg-hcte hover:bg-hcte-light text-white font-semibold px-10 py-3 rounded-lg text-lg transition-colors">
                    S&apos;inscrire sur la liste électorale
                  </button>
                  <button onClick={() => router.push(`/elections/${electionId}/candidature`)}
                    className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-semibold px-10 py-3 rounded-lg text-lg transition-colors">
                    Déposer une candidature
                  </button>
                </div>
                <p className="text-xs text-gray-400 mt-2">Vous devez être inscrit(e) avant de pouvoir déposer une candidature.</p>
              </>
            )}

            {election.status === 'candidacy' && (
              <>
                <p className="text-gray-600 mb-6">Connectez-vous pour déposer votre candidature ou vous inscrire.</p>
                <button onClick={() => router.push('/auth')}
                  className="bg-hcte hover:bg-hcte-light text-white font-semibold px-10 py-3 rounded-lg text-lg transition-colors">
                  Se connecter
                </button>
              </>
            )}

            {election.status === 'campaign' && (
              <>
                <p className="text-gray-600 mb-6">La campagne est en cours. Découvrez les candidats et leurs programmes.</p>
                <button onClick={() => router.push(`/elections/${electionId}/campagne`)}
                  className="bg-hcte hover:bg-hcte-light text-white font-semibold px-10 py-3 rounded-lg text-lg transition-colors">
                  Voir les candidats
                </button>
              </>
            )}

            {election.status === 'voting' && (
              <>
                <p className="text-gray-600 mb-6">Le vote est ouvert. Connectez-vous pour voter.</p>
                <button onClick={() => router.push('/auth')}
                  className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-semibold px-10 py-3 rounded-lg text-lg transition-colors">
                  Se connecter pour voter
                </button>
              </>
            )}

            {(election.status === 'counting' || election.status === 'closed') && (
              <>
                <p className="text-gray-600 mb-6">
                  {election.status === 'counting' ? 'Le dépouillement est en cours.' : 'L\'élection est terminée.'}
                </p>
                <button onClick={() => router.push(`/elections/${electionId}/resultats`)}
                  className="bg-hcte hover:bg-hcte-light text-white font-semibold px-10 py-3 rounded-lg text-lg transition-colors">
                  Voir les résultats
                </button>
              </>
            )}
          </div>

          {election.description && (
            <div className="bg-white rounded-xl shadow-sm p-8 mb-8">
              <div
                className="mx-auto max-w-4xl text-lg leading-8 text-gray-600 [&_p]:mb-3 [&_p:last-child]:mb-0 [&_ul]:mt-5 [&_ul]:grid [&_ul]:gap-2 [&_ul]:pl-0 [&_li]:relative [&_li]:pl-7 [&_li]:leading-7 [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-3 [&_li]:before:h-2 [&_li]:before:w-2 [&_li]:before:rounded-full [&_li]:before:bg-hcte"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(election.description) }}
              />
            </div>
          )}

          {/* Tours (si multi-tours) */}
          {election.rounds && election.rounds.length > 0 && (
            <div className="bg-white rounded-xl shadow-sm p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Tours de l&apos;élection</h2>
              <div className="space-y-3">
                {election.rounds.map((round) => (
                  <div
                    key={round.id}
                    className={`flex items-center justify-between p-4 rounded-lg border ${
                      round.status === 'active'
                        ? 'border-yellow-300 bg-yellow-50'
                        : round.status === 'closed'
                        ? 'border-hcte-100 bg-hcte-50'
                        : 'border-gray-200 bg-gray-50'
                    }`}
                  >
                    <div>
                      <p className="font-medium text-gray-900">Tour {round.round_number}</p>
                      <p className="text-sm text-gray-500">
                        {new Date(round.start_date).toLocaleDateString('fr-FR')} -{' '}
                        {new Date(round.end_date).toLocaleDateString('fr-FR')}
                      </p>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        round.status === 'active'
                          ? 'bg-yellow-200 text-yellow-800'
                          : round.status === 'closed'
                          ? 'bg-hcte-100 text-hcte-dark'
                          : 'bg-gray-200 text-gray-600'
                      }`}
                    >
                      {round.status === 'active' ? 'En cours' : round.status === 'closed' ? 'Terminé' : 'En attente'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
