'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

type NavLink = { href: string; label: string; icon: React.ReactNode };

const NavIcon = ({ d }: { d: string }) => (
  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
);

const navLinks: NavLink[] = [
  { href: '/', label: 'Accueil', icon: <NavIcon d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" /> },
  { href: '/elections', label: 'Élections', icon: <NavIcon d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /> },
  { href: '/circonscription', label: 'Ma circonscription', icon: <NavIcon d="M9 6.75 3.75 4.5v14.25L9 21m0-14.25 6-3m-6 3V21m6-17.25 5.25 2.25v14.25L15 18m0-14.25V18m0 0-6 3" /> },
  { href: '/guide', label: 'Guide', icon: <NavIcon d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" /> },
  { href: '/documentation', label: 'Documents', icon: <NavIcon d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5A3.375 3.375 0 0010.125 2.25H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" /> },
  { href: '/blog', label: 'Actualités', icon: <NavIcon d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5M10.5 11.25h.008v.008H10.5v-.008zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm-.375 3.75h.008v.008H10.5V15zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" /> },
];

const dashboardLink: NavLink = {
  href: '/dashboard',
  label: 'Tableau de bord',
  icon: <NavIcon d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />,
};

export function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isActiveLink = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <nav className="bg-hcte text-white shadow-lg relative z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <div className="flex items-center gap-8">
            <Link href="/" className="text-xl font-bold tracking-tight">
              Elections HCTE 2026
            </Link>

            {/* Desktop menu */}
            <div className="hidden md:flex gap-1">
              {navLinks.map(link => (
                <Link key={link.href} href={link.href}
                  className={`px-3 py-1.5 rounded text-sm transition-colors ${
                    isActiveLink(link.href)
                      ? 'text-white font-medium [background:color-mix(in_oklab,#000000_10%,transparent)]'
                      : 'text-white/80 hover:text-white hover:[background:color-mix(in_oklab,#000000_8%,transparent)]'
                  }`}>
                  {link.label}
                </Link>
              ))}
              {isAuthenticated && (
                <Link href={dashboardLink.href}
                  className={`px-3 py-1.5 rounded text-sm transition-colors ${
                    isActiveLink(dashboardLink.href)
                      ? 'text-white font-medium [background:color-mix(in_oklab,#000000_10%,transparent)]'
                      : 'text-white/80 hover:text-white hover:[background:color-mix(in_oklab,#000000_8%,transparent)]'
                  }`}>
                  {dashboardLink.label}
                </Link>
              )}
            </div>
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                <span className="text-xs text-hcte-100 hidden sm:inline font-mono">
                  {user?.hcte_code}
                </span>
                {/* Desktop-only logout — on mobile the drawer has its own. */}
                <button onClick={() => { if (confirm('Voulez-vous vraiment vous déconnecter ?')) logout(); }}
                  className="hidden md:inline-flex bg-hcte-dark hover:bg-hcte-light px-3 py-1.5 rounded text-sm transition-colors">
                  Déconnexion
                </button>
              </>
            ) : (
              <Link href="/auth"
                className="hidden md:inline-flex bg-yellow-500 hover:bg-yellow-400 text-hcte font-medium px-4 py-1.5 rounded transition-colors text-sm">
                Connexion
              </Link>
            )}

            {/* Mobile hamburger */}
            <button onClick={() => setMobileOpen(!mobileOpen)} className="md:hidden p-1">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
                )}
              </svg>
            </button>
          </div>
        </div>

      </div>

      {/* Mobile menu — overlay + drawer */}
      {mobileOpen && (
        <>
          {/* Backdrop */}
          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMobileOpen(false)}
            className="md:hidden fixed inset-0 top-16 bg-black/40 backdrop-blur-[2px] z-40"
          />
          {/* Drawer */}
          <div className="md:hidden absolute left-0 right-0 top-16 z-50 bg-hcte text-white shadow-2xl border-t border-white/15 max-h-[calc(100vh-4rem)] overflow-y-auto">
            {isAuthenticated && (
              <div className="px-4 py-4 border-b border-white/10 bg-hcte-dark/40">
                <p className="text-[11px] uppercase tracking-wider text-white/60">Connecté en tant que</p>
                <p className="text-sm font-mono mt-0.5 truncate">{user?.hcte_code}</p>
              </div>
            )}

            <nav className="py-2">
              {navLinks.map(link => {
                const active = isActiveLink(link.href);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 text-base transition-colors ${
                      active
                        ? 'bg-white/15 font-semibold border-l-4 border-yellow-400 pl-3'
                        : 'hover:bg-white/10 border-l-4 border-transparent'
                    }`}
                  >
                    {link.icon}
                    <span>{link.label}</span>
                  </Link>
                );
              })}
              {isAuthenticated && (() => {
                const active = isActiveLink(dashboardLink.href);
                return (
                  <Link
                    href={dashboardLink.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 text-base transition-colors ${
                      active
                        ? 'bg-white/15 font-semibold border-l-4 border-yellow-400 pl-3'
                        : 'hover:bg-white/10 border-l-4 border-transparent'
                    }`}
                  >
                    {dashboardLink.icon}
                    <span>{dashboardLink.label}</span>
                  </Link>
                );
              })()}
            </nav>

            {/* Action footer */}
            <div className="border-t border-white/10 p-3">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => {
                    if (confirm('Voulez-vous vraiment vous déconnecter ?')) {
                      setMobileOpen(false);
                      logout();
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 bg-hcte-dark hover:bg-hcte-light px-4 py-3 rounded-lg text-sm font-medium transition-colors"
                >
                  <NavIcon d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
                  Déconnexion
                </button>
              ) : (
                <Link
                  href="/auth"
                  onClick={() => setMobileOpen(false)}
                  className="w-full flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-hcte font-semibold px-4 py-3 rounded-lg text-sm transition-colors"
                >
                  Connexion
                </Link>
              )}
            </div>
          </div>
        </>
      )}
    </nav>
  );
}
