'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';

interface BlogPost {
  id: number;
  title: string;
  slug: string;
  excerpt: string;
  thumbnail: string;
  date: string;
  author: string;
  categories: string[];
}

function ArticleVisual({ post, featured = false }: { post: BlogPost; featured?: boolean }) {
  if (post.thumbnail) {
    return (
      <div className={featured ? 'md:w-[42%] overflow-hidden bg-gray-100' : 'overflow-hidden bg-gray-100'}>
        <img
          src={post.thumbnail}
          alt=""
          className={`${featured ? 'h-72 md:h-full' : 'h-44'} w-full object-cover transition-transform duration-300 group-hover:scale-105`}
        />
      </div>
    );
  }

  return (
    <div className={`${featured ? 'md:w-[42%] h-72 md:h-auto' : 'h-44'} relative overflow-hidden bg-[#0b6f61]`}>
      <div className="absolute inset-0 opacity-80" style={{ background: 'linear-gradient(135deg, #005b4f 0%, #087968 52%, #f2b600 140%)' }} />
      <div className="absolute -right-16 -top-16 h-44 w-44 rounded-full bg-white/12" />
      <div className="absolute -bottom-20 left-8 h-56 w-56 rounded-full bg-black/10" />
      <div className="relative flex h-full flex-col justify-between p-6 text-white">
        <span className="w-fit rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide">
          HCTE 2026
        </span>
        <span className="max-w-xs text-xl font-bold leading-tight">
          {post.categories[0] || 'Actualité'}
        </span>
      </div>
    </div>
  );
}

function CategoryPills({ categories, limit = 3 }: { categories: string[]; limit?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {categories.slice(0, limit).map(cat => (
        <span key={cat} className="rounded-full bg-hcte-50 px-3 py-1 text-xs font-semibold text-hcte">
          {cat}
        </span>
      ))}
    </div>
  );
}

export default function BlogPage() {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    setLoading(true);
    api.getBlogPosts(page).then(r => {
      if (r.success) {
        setPosts(r.data || []);
        setTotalPages(r.pages || 1);
      }
    }).catch((err) => console.error("Request failed:", err)).finally(() => setLoading(false));
  }, [page]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="mb-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
            <div>
              <span className="text-sm font-bold uppercase tracking-wide text-hcte">Centre d’information</span>
              <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 md:text-5xl">Actualités HCTE</h1>
              <p className="mt-4 max-w-2xl text-lg leading-8 text-gray-600">
                Suivez les annonces du processus électoral et préparez-vous aux responsabilités de représentation des Togolais de l’extérieur.
              </p>
            </div>
            <div className="rounded-xl border border-hcte/10 bg-white p-5 shadow-sm">
              <p className="text-sm font-semibold uppercase tracking-wide text-gray-400">À lire en priorité</p>
              <div className="mt-3 grid gap-2 text-sm text-gray-600">
                <span>Préparer sa candidature</span>
                <span>Comprendre le rôle d’un délégué pays</span>
                <span>Suivre les étapes du processus électoral</span>
              </div>
            </div>
          </div>

          {loading ? (
            <div className="grid gap-6 md:grid-cols-3">
              {[0, 1, 2].map(item => (
                <div key={item} className="h-72 animate-pulse rounded-xl bg-white shadow-sm" />
              ))}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-2xl bg-white py-20 text-center shadow-sm">
              <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" strokeWidth={1} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M6 7.5h3v3H6v-3z" />
              </svg>
              <p className="text-gray-500">Aucun article pour le moment.</p>
            </div>
          ) : (
            <>
              {/* Featured post (first) */}
              {posts.length > 0 && (
                <Link href={`/blog/${posts[0].slug}`} className="block mb-10 group">
                  <article className="overflow-hidden rounded-2xl bg-white shadow-sm transition-shadow hover:shadow-md md:flex">
                    <ArticleVisual post={posts[0]} featured />
                    <div className="flex min-h-72 flex-1 flex-col justify-center p-8 md:p-10">
                      <CategoryPills categories={posts[0].categories} />
                      <h2 className="mt-4 text-3xl font-bold leading-tight text-gray-900 transition-colors group-hover:text-hcte">
                        {posts[0].title}
                      </h2>
                      <p className="mt-4 text-base leading-7 text-gray-600">{posts[0].excerpt}</p>
                      <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-gray-400">
                        <span className="font-medium text-gray-600">{posts[0].author}</span>
                        <span>·</span>
                        <time>{formatDate(posts[0].date)}</time>
                        <span className="ml-auto font-semibold text-hcte">Lire l’article</span>
                      </div>
                    </div>
                  </article>
                </Link>
              )}

              {/* Grid */}
              {posts.length > 1 && (
                <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {posts.slice(1).map(post => (
                    <Link key={post.id} href={`/blog/${post.slug}`} className="group">
                      <article className="flex h-full flex-col overflow-hidden rounded-xl bg-white shadow-sm transition-shadow hover:shadow-md">
                        <ArticleVisual post={post} />
                        <div className="flex flex-1 flex-col p-5">
                          <CategoryPills categories={post.categories} limit={2} />
                          <h3 className="mt-3 line-clamp-2 text-lg font-bold leading-snug text-gray-900 transition-colors group-hover:text-hcte">
                            {post.title}
                          </h3>
                          <p className="mt-3 line-clamp-3 flex-1 text-sm leading-6 text-gray-500">{post.excerpt}</p>
                          <div className="mt-5 flex items-center gap-2 border-t border-gray-100 pt-4 text-xs text-gray-400">
                            <span className="font-medium text-gray-500">{post.author}</span>
                            <span>·</span>
                            <time>{formatDate(post.date)}</time>
                          </div>
                        </div>
                      </article>
                    </Link>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-12">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                    className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                    Précédent
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                    <button key={p} onClick={() => setPage(p)}
                      className={`w-10 h-10 rounded-lg text-sm font-medium transition-colors ${
                        p === page ? 'bg-hcte text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                      }`}>
                      {p}
                    </button>
                  ))}
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                    className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-gray-200 text-gray-700 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
                    Suivant
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
