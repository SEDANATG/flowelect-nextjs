'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import type { Election, ElectionRound, UserProfile, VoteRecord, CandidatureData } from '@/types';

interface DashboardData {
  election: Election | null;
  profile: UserProfile | null;
  candidature: CandidatureData | null;
  activeRound: ElectionRound | null;
  voteRecord: VoteRecord | null;
  loading: boolean;
  error: string | null;
  refetch: () => void;
}

export function useDashboardData(electionId: number, hcteCode: string): DashboardData {
  const [election, setElection] = useState<Election | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [candidature, setCandidature] = useState<CandidatureData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!hcteCode) return;
    // Skip while the dashboard is still resolving the real election id
    // (it passes 0 as a placeholder until getElections() returns).
    if (!electionId || electionId <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const [electionResult, profileResult] = await Promise.all([
        api.getElection(electionId),
        api.getProfile(),
      ]);

      if (electionResult.success && electionResult.data) {
        setElection(electionResult.data);
      }

      if (profileResult.success && profileResult.data) {
        setProfile(profileResult.data);
      }

      // Fetch candidature separately (404 = not a candidate, which is normal)
      try {
        const cResult = await api.getCandidature(hcteCode);
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cData = cResult as any;
        if (cData.success && cData.data) {
          setCandidature({
            id: cData.data.id,
            application_status: cData.data.application_status || 'draft',
            completion: cData.completion ?? cData.data.completion ?? 0,
            job_name: cData.data.job_name,
            hcte_id: cData.data.hcte_id,
          });
        } else {
          setCandidature(null);
        }
      } catch {
        setCandidature(null);
      }
    } catch {
      setError('Erreur lors du chargement des données.');
    } finally {
      setLoading(false);
    }
  }, [electionId, hcteCode]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Derive active round
  const activeRound = election?.rounds?.find(r => r.status === 'active') || null;

  // Derive vote record for this election + active round
  const voteRecord = profile?.votes?.find(v =>
    v.election_id === electionId && (activeRound ? v.round_id === activeRound.id : true)
  ) || null;

  return {
    election,
    profile,
    candidature,
    activeRound,
    voteRecord,
    loading,
    error,
    refetch: fetchData,
  };
}
