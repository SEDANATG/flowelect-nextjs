'use client';

import { useEffect, useMemo, useState } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';
import type { DownloadResource } from '@/types';

const typeStyles: Record<string, string> = {
  HTML: 'bg-emerald-50 text-hcte border-emerald-100',
  TXT: 'bg-slate-100 text-slate-700 border-slate-200',
  PDF: 'bg-red-50 text-red-700 border-red-100',
  DOC: 'bg-blue-50 text-blue-700 border-blue-100',
  DOCX: 'bg-blue-50 text-blue-700 border-blue-100',
  XLS: 'bg-green-50 text-green-700 border-green-100',
  XLSX: 'bg-green-50 text-green-700 border-green-100',
};

function DownloadIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M7.5 10.5L12 15m0 0l4.5-4.5M12 15V3" />
    </svg>
  );
}

function FileIcon({ fileType }: { fileType: string }) {
  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-hcte-50 text-hcte">
      <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5A3.375 3.375 0 0010.125 2.25H6.75A2.25 2.25 0 004.5 4.5v15A2.25 2.25 0 006.75 21h10.5a2.25 2.25 0 002.25-2.25v-4.5z" />
      </svg>
      <span className="sr-only">{fileType}</span>
    </div>
  );
}

function formatUpdatedAt(value: string) {
  if (!value) return 'Mise à jour récente';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return 'Mise à jour récente';

  return `Mis à jour le ${date.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  })}`;
}

function ResourceCard({ resource }: { resource: DownloadResource }) {
  const typeClass = typeStyles[resource.file_type] || 'bg-gray-100 text-gray-700 border-gray-200';

  return (
    <article className="group flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-hcte/30 hover:shadow-md">
      <div className="flex items-start gap-4">
        <FileIcon fileType={resource.file_type} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${typeClass}`}>
              {resource.file_type}
            </span>
            {resource.size && (
              <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[11px] font-semibold text-gray-500">
                {resource.size}
              </span>
            )}
          </div>
          <h2 className="mt-3 text-lg font-bold leading-snug text-gray-900 transition-colors group-hover:text-hcte">
            {resource.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            {resource.description}
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-1 items-end justify-between gap-4 border-t border-gray-100 pt-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-hcte">{resource.category}</p>
          <p className="mt-1 text-xs text-gray-400">{formatUpdatedAt(resource.updated_at)}</p>
        </div>
        <a
          href={resource.file_url}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-hcte px-4 py-2 text-sm font-semibold text-white transition hover:bg-hcte-dark focus:outline-none focus:ring-2 focus:ring-hcte/30 focus:ring-offset-2"
        >
          <DownloadIcon className="h-4 w-4" />
          Télécharger
        </a>
      </div>
    </article>
  );
}

export default function DocumentationPage() {
  const [resources, setResources] = useState<DownloadResource[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [activeCategory, setActiveCategory] = useState('Tous');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getDownloads()
      .then((response) => {
        if (!response.success || !response.data) return;
        setResources(response.data.resources || []);
        setCategories(response.data.categories || []);
      })
      .catch((err) => console.error('Request failed:', err))
      .finally(() => setLoading(false));
  }, []);

  const filteredResources = useMemo(() => {
    if (activeCategory === 'Tous') return resources;
    return resources.filter((resource) => resource.category === activeCategory);
  }, [activeCategory, resources]);

  const featured = resources.find((resource) => resource.featured) || resources[0];
  const totalFiles = resources.length;

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <section className="border-b border-gray-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end lg:px-8">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-hcte">Centre documentaire</p>
              <h1 className="mt-3 max-w-3xl text-4xl font-bold tracking-tight text-gray-900 md:text-5xl">
                Documentation & téléchargements
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-gray-600">
                Retrouvez les guides, fiches pratiques et modèles utiles pour préparer l’inscription, la candidature et le suivi du processus électoral HCTE 2026.
              </p>
            </div>

            <div className="rounded-xl border border-hcte/10 bg-[#eef7f4] p-5">
              <p className="text-sm font-semibold uppercase tracking-wide text-hcte">Disponibles maintenant</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-white/80 p-4">
                  <p className="text-3xl font-bold text-gray-900">{totalFiles}</p>
                  <p className="mt-1 text-xs font-medium text-gray-500">fichiers</p>
                </div>
                <div className="rounded-lg bg-white/80 p-4">
                  <p className="text-3xl font-bold text-gray-900">{categories.length}</p>
                  <p className="mt-1 text-xs font-medium text-gray-500">catégories</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          {loading ? (
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-56 animate-pulse rounded-xl bg-white shadow-sm" />
              ))}
            </div>
          ) : resources.length === 0 ? (
            <div className="rounded-2xl bg-white py-20 text-center shadow-sm">
              <DownloadIcon className="mx-auto h-12 w-12 text-gray-300" />
              <p className="mt-4 text-gray-500">Aucun document disponible pour le moment.</p>
            </div>
          ) : (
            <>
              {featured && (
                <article className="mb-8 overflow-hidden rounded-2xl bg-white shadow-sm md:grid md:grid-cols-[0.9fr_1.1fr]">
                  <div className="relative min-h-64 overflow-hidden bg-hcte">
                    <div className="absolute inset-0 opacity-90" style={{ background: 'linear-gradient(135deg, #005b4f 0%, #087968 55%, #f2b600 145%)' }} />
                    <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-white/15" />
                    <div className="absolute -bottom-24 left-8 h-72 w-72 rounded-full bg-black/10" />
                    <div className="relative flex h-full flex-col justify-between p-8 text-white">
                      <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wide">
                        Document prioritaire
                      </span>
                      <div>
                        <p className="text-sm font-semibold uppercase tracking-wide text-white/80">{featured.category}</p>
                        <h2 className="mt-2 max-w-md text-3xl font-bold leading-tight">{featured.title}</h2>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col justify-center p-7 md:p-9">
                    <p className="text-base leading-7 text-gray-600">{featured.description}</p>
                    <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                      <span className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 font-semibold">{featured.file_type}</span>
                      {featured.size && <span>{featured.size}</span>}
                      <span>{formatUpdatedAt(featured.updated_at)}</span>
                    </div>
                    <a
                      href={featured.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download
                      className="mt-7 inline-flex w-fit items-center gap-2 rounded-lg bg-yellow-500 px-5 py-3 text-sm font-bold text-hcte transition hover:bg-yellow-400 focus:outline-none focus:ring-2 focus:ring-yellow-400/40 focus:ring-offset-2"
                    >
                      <DownloadIcon className="h-4 w-4" />
                      Télécharger le guide
                    </a>
                  </div>
                </article>
              )}

              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-2xl font-bold text-gray-900">Tous les documents</h2>
                  <p className="mt-1 text-sm text-gray-500">Filtrez par catégorie puis téléchargez le fichier souhaité.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {['Tous', ...categories].map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setActiveCategory(category)}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                        activeCategory === category
                          ? 'bg-hcte text-white'
                          : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                {filteredResources.map((resource) => (
                  <ResourceCard key={resource.id} resource={resource} />
                ))}
              </div>
            </>
          )}
        </section>
      </main>
    </>
  );
}
