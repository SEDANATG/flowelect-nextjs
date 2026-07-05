'use client';

import { useState, useEffect, use } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { StepIndicator } from '@/components/elections/StepIndicator';
import { api } from '@/lib/api';
import type { Election, ElectionResults } from '@/types';

export default function ResultatsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const electionId = parseInt(id, 10);

  const [election, setElection] = useState<Election | null>(null);
  const [results, setResults] = useState<ElectionResults | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const [electionRes, resultsRes] = await Promise.all([
          api.getElection(electionId),
          api.getResults(electionId),
        ]);

        if (electionRes.success && electionRes.data) {
          setElection(electionRes.data);
        }
        if (resultsRes.success && resultsRes.data) {
          setResults(resultsRes.data);
        }
      } catch (err: unknown) {
        const axiosError = err as { response?: { data?: { message?: string } } };
        setError(axiosError.response?.data?.message || 'Les résultats ne sont pas encore disponibles.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [electionId]);

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-12">
          <StepIndicator currentPhase={election?.status || 'counting'} currentStep="Publication des résultats" />

          <div className="bg-white rounded-xl shadow-sm p-8 mb-8">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Résultats</h1>
            <p className="text-gray-600">{election?.name || 'Chargement...'}</p>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-hcte" />
            </div>
          ) : error ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-8 text-center">
              <p className="text-yellow-800 text-lg">{error}</p>
              <p className="text-yellow-600 text-sm mt-2">Les résultats seront publiés après le dépouillement.</p>
            </div>
          ) : results ? (
            <>
              {/* Stats */}
              <div className="bg-white rounded-xl shadow-sm p-6 mb-8">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="text-sm text-gray-500">Total des votes</p>
                    <p className="text-3xl font-bold text-gray-900">{results.total_votes.toLocaleString('fr-FR')}</p>
                  </div>
                  <div className={`px-4 py-2 rounded-full text-sm font-medium ${
                    results.status === 'closed' ? 'bg-hcte-50 text-hcte' : 'bg-yellow-100 text-yellow-700'
                  }`}>
                    {results.status === 'closed' ? 'Résultats définitifs' : 'Dépouillement en cours'}
                  </div>
                </div>
              </div>

              {/* Results table */}
              <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                  <h2 className="text-lg font-semibold text-gray-900">Classement</h2>
                </div>
                <div className="divide-y divide-gray-100">
                  {results.results.map((r, index) => (
                    <div key={r.candidate_id} className={`flex items-center gap-4 px-6 py-4 ${index === 0 ? 'bg-hcte-50' : ''}`}>
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        index === 0 ? 'bg-hcte text-white' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {index + 1}
                      </div>
                      <div className="flex-1">
                        <p className={`font-semibold ${index === 0 ? 'text-hcte-dark' : 'text-gray-900'}`}>
                          {r.last_name} {r.first_name}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-gray-900">{r.vote_count.toLocaleString('fr-FR')} voix</p>
                        <p className="text-sm text-gray-500">{r.percentage}%</p>
                      </div>
                      <div className="w-32 hidden sm:block">
                        <div className="w-full bg-gray-200 rounded-full h-2.5">
                          <div
                            className={`h-2.5 rounded-full ${index === 0 ? 'bg-hcte' : 'bg-gray-400'}`}
                            style={{ width: `${r.percentage}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : null}
        </div>
      </main>
    </>
  );
}
