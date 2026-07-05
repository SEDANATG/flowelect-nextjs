'use client';

import { useState, useEffect, useMemo, use } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { StepIndicator } from '@/components/elections/StepIndicator';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import { api } from '@/lib/api';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import type { Candidate, Constituency } from '@/types';

export default function CampagnePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const electionId = parseInt(id, 10);

  const [constituencies, setConstituencies] = useState<Constituency[]>([]);
  const [selectedCirc, setSelectedCirc] = useState('');
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState<Candidate | null>(null);

  const circOptions = useMemo(
    () => constituencies.map(c => ({ value: c.code, label: c.name })),
    [constituencies]
  );

  useEffect(() => {
    api.getConstituencies().then(r => {
      if (r.success && r.data) setConstituencies(r.data);
    }).catch((err) => console.error("Request failed:", err));
  }, []);

  useEffect(() => {
    if (!selectedCirc) { setCandidates([]); return; }
    setLoading(true);
    api.getCandidatesByCirconscription(selectedCirc).then(r => {
      if (r.success && r.data) setCandidates(r.data);
    }).catch((err) => console.error("Request failed:", err)).finally(() => setLoading(false));
  }, [selectedCirc]);

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-5xl mx-auto px-4 py-12">
          <StepIndicator currentPhase="campaign" currentStep="Campagne électorale" />

          <div className="bg-white rounded-xl shadow-sm p-8 mb-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Candidats par circonscription</h1>
            <p className="text-gray-600 mb-6">Sélectionnez une circonscription pour voir les candidats dans l&apos;ordre du bulletin de vote.</p>

            <SearchableSelect
              options={circOptions}
              value={selectedCirc}
              onChange={setSelectedCirc}
              placeholder="Choisir une circonscription"
              className="w-full md:w-96"
            />
          </div>

          {loading && (
            <div className="flex justify-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-hcte" />
            </div>
          )}

          {/* Liste des candidats avec numéro d'ordre */}
          {!loading && candidates.length > 0 && (
            <div className="space-y-4">
              <p className="text-sm text-gray-500">{candidates.length} candidat(s) — ordre du bulletin de vote</p>
              {candidates.map((candidate, index) => (
                <div key={candidate.id}
                  onClick={() => setSelectedCandidate(candidate)}
                  className="bg-white rounded-xl shadow-sm p-6 cursor-pointer hover:shadow-md transition-all flex items-center gap-6">
                  {/* Numéro d'ordre */}
                  <div className="w-12 h-12 bg-hcte text-white rounded-full flex items-center justify-center font-bold text-lg shrink-0">
                    {candidate.list_position || index + 1}
                  </div>

                  {/* Photo */}
                  {candidate.picture ? (
                    <img src={candidate.picture} alt="" className="w-16 h-16 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-hcte-50 flex items-center justify-center text-hcte font-bold text-lg shrink-0">
                      {candidate.first_name?.[0]}{candidate.last_name?.[0]}
                    </div>
                  )}

                  {/* Infos */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 text-lg">{candidate.last_name} {candidate.first_name}</h3>
                    <p className="text-sm text-hcte">{candidate.occupation}</p>
                    {candidate.description && (
                      <p className="text-sm text-gray-500 mt-1 line-clamp-2">{candidate.description.replace(/<[^>]+>/g, '')}</p>
                    )}
                  </div>

                  <svg className="w-5 h-5 text-gray-400 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                  </svg>
                </div>
              ))}
            </div>
          )}

          {!loading && selectedCirc && candidates.length === 0 && (
            <div className="text-center py-16 text-gray-500">
              Aucun candidat validé pour cette circonscription.
            </div>
          )}

          {/* Modal détail candidat */}
          {selectedCandidate && (
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedCandidate(null)}>
              <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-8" onClick={e => e.stopPropagation()}>
                <div className="flex items-start gap-4 mb-6">
                  <div className="w-10 h-10 bg-hcte text-white rounded-full flex items-center justify-center font-bold shrink-0">
                    {selectedCandidate.list_position}
                  </div>
                  {selectedCandidate.picture ? (
                    <img src={selectedCandidate.picture} alt="" className="w-20 h-20 rounded-full object-cover" />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-hcte-50 flex items-center justify-center text-hcte font-bold text-xl">
                      {selectedCandidate.first_name?.[0]}{selectedCandidate.last_name?.[0]}
                    </div>
                  )}
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">{selectedCandidate.last_name} {selectedCandidate.first_name}</h2>
                    <p className="text-hcte font-medium">{selectedCandidate.occupation}</p>
                    <p className="text-sm text-gray-500">N° {selectedCandidate.list_position} sur le bulletin — {selectedCandidate.circonscription}</p>
                  </div>
                </div>
                {selectedCandidate.description && (
                  <div className="prose prose-sm max-w-none text-gray-700" dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedCandidate.description) }} />
                )}
                <button onClick={() => setSelectedCandidate(null)}
                  className="mt-6 w-full bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium py-2.5 rounded-lg transition-colors">
                  Fermer
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
