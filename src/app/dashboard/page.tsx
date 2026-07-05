'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { PhaseTimeline } from '@/components/elections/PhaseTimeline';
import { CandidatureSection } from '@/components/dashboard/CandidatureSection';
import { VoteSection } from '@/components/dashboard/VoteSection';
import { useAuth } from '@/hooks/useAuth';
import { useDashboardData } from '@/hooks/useDashboardData';
import { api } from '@/lib/api';

export default function DashboardPage() {
  const { user, isAuthenticated, isLoading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [electionId, setElectionId] = useState<number | null>(null);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [candidatureClosed, setCandidatureClosed] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!isAuthenticated) {
      router.replace('/auth');
    }
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated) return;
    (async () => {
      try {
        const settings = await api.getSettings();
        if (settings.data?.candidature_closed) setCandidatureClosed(true);

        const defaultId = settings.data?.default_election_id;
        if (defaultId && defaultId > 0) {
          setElectionId(defaultId);
          return;
        }

        const list = await api.getElections();
        if (list.success && list.data && list.data.length > 0) {
          setElectionId(list.data[0].id);
          return;
        }

        setBootstrapError('Aucune élection disponible pour le moment.');
      } catch {
        setBootstrapError('Impossible de charger les élections.');
      }
    })();
  }, [isAuthenticated]);

  const { election, profile, candidature, activeRound, voteRecord, loading, error } = useDashboardData(
    electionId ?? 0,
    user?.hcte_code || ''
  );

  const isLoading = authLoading || !isAuthenticated || electionId === null || loading;

  if (isLoading) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-hcte mx-auto mb-4" />
            <p className="text-sm text-gray-500">Chargement de votre tableau de bord...</p>
          </div>
        </main>
      </>
    );
  }

  if (bootstrapError || error || !election) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-sm p-8 text-center max-w-md">
            <p className="text-red-600 mb-4">{bootstrapError || error || 'Élection introuvable.'}</p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

          {/* Header */}
          <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs text-hcte font-semibold uppercase tracking-wide mb-1">Tableau de bord</p>
                <h1 className="text-2xl font-bold text-gray-900">{election.name}</h1>
                <p className="text-sm text-gray-500 mt-1">
                  Du {new Date(election.start_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} au{' '}
                  {new Date(election.end_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              </div>
              <button onClick={() => { if (confirm('Voulez-vous vraiment vous déconnecter ?')) logout(); }}
                className="text-xs text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                </svg>
                Déconnexion
              </button>
            </div>
          </div>

          {/* Personal info + status */}
          <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
            <div className="flex items-start justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-hcte-50 rounded-full flex items-center justify-center">
                  <svg className="w-5 h-5 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                  </svg>
                </div>
                <div>
                  <p className="font-semibold text-gray-900">
                    {profile?.last_name} {profile?.first_name}
                  </p>
                  <p className="text-sm text-gray-500 font-mono">{profile?.hcte_code}</p>
                </div>
              </div>
              {profile?.vote_available ? (
                <span className="inline-flex items-center gap-1 bg-green-50 text-green-700 border border-green-200 rounded-full px-3 py-1 text-xs font-medium">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  Droit de vote actif
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-500 rounded-full px-3 py-1 text-xs font-medium">
                  En attente de validation
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-gray-100">
              {profile?.phone && (
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Téléphone</p>
                  <p className="text-sm font-medium">{profile.phone}</p>
                </div>
              )}
              {profile?.email && (
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Email</p>
                  <p className="text-sm font-medium">{profile.email}</p>
                </div>
              )}
              {profile?.country_code && (
                <div>
                  <p className="text-xs text-gray-500 mb-0.5">Pays</p>
                  <p className="text-sm font-medium">{profile.country_code}</p>
                </div>
              )}
            </div>
          </div>

          {/* Phase Timeline */}
          <PhaseTimeline electionId={election.id} electionStatus={election.status} />

          {/* Candidature */}
          <CandidatureSection
            electionId={election.id}
            electionStatus={election.status}
            candidature={candidature}
            candidatureClosed={candidatureClosed}
          />

          {/* Vote */}
          <VoteSection
            electionId={election.id}
            electionStatus={election.status}
            activeRound={activeRound}
            voteRecord={voteRecord}
            voteAvailable={profile?.vote_available ?? false}
          />
        </div>
      </main>
    </>
  );
}
