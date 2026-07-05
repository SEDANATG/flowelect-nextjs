'use client';

import { useState, useEffect, use } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

interface BlogPostFull {
  id: number;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  thumbnail: string;
  date: string;
  author: string;
  categories: string[];
  related: { id: number; title: string; slug: string; thumbnail: string; date: string }[];
}

function ArticleCover({
  title,
  category,
  thumbnail,
  compact = false,
}: {
  title?: string;
  category?: string;
  thumbnail?: string;
  compact?: boolean;
}) {
  if (thumbnail) {
    return (
      <div className={`${compact ? 'h-40' : 'h-64 md:h-96'} overflow-hidden bg-gray-100`}>
        <img src={thumbnail} alt="" className="h-full w-full object-cover" />
      </div>
    );
  }

  return (
    <div className={`${compact ? 'h-40' : 'h-64 md:h-96'} relative overflow-hidden bg-[#0b6f61]`}>
      <div className="absolute inset-0" style={{ background: 'linear-gradient(135deg, #005b4f 0%, #087968 52%, #f2b600 140%)' }} />
      <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full bg-white/14" />
      <div className="absolute bottom-[-110px] left-12 h-72 w-72 rounded-full bg-black/10" />
      <div className="relative flex h-full flex-col justify-between p-7 text-white">
        <span className="w-fit rounded-full bg-white/15 px-4 py-1.5 text-sm font-bold uppercase tracking-wide">
          HCTE 2026
        </span>
        <div>
          {category && <span className="mb-3 block text-sm font-semibold text-white/75">{category}</span>}
          {!compact && (
            <span className="block max-w-xl text-3xl font-bold leading-tight md:text-4xl">
              Centre d’information électorale
            </span>
          )}
          {compact && title && (
            <span className="block max-w-xs text-xl font-bold leading-tight">
              {title}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function ShareLinks({ title }: { title: string }) {
  const url = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className="flex gap-3">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#25D366] text-white transition-opacity hover:opacity-90"
        aria-label="Partager sur WhatsApp"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
        </svg>
      </a>
      <a
        href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-900 text-white transition-opacity hover:opacity-90"
        aria-label="Partager sur X"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      </a>
      <a
        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1877F2] text-white transition-opacity hover:opacity-90"
        aria-label="Partager sur Facebook"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      </a>
    </div>
  );
}

export default function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const [post, setPost] = useState<BlogPostFull | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getBlogPost(slug)
      .then(r => {
        if (r.success && r.data) setPost(r.data);
      })
      .catch((err) => console.error('Request failed:', err))
      .finally(() => setLoading(false));
  }, [slug]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 px-4 py-14">
          <div className="mx-auto max-w-5xl animate-pulse rounded-2xl bg-white p-10 shadow-sm">
            <div className="h-72 rounded-xl bg-gray-100" />
            <div className="mt-8 h-10 w-2/3 rounded bg-gray-100" />
            <div className="mt-4 h-5 w-1/2 rounded bg-gray-100" />
          </div>
        </main>
      </>
    );
  }

  if (!post) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Article introuvable</h1>
            <Link href="/blog" className="text-hcte hover:text-hcte-light transition-colors">Retour aux actualités</Link>
          </div>
        </main>
      </>
    );
  }

  const primaryCategory = post.categories[0] || 'Actualité';
  const author = post.author || 'Équipe HCTE';

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
            <Link href="/blog" className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-hcte transition-colors hover:text-hcte-light">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.7} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              Retour aux actualités
            </Link>

            <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100">
              <ArticleCover category={primaryCategory} thumbnail={post.thumbnail} />
              <div className="p-7 md:p-10">
                <div className="mb-5 flex flex-wrap gap-2">
                  {post.categories.map(cat => (
                    <span key={cat} className="rounded-full bg-hcte-50 px-3 py-1 text-xs font-bold text-hcte">
                      {cat}
                    </span>
                  ))}
                </div>

                <h1 className="max-w-4xl text-4xl font-bold leading-tight tracking-tight text-gray-900 md:text-5xl">
                  {post.title}
                </h1>

                <p className="mt-5 max-w-3xl text-lg leading-8 text-gray-600">{post.excerpt}</p>

                <div className="mt-7 flex flex-wrap items-center gap-3 text-sm text-gray-500">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-hcte-50 text-sm font-bold text-hcte">
                    {author.charAt(0)}
                  </div>
                  <span className="font-semibold text-gray-700">{author}</span>
                  <span>·</span>
                  <time>{formatDate(post.date)}</time>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:px-8">
          <article className="rounded-2xl bg-white p-7 shadow-sm ring-1 ring-gray-100 md:p-10">
            <div
              className="max-w-none text-lg leading-8 text-gray-700
                [&_h2]:mt-10 [&_h2]:border-l-4 [&_h2]:border-hcte [&_h2]:pl-4 [&_h2]:text-2xl [&_h2]:font-bold [&_h2]:leading-snug [&_h2]:text-gray-900
                [&_h2:first-child]:mt-0
                [&_h3]:mt-8 [&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-gray-900
                [&_p]:mt-5 [&_p]:text-gray-700
                [&_ul]:mt-6 [&_ul]:grid [&_ul]:gap-3 [&_ul]:rounded-xl [&_ul]:bg-hcte-50/60 [&_ul]:p-5
                [&_li]:relative [&_li]:pl-7 [&_li]:text-gray-700
                [&_li]:before:absolute [&_li]:before:left-0 [&_li]:before:top-3 [&_li]:before:h-2 [&_li]:before:w-2 [&_li]:before:rounded-full [&_li]:before:bg-hcte
                [&_strong]:font-bold [&_strong]:text-gray-900
                [&_a]:font-semibold [&_a]:text-hcte [&_a]:underline-offset-4 hover:[&_a]:underline"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(post.content) }}
            />
          </article>

          <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-gray-100">
              <p className="text-sm font-bold uppercase tracking-wide text-gray-400">Partager</p>
              <div className="mt-4">
                <ShareLinks title={post.title} />
              </div>
            </div>

            <div className="rounded-2xl bg-[#0b6f61] p-5 text-white shadow-sm">
              <p className="text-sm font-bold uppercase tracking-wide text-white/60">HCTE 2026</p>
              <p className="mt-3 text-lg font-bold leading-snug">Informations utiles pour une participation responsable.</p>
            </div>
          </aside>
        </div>

        {post.related.length > 0 && (
          <section className="bg-gray-50 pb-14">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="mb-6 flex items-end justify-between gap-4">
                <div>
                  <span className="text-sm font-bold uppercase tracking-wide text-hcte">Continuer la lecture</span>
                  <h2 className="mt-2 text-2xl font-bold text-gray-900">Articles similaires</h2>
                </div>
                <Link href="/blog" className="hidden text-sm font-semibold text-hcte hover:text-hcte-light sm:inline">
                  Toutes les actualités
                </Link>
              </div>
              <div className="grid md:grid-cols-3 gap-6">
                {post.related.map(rp => (
                  <Link key={rp.id} href={`/blog/${rp.slug}`} className="group">
                    <article className="overflow-hidden rounded-xl bg-white shadow-sm transition-shadow hover:shadow-md">
                      <ArticleCover title={rp.title} thumbnail={rp.thumbnail} compact />
                      <div className="p-5">
                        <h3 className="mb-3 line-clamp-2 text-lg font-bold leading-snug text-gray-900 transition-colors group-hover:text-hcte">
                          {rp.title}
                        </h3>
                        <time className="text-xs text-gray-400">{formatDate(rp.date)}</time>
                      </div>
                    </article>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </main>
    </>
  );
}
