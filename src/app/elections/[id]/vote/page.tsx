'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { StepIndicator } from '@/components/elections/StepIndicator';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import type { Election, Candidate, ElectionRound } from '@/types';

export default function VotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const electionId = parseInt(id, 10);
  const { isAuthenticated } = useAuth();
  const router = useRouter();

  const [election, setElection] = useState<Election | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [activeRound, setActiveRound] = useState<ElectionRound | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [voting, setVoting] = useState(false);
  const [voteHash, setVoteHash] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const electionResult = await api.getElection(electionId);
        if (electionResult.success && electionResult.data) {
          setElection(electionResult.data);
          const round = electionResult.data.rounds?.find(r => r.status === 'active');
          setActiveRound(round || null);

          // Always load candidates (even if not authenticated) so the user can see the ballot
          if (round) {
            const candidatesResult = await api.getCandidates(electionId, round.id);
            if (candidatesResult.success && candidatesResult.data) {
              setCandidates(candidatesResult.data);
            }
          }
        }
      } catch (err) {
        console.error('Échec du chargement:', err);
      } finally { setLoading(false); }
    }
    load();
  }, [electionId, isAuthenticated]);

  const handleVote = async () => {
    if (!selectedCandidate || !activeRound) return;
    setVoting(true);
    setError('');
    try {
      const result = await api.castVote(electionId, selectedCandidate, activeRound.id);
      if (result.success && result.data) {
        setVoteHash(result.data.vote_hash);
      } else {
        setError(result.message || 'Erreur lors du vote.');
        setConfirmStep(false);
      }
    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { message?: string } } };
      setError(axiosError.response?.data?.message || 'Erreur lors du vote.');
      setConfirmStep(false);
    } finally { setVoting(false); }
  };

  const selectedCandidateData = candidates.find(c => c.profile_id === selectedCandidate);

  if (loading) {
    return (
      <><Navbar /><main className="flex-1 bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-hcte" />
      </main></>
    );
  }

  // Reçu de vote
  if (voteHash) {
    return (
      <><Navbar /><main className="flex-1 bg-gray-50">
        <div className="max-w-lg mx-auto px-4 py-12">
          <StepIndicator currentPhase="voting" currentStep="Vote sécurisé" />
          <div className="bg-white rounded-xl shadow-sm p-8 text-center">
            <div className="w-20 h-20 bg-hcte-50 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-hcte" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Vote enregistré !</h2>
            <p className="text-gray-600 mb-6">Votre vote a été enregistré avec succès.</p>
            <div className="bg-gray-50 rounded-lg p-4 mb-6">
              <p className="text-xs text-gray-500 mb-1">Reçu de vote — conservez-le</p>
              <p className="font-mono text-sm text-gray-700 break-all">{voteHash}</p>
            </div>
            <button onClick={() => router.push(`/elections/${electionId}`)}
              className="bg-hcte hover:bg-hcte-light text-white font-semibold py-2 px-6 rounded-lg transition-colors">
              Retour
            </button>
          </div>
        </div>
      </main></>
    );
  }

  return (
    <><Navbar /><main className="flex-1 bg-gray-50">
      <div className="max-w-3xl mx-auto px-4 py-12">
        <StepIndicator currentPhase="voting" currentStep="Vote sécurisé" />

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
          <h1 className="text-xl font-bold text-gray-900">{election?.name}</h1>
          {activeRound && <p className="text-sm text-gray-500">Tour {activeRound.round_number}</p>}
        </div>

        {!isAuthenticated && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-5 py-4 mb-6 flex items-center gap-3">
            <svg className="w-5 h-5 text-amber-500 shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            <p className="text-amber-800 text-sm flex-1">
              Vous devez être connecté pour soumettre votre vote.{' '}
              <button onClick={() => router.push('/auth')} className="underline font-semibold hover:text-amber-900">
                Se connecter
              </button>
            </p>
          </div>
        )}

        {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-4 mb-6">{error}</div>}

        {/* ═══ BULLETIN DE VOTE ═══ */}
        {candidates.length > 0 && !confirmStep && (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden border-2 border-hcte">
            {/* En-tête bulletin */}
            <div className="bg-hcte text-white px-6 py-4 text-center">
              <p className="text-sm font-medium opacity-80">Bulletin de vote</p>
              <p className="font-bold">{election?.name} — Tour {activeRound?.round_number || 1}</p>
            </div>

            <div className="p-4">
              <p className="text-sm text-gray-500 text-center mb-4">Sélectionnez un seul candidat</p>

              <div className="divide-y divide-gray-100">
                {candidates.map((candidate) => (
                  <button key={candidate.id}
                    onClick={() => setSelectedCandidate(candidate.profile_id)}
                    className={`w-full flex items-center gap-4 p-4 transition-all text-left ${
                      selectedCandidate === candidate.profile_id
                        ? 'bg-hcte-50'
                        : 'hover:bg-gray-50'
                    }`}>
                    {/* Numéro */}
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 ${
                      selectedCandidate === candidate.profile_id
                        ? 'bg-hcte text-white'
                        : 'bg-gray-100 text-gray-600'
                    }`}>
                      {candidate.list_position}
                    </div>

                    {/* Photo */}
                    {candidate.picture ? (
                      <img src={candidate.picture} alt="" className="w-12 h-12 rounded-full object-cover shrink-0" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold shrink-0">
                        {candidate.first_name?.[0]}{candidate.last_name?.[0]}
                      </div>
                    )}

                    {/* Nom */}
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900">{candidate.last_name} {candidate.first_name}</p>
                      <p className="text-xs text-gray-500">{candidate.occupation}</p>
                    </div>

                    {/* Checkbox */}
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selectedCandidate === candidate.profile_id
                        ? 'border-hcte bg-hcte'
                        : 'border-gray-300'
                    }`}>
                      {selectedCandidate === candidate.profile_id && (
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Pied bulletin */}
            {selectedCandidate && (
              <div className="border-t-2 border-hcte bg-hcte-50 px-6 py-4">
                {isAuthenticated ? (
                  <button onClick={() => setConfirmStep(true)}
                    className="w-full bg-hcte hover:bg-hcte-light text-white font-bold py-3 rounded-lg transition-colors text-lg">
                    Valider mon choix
                  </button>
                ) : (
                  <button onClick={() => router.push('/auth')}
                    className="w-full bg-amber-500 hover:bg-amber-400 text-white font-bold py-3 rounded-lg transition-colors text-lg">
                    Se connecter pour voter
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* ═══ CONFIRMATION ═══ */}
        {confirmStep && selectedCandidateData && (
          <div className="bg-white rounded-xl shadow-sm p-8 border-2 border-yellow-400">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Confirmer votre vote</h2>
              <p className="text-gray-600">Cette action est irréversible.</p>
            </div>

            <div className="bg-gray-50 rounded-lg p-4 flex items-center gap-4 mb-6">
              <div className="w-10 h-10 bg-hcte text-white rounded-full flex items-center justify-center font-bold shrink-0">
                {selectedCandidateData.list_position}
              </div>
              {selectedCandidateData.picture ? (
                <img src={selectedCandidateData.picture} alt="" className="w-14 h-14 rounded-full object-cover" />
              ) : (
                <div className="w-14 h-14 rounded-full bg-hcte-50 flex items-center justify-center text-hcte font-bold">
                  {selectedCandidateData.first_name?.[0]}{selectedCandidateData.last_name?.[0]}
                </div>
              )}
              <div>
                <p className="font-bold text-gray-900">{selectedCandidateData.last_name} {selectedCandidateData.first_name}</p>
                <p className="text-sm text-gray-500">{selectedCandidateData.occupation}</p>
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setConfirmStep(false)}
                className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-3 rounded-lg transition-colors">
                Modifier
              </button>
              <button onClick={handleVote} disabled={voting}
                className="flex-1 bg-hcte hover:bg-hcte-light disabled:bg-gray-300 text-white font-bold py-3 rounded-lg transition-colors">
                {voting ? 'Vote en cours...' : 'Je confirme mon vote'}
              </button>
            </div>
          </div>
        )}
      </div>
    </main></>
  );
}
