'use client';

import Link from 'next/link';

interface Phase {
  key: string;
  label: string;
  path: string;
  icon: string;
}

const phases: Phase[] = [
  { key: 'registration', label: 'Inscription', path: 'inscription', icon: '1' },
  { key: 'candidacy', label: 'Candidature', path: 'candidature', icon: '2' },
  { key: 'campaign', label: 'Campagne', path: 'campagne', icon: '3' },
  { key: 'voting', label: 'Vote', path: 'vote', icon: '4' },
  { key: 'counting', label: 'Résultats', path: 'resultats', icon: '5' },
];

const phaseOrder = ['draft', 'registration', 'candidacy', 'campaign', 'voting', 'counting', 'closed'];

function getPhaseStatus(phaseKey: string, electionStatus: string): 'done' | 'active' | 'upcoming' {
  const currentIndex = phaseOrder.indexOf(electionStatus);
  const phaseIndex = phaseOrder.indexOf(phaseKey);

  if (electionStatus === 'closed') return 'done';
  // Candidature is open during registration phase too
  if (phaseKey === 'candidacy' && electionStatus === 'registration') return 'active';
  if (phaseIndex < currentIndex) return 'done';
  if (phaseIndex === currentIndex) return 'active';
  return 'upcoming';
}

export function PhaseTimeline({ electionId, electionStatus }: { electionId: number; electionStatus: string }) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Phases de l&apos;élection</h2>
      <div className="flex items-start justify-between relative">
        {/* Connecting line */}
        <div className="absolute top-5 left-[10%] right-[10%] h-0.5 bg-gray-200 z-0" />

        {phases.map((phase) => {
          const status = getPhaseStatus(phase.key, electionStatus);
          return (
            <Link
              key={phase.key}
              href={`/elections/${electionId}/${phase.path}`}
              className="flex flex-col items-center relative z-10 group flex-1"
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold transition-all ${
                  status === 'done'
                    ? 'bg-hcte text-white'
                    : status === 'active'
                    ? 'bg-yellow-500 text-white ring-4 ring-yellow-200 animate-pulse'
                    : 'bg-gray-200 text-gray-500'
                }`}
              >
                {status === 'done' ? '✓' : phase.icon}
              </div>
              <span
                className={`text-xs mt-2 text-center font-medium transition-colors ${
                  status === 'active'
                    ? 'text-yellow-600'
                    : status === 'done'
                    ? 'text-hcte'
                    : 'text-gray-400'
                }`}
              >
                {phase.label}
              </span>
              {status === 'active' && (
                <span className="text-[10px] text-yellow-600 font-semibold mt-0.5">En cours</span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
