'use client';

import { useState, useEffect, useMemo, useCallback, useRef, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

interface GuideFull {
  id: number;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  icon: string;
  audience: string;
}

interface GuideListItem {
  title: string;
  slug: string;
  audience: string;
}

interface TocItem {
  id: string;
  text: string;
  level: number;
}

// ── Content processing (unchanged logic) ──

function processContent(html: string): { processed: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  let counter = 0;
  let content = html;

  const hasStructure = /<h[23]|<ul|<ol|<table/i.test(content);
  if (!hasStructure) content = enhancePlainContent(content);

  content = content.replace(/<h([23])([^>]*)>(.*?)<\/h[23]>/gi, (_match, level, attrs, text) => {
    counter++;
    const cleanText = text.replace(/<[^>]+>/g, '').trim();
    const id = `section-${counter}-${cleanText.toLowerCase().replace(/[^a-zà-ÿ0-9]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '').substring(0, 40)}`;
    toc.push({ id, text: cleanText, level: parseInt(level) });
    return `<h${level}${attrs} id="${id}">${text}</h${level}>`;
  });

  content = content.replace(
    /<(?:p|h[34])([^>]*)>\s*(?:Étape|Etape)\s*(\d+)\s*[:\.]\s*(.*?)<\/(?:p|h[34])>/gi,
    (_m, _a, num, title) =>
      `<div class="guide-step"><div class="guide-step-number">${num}</div><div class="guide-step-content"><strong>${title}</strong></div></div>`
  );

  content = content.replace(
    /<p([^>]*)>\s*(?:Pré-requis|Prérequis|Pre-requis)\s*<\/p>/gi,
    `<div class="guide-prereq-title"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>Pré-requis</div>`
  );

  content = content.replace(
    /<p([^>]*)>\s*(?:NB|Note|Important|Attention)\s*[:\.]\s*(.*?)<\/p>/gi,
    (_m, _a, text) =>
      `<div class="guide-callout"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/></svg><span>${text}</span></div>`
  );

  return { processed: content, toc };
}

function enhancePlainContent(html: string): string {
  let result = html;
  result = result.replace(/<p>\s*<strong>((?:Étape|Etape)\s*\d+\s*[:.].*?)<\/strong>\s*<\/p>/gi, '<h3><strong>$1</strong></h3>');
  result = result.replace(/<p>\s*<strong>([^<]{3,60})<\/strong>\s*<\/p>/gi, '<h3>$1</h3>');
  result = result.replace(/(<p>)\s*[-•]\s*(.*?)(<\/p>)/gi, '<li>$2</li>');
  result = result.replace(/(<li>[\s\S]*?<\/li>)(?=\s*(?:<li>|$))/gi, (match) => {
    if (!match.startsWith('<ul>')) return '<ul class="guide-list">' + match + '</ul>';
    return match;
  });
  result = result.replace(/<\/ul>\s*<ul class="guide-list">/g, '');
  return result;
}

// ── Component ──

export default function GuideDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug: initialSlug } = use(params);
  const router = useRouter();

  const [currentSlug, setCurrentSlug] = useState(initialSlug);
  const [guide, setGuide] = useState<GuideFull | null>(null);
  const [allGuides, setAllGuides] = useState<GuideListItem[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [contentLoading, setContentLoading] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const contentRef = useRef<HTMLDivElement>(null);

  // Load guide list once
  useEffect(() => {
    api.getGuides().then(r => { if (r.success && r.data) setAllGuides(r.data); }).catch((err) => console.error("Request failed:", err));
  }, []);

  // Load guide content (initial + on slug change)
  const loadGuide = useCallback(async (slug: string) => {
    try {
      const r = await api.getGuide(slug);
      if (r.success && r.data) {
        setGuide(r.data);
        // Scroll content to top smoothly
        contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch { /* ignore */ }
  }, []);

  // Initial load
  useEffect(() => {
    loadGuide(initialSlug).finally(() => setInitialLoading(false));
  }, [initialSlug, loadGuide]);

  // SPA navigation: load content without page reload
  const navigateTo = useCallback(async (slug: string) => {
    if (slug === currentSlug) return;
    setContentLoading(true);
    setCurrentSlug(slug);
    // Update URL without full page reload
    router.push(`/guide/${slug}`, { scroll: false });
    await loadGuide(slug);
    setContentLoading(false);
  }, [currentSlug, loadGuide, router]);

  const { processed, toc } = useMemo(() => {
    if (!guide?.content) return { processed: '', toc: [] as TocItem[] };
    return processContent(guide.content);
  }, [guide?.content]);

  // Track active section on scroll
  useEffect(() => {
    if (toc.length === 0) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) setActiveSection(entry.target.id);
      }
    }, { rootMargin: '-80px 0px -70% 0px' });

    toc.forEach(item => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [toc]);

  // Prev / Next
  const currentIdx = allGuides.findIndex(g => g.slug === currentSlug);
  const prev = currentIdx > 0 ? allGuides[currentIdx - 1] : null;
  const next = currentIdx < allGuides.length - 1 ? allGuides[currentIdx + 1] : null;

  if (initialLoading) {
    return (
      <><Navbar /><main className="flex-1 bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-hcte" />
      </main></>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex gap-8">

            {/* ── Sidebar gauche ── */}
            <aside className="hidden lg:block w-64 shrink-0">
              <div className="sticky top-8 bg-white rounded-xl shadow-sm p-5">
                <Link href="/guide" className="text-sm text-hcte hover:text-hcte-light inline-flex items-center gap-1 mb-5">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                  </svg>
                  Tous les guides
                </Link>

                {['electeur', 'candidat'].map(audience => {
                  const items = allGuides.filter(g => g.audience === audience);
                  if (items.length === 0) return null;
                  return (
                    <div key={audience} className="mb-4">
                      <p className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2 px-3">
                        {audience === 'candidat' ? 'Candidat' : 'Électeur'}
                      </p>
                      <nav className="space-y-0.5">
                        {items.map(g => (
                          <button
                            key={g.slug}
                            onClick={() => navigateTo(g.slug)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all text-left ${
                              g.slug === currentSlug
                                ? 'bg-hcte text-white font-medium shadow-sm'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                          >
                            <svg className={`w-4 h-4 shrink-0 ${g.slug === currentSlug ? 'text-white/70' : audience === 'candidat' ? 'text-purple-400' : 'text-blue-400'}`}
                              fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                              {audience === 'candidat' ? (
                                <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                              ) : (
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                              )}
                            </svg>
                            <span className="line-clamp-2 leading-snug">{g.title}</span>
                          </button>
                        ))}
                      </nav>
                    </div>
                  );
                })}
              </div>
            </aside>

            {/* ── Contenu central ── */}
            <article className="flex-1 min-w-0" ref={contentRef}>
              <div className={`bg-white rounded-xl shadow-sm p-8 lg:p-10 transition-opacity duration-300 ${contentLoading ? 'opacity-40' : 'opacity-100'}`}>

                {/* Loading skeleton overlay */}
                {contentLoading && (
                  <div className="absolute inset-0 flex items-center justify-center z-10">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-hcte" />
                  </div>
                )}

                {guide && (
                  <>
                    {/* Breadcrumb + badge */}
                    <div className="flex items-center gap-2 mb-6">
                      <Link href="/guide" className="text-xs text-gray-400 hover:text-hcte">Guide</Link>
                      <span className="text-gray-300">/</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                        guide.audience === 'candidat' ? 'bg-purple-50 text-purple-700' : 'bg-blue-50 text-blue-700'
                      }`}>
                        {guide.audience === 'candidat' ? 'Candidat' : 'Électeur'}
                      </span>
                    </div>

                    <h1 className="text-2xl md:text-3xl font-bold text-gray-900 mb-3">{guide.title}</h1>
                    {guide.excerpt && <p className="text-gray-500 mb-8 text-lg leading-relaxed">{guide.excerpt}</p>}

                    <div className="wp-content max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(processed) }} />
                  </>
                )}
              </div>

              {/* Prev / Next — SPA navigation */}
              <div className="flex justify-between items-center mt-6 gap-4">
                {prev ? (
                  <button onClick={() => navigateTo(prev.slug)}
                    className="flex-1 bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-shadow group text-left">
                    <p className="text-xs text-gray-400 mb-1">← Précédent</p>
                    <p className="text-sm font-medium text-gray-700 group-hover:text-hcte transition-colors line-clamp-1">{prev.title}</p>
                  </button>
                ) : <div className="flex-1" />}
                {next ? (
                  <button onClick={() => navigateTo(next.slug)}
                    className="flex-1 bg-white rounded-lg shadow-sm p-4 hover:shadow-md transition-shadow group text-right">
                    <p className="text-xs text-gray-400 mb-1">Suivant →</p>
                    <p className="text-sm font-medium text-gray-700 group-hover:text-hcte transition-colors line-clamp-1">{next.title}</p>
                  </button>
                ) : <div className="flex-1" />}
              </div>
            </article>

            {/* ── Sidebar droite : TOC ── */}
            {toc.length > 0 && (
              <aside className="hidden xl:block w-56 shrink-0">
                <div className="sticky top-8">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Sur cette page</p>
                  <nav className="space-y-0.5">
                    {toc.map(item => (
                      <a key={item.id} href={`#${item.id}`}
                        className={`block text-sm transition-colors py-1 ${
                          item.level === 3 ? 'pl-4' : ''
                        } ${
                          activeSection === item.id
                            ? 'text-hcte font-medium border-l-2 border-hcte pl-3'
                            : 'text-gray-500 hover:text-gray-900 border-l-2 border-transparent pl-3'
                        }`}>
                        <span className="line-clamp-2">{item.text}</span>
                      </a>
                    ))}
                  </nav>
                </div>
              </aside>
            )}

          </div>
        </div>
      </main>
    </>
  );
}
