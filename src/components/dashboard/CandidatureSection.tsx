'use client';

import Link from 'next/link';
import type { CandidatureData } from '@/types';

interface Props {
  electionId: number;
  electionStatus: string;
  candidature: CandidatureData | null;
  candidatureClosed?: boolean;
}

export function CandidatureSection({ electionId, electionStatus, candidature, candidatureClosed = false }: Props) {
  const status = candidature?.application_status;
  const completion = candidature?.completion ?? 0;

  // Phases where candidature deposit is allowed
  const candidatureOpenPhases = ['registration', 'candidacy', 'campaign'];
  const isOpenPhase = candidatureOpenPhases.includes(electionStatus);
  const canDeposit = isOpenPhase && !candidatureClosed;

  return (
    <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
        <svg className="w-5 h-5 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
        </svg>
        Candidature
      </h3>

      {/* Candidatures fermées par l'admin */}
      {isOpenPhase && candidatureClosed && !candidature && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm text-red-700">
            <strong>Les candidatures sont fermées.</strong> L&apos;administrateur a clôturé la période de dépôt des candidatures.
          </p>
        </div>
      )}

      {/* Phase ouverte — pas de candidature existante — bouton déposer */}
      {canDeposit && !candidature && (
        <div className="text-center py-4">
          <p className="text-gray-600 mb-4">Vous souhaitez représenter votre circonscription ? Déposez votre candidature.</p>
          <Link href={`/elections/${electionId}/candidature`}
            className="inline-block bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-semibold px-8 py-3 rounded-lg transition-colors">
            Déposer ma candidature
          </Link>
        </div>
      )}

      {/* Candidature en brouillon */}
      {canDeposit && (status === 'draft' || (candidature && !status)) && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm text-gray-700 font-medium">Candidature en cours de rédaction</p>
            <span className="text-sm font-bold text-hcte">{completion}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5 mb-4">
            <div className="bg-hcte h-2.5 rounded-full transition-all" style={{ width: `${completion}%` }} />
          </div>
          <Link href={`/elections/${electionId}/candidature`}
            className="inline-block bg-hcte hover:bg-hcte-light text-white font-semibold px-6 py-2.5 rounded-lg transition-colors text-sm">
            Compléter ma candidature
          </Link>
        </div>
      )}

      {/* Candidature soumise — en attente */}
      {status === 'pending' && (
        <div className="inline-flex items-center gap-2 bg-yellow-50 text-yellow-700 border border-yellow-200 font-medium px-5 py-3 rounded-lg">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Candidature soumise — en cours d&apos;examen
        </div>
      )}

      {/* Candidature validée */}
      {status === 'validated' && (
        <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 border border-green-200 font-medium px-5 py-3 rounded-lg">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Candidature validée
        </div>
      )}

      {/* Candidature rejetée */}
      {status === 'rejected' && (
        <div>
          <div className="inline-flex items-center gap-2 bg-red-50 text-red-700 border border-red-200 font-medium px-5 py-3 rounded-lg mb-3">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Candidature non retenue
          </div>
          <p className="text-sm text-gray-500">Vous restez électeur et pourrez voter dès l&apos;ouverture du scrutin.</p>
        </div>
      )}

      {/* Phases terminées — pas de candidature */}
      {!isOpenPhase && !candidature && (
        <p className="text-sm text-gray-500">Vous participez en tant qu&apos;électeur.</p>
      )}
    </div>
  );
}
