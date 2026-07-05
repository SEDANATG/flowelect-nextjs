'use client';

import Link from 'next/link';
import type { ElectionRound, VoteRecord } from '@/types';

interface Props {
  electionId: number;
  electionStatus: string;
  activeRound: ElectionRound | null;
  voteRecord: VoteRecord | null;
  voteAvailable: boolean;
}

export function VoteSection({ electionId, electionStatus, activeRound, voteRecord, voteAvailable }: Props) {
  return (
    <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
      <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 mb-4">
        <svg className="w-5 h-5 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        Vote
      </h3>

      {/* Avant la phase de vote */}
      {['pending', 'registration', 'candidacy', 'campaign'].includes(electionStatus) && (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <p className="text-sm text-gray-600">
            {activeRound?.start_date
              ? <>Le vote ouvrira le <strong>{new Date(activeRound.start_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</strong>.</>
              : 'Le vote ouvrira prochainement.'
            }
          </p>
        </div>
      )}

      {/* Phase de vote */}
      {electionStatus === 'voting' && (
        <>
          {voteRecord ? (
            // Déjà voté — afficher le reçu
            <div className="text-center py-4">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <p className="font-semibold text-green-800 mb-2">Vote enregistré</p>
              <p className="text-sm text-gray-500 mb-3">Votre vote a été comptabilisé avec succès.</p>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 inline-block">
                <p className="text-xs text-gray-400 mb-1">Reçu de vote</p>
                <p className="font-mono text-xs text-gray-700 break-all">{voteRecord.hash}</p>
              </div>
              <p className="text-xs text-gray-400 mt-2">
                Voté le {new Date(voteRecord.created).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          ) : voteAvailable ? (
            // Peut voter
            <div className="text-center py-4">
              <p className="text-gray-600 mb-4">Le scrutin est ouvert. Votez pour le candidat de votre choix.</p>
              {activeRound && (
                <p className="text-xs text-gray-400 mb-4">
                  Tour {activeRound.round_number} — jusqu&apos;au {new Date(activeRound.end_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              )}
              <Link href={`/elections/${electionId}/vote`}
                className="inline-block bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-10 py-3.5 rounded-lg text-lg transition-all hover:scale-105 shadow-lg shadow-yellow-500/20">
                Voter maintenant
              </Link>
            </div>
          ) : (
            // Pas de droit de vote
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
              <p className="text-sm text-gray-500">Vous n&apos;avez pas le droit de vote pour cette élection.</p>
            </div>
          )}
        </>
      )}

      {/* Après le vote */}
      {(electionStatus === 'counting' || electionStatus === 'closed') && (
        <div className="text-center py-4">
          {voteRecord && (
            <div className="mb-4">
              <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 border border-green-200 rounded-full px-4 py-1.5 text-sm font-medium mb-3">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Vous avez voté
              </div>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 inline-block">
                <p className="text-xs text-gray-400 mb-1">Reçu de vote</p>
                <p className="font-mono text-xs text-gray-700 break-all">{voteRecord.hash}</p>
              </div>
            </div>
          )}
          <p className="text-sm text-gray-600 mb-4">
            {electionStatus === 'counting' ? 'Les résultats sont en cours de dépouillement.' : 'L\'élection est terminée.'}
          </p>
          <Link href={`/elections/${electionId}/resultats`}
            className="inline-block bg-hcte hover:bg-hcte-light text-white font-semibold px-8 py-2.5 rounded-lg transition-colors">
            Voir les résultats
          </Link>
        </div>
      )}
    </div>
  );
}
