'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';
import { Countdown } from '@/components/ui/Countdown';
import type { Election } from '@/types';

// ─── SVG Icons ───

function IconShield() {
  return (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  );
}
function IconLock() {
  return (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  );
}
function IconNoSymbol() {
  return (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
    </svg>
  );
}
function IconReceipt() {
  return (
    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
    </svg>
  );
}
function IconGlobe() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5a17.92 17.92 0 01-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
    </svg>
  );
}
function IconDevice() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
    </svg>
  );
}
function IconClock() {
  return (
    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

const phaseSteps = [
  { num: '1', title: 'Inscription', desc: "Inscrivez-vous sur la liste électorale avec votre pièce d'identité et recevez votre HCTE ID." },
  { num: '2', title: 'Candidature', desc: 'Déposez votre dossier de candidature en ligne : CV, biographie et programme.' },
  { num: '3', title: 'Campagne', desc: 'Découvrez les candidats de votre circonscription et leurs propositions.' },
  { num: '4', title: 'Vote', desc: "Votez de manière sécurisée depuis n'importe où dans le monde." },
  { num: '5', title: 'Résultats', desc: 'Suivez la publication des résultats dès la fin du décompte des voix.' },
];

const securityFeatures = [
  { Icon: IconLock, title: 'Authentification OTP', desc: 'Chaque connexion est vérifiée par un code SMS unique envoyé sur votre téléphone.' },
  { Icon: IconShield, title: 'Vote chiffré', desc: 'Votre vote est protégé par un hash cryptographique unique, impossible à falsifier.' },
  { Icon: IconNoSymbol, title: 'Anti double-vote', desc: "Le système garantit qu'un électeur ne peut voter qu'une seule fois par tour." },
  { Icon: IconReceipt, title: 'Reçu de vote', desc: 'Un reçu numérique unique vous est remis pour vérifier que votre vote a été comptabilisé.' },
];

const statusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: 'En attente', color: 'bg-gray-400' },
  registration: { label: 'Inscriptions ouvertes', color: 'bg-blue-500' },
  candidacy: { label: 'Candidatures ouvertes', color: 'bg-purple-500' },
  campaign: { label: 'Campagne en cours', color: 'bg-orange-500' },
  voting: { label: 'Vote en cours', color: 'bg-hcte' },
  counting: { label: 'Dépouillement', color: 'bg-yellow-500' },
  closed: { label: 'Élection terminée', color: 'bg-gray-500' },
};

const isPending = (s?: string) => s === 'pending';
const isActive = (s?: string) => !!s && s !== 'pending' && s !== 'draft';

export default function HomePage() {
  const [election, setElection] = useState<Election | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterSent, setNewsletterSent] = useState(false);
  const [newsletterLoading, setNewsletterLoading] = useState(false);
  const [newsletterConfirmed, setNewsletterConfirmed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Load the default election from settings, fallback to first available
    api.getSettings()
      .then(async (settings) => {
        const defaultId = settings.data?.default_election_id;
        if (defaultId && defaultId > 0) {
          const r = await api.getElection(defaultId);
          if (r.success && r.data) { setElection(r.data); return; }
        }
        // Fallback
        const r = await api.getElections();
        if (r.success && r.data?.[0]) setElection(r.data[0]);
      })
      .catch((err) => console.error("Request failed:", err))
      .finally(() => setReady(true));

    // Check newsletter confirmation from URL
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('newsletter') === 'confirmed') setNewsletterConfirmed(true);
    }
  }, []);

  const [newsletterMessage, setNewsletterMessage] = useState('');

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewsletterLoading(true);
    setNewsletterMessage('');
    try {
      const result = await api.subscribeNewsletter(newsletterEmail);
      if (result.success) {
        setNewsletterSent(true);
        setNewsletterMessage(result.message || 'Un email de confirmation vous a été envoyé.');
      } else {
        setNewsletterMessage(result.message || 'Erreur lors de l\'inscription.');
      }
    } catch {
      setNewsletterMessage('Erreur réseau. Réessayez.');
    } finally {
      setNewsletterLoading(false);
    }
  };

  const status = election ? statusConfig[election.status] : null;
  const electionLink = election ? `/elections/${election.id}` : '/elections';

  return (
    <>
      <Navbar />
      <main className="flex-1 w-full overflow-x-hidden">

        {/* Newsletter confirmation banner */}
        {newsletterConfirmed && (
          <div className="bg-hcte text-white px-4 py-3 text-center text-sm">
            <span className="font-medium">Inscription confirmée !</span> Bienvenue sur la Newsletter du Ministère des Affaires Étrangères du Togo.
            <button onClick={() => setNewsletterConfirmed(false)} className="ml-3 text-white/70 hover:text-white">✕</button>
          </div>
        )}

        {/* ═══ HERO ═══ */}
        <section className="relative overflow-hidden text-white" style={{ background: 'linear-gradient(135deg, #013d35 0%, #016655 35%, #018a72 70%, #01a88a 100%)' }}>
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute -top-20 -right-20 w-96 h-96 rounded-full opacity-10 animate-pulse" style={{ background: 'radial-gradient(circle, white 0%, transparent 70%)' }} />
            <div className="absolute -bottom-32 -left-32 w-[500px] h-[500px] rounded-full opacity-5 animate-pulse" style={{ background: 'radial-gradient(circle, white 0%, transparent 70%)', animationDelay: '1.5s' }} />
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 md:py-28">

              {/* ── MODE EN ATTENTE (pending) ── */}
              {isPending(election?.status) && election && (
                <div className="flex flex-col md:flex-row items-center gap-12 md:gap-16">
                  {/* Gauche: Texte + Newsletter */}
                  <div className="flex-1 text-center md:text-left">
                    <h1 className="max-w-4xl text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight text-balance">
                      Bienvenue sur la plateforme
                      <br />
                      <span style={{ color: '#f0c040' }}>Électorale du HCTE</span>
                    </h1>
                    <p className="text-lg md:text-xl text-white/80 mb-8 leading-relaxed">
                      Le processus électoral n&apos;a pas encore démarré. Restez informé(e) pour ne rien manquer.
                    </p>

                    {/* Newsletter */}
                    <div className="max-w-md md:mr-auto">
                      {newsletterSent ? (
                        <div className="backdrop-blur-sm rounded-xl p-5 text-center" style={{ background: 'color-mix(in oklab, #000000 12%, transparent)', border: '1px solid color-mix(in oklab, #ffffff 12%, transparent)' }}>
                          <svg className="w-8 h-8 text-yellow-400 mx-auto mb-2" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <p className="text-white font-medium">{newsletterMessage || 'Merci ! Vérifiez votre boîte email pour confirmer votre abonnement.'}</p>
                        </div>
                      ) : (
                        <form onSubmit={handleNewsletter} className="flex flex-col sm:flex-row gap-3">
                          <input
                            type="email"
                            value={newsletterEmail}
                            onChange={e => setNewsletterEmail(e.target.value)}
                            placeholder="Votre adresse email"
                            required
                            className="flex-1 backdrop-blur-sm text-white placeholder:text-white/40 rounded-xl px-4 py-3 focus:ring-2 focus:ring-yellow-400 focus:border-transparent outline-none"
                            style={{ background: 'color-mix(in oklab, #000000 12%, transparent)', border: '1px solid color-mix(in oklab, #ffffff 12%, transparent)' }}
                          />
                          <button type="submit" disabled={newsletterLoading}
                            className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-6 py-3 rounded-xl transition-all hover:scale-105 whitespace-nowrap disabled:opacity-50">
                            {newsletterLoading ? 'Envoi...' : 'Me tenir informé(e)'}
                          </button>
                        </form>
                      )}
                      <p className="text-white/40 text-xs mt-3">
                        Recevez une notification dès l&apos;ouverture des inscriptions.
                      </p>
                    </div>
                  </div>

                  {/* Droite: Countdown */}
                  <div className="flex-1 flex justify-center">
                    <div className="backdrop-blur-sm rounded-2xl px-8 py-8 w-full max-w-md" style={{ background: 'color-mix(in oklab, #000000 15%, transparent)', border: '1px solid color-mix(in oklab, #ffffff 12%, transparent)' }}>
                      <p className="text-white/60 text-sm mb-1 text-center">Lancement du processus</p>
                      <p className="text-2xl font-bold mb-6 text-center">{election.name}</p>
                      {election.start_date && (
                        <>
                          <Countdown targetDate={election.start_date} />
                          <div className="flex items-center justify-center gap-2 text-white/50 mt-5">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                            </svg>
                            <span className="text-xs">
                              Début prévu le {new Date(election.start_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                </div>
              )}

              {/* ── MODE ACTIF (inscriptions, candidatures, vote...) ── */}
              {isActive(election?.status) && (
                <div className="text-center max-w-4xl mx-auto">
                  <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight text-balance">
                    Bienvenue sur la plateforme
                    <br />
                    <span style={{ color: '#f0c040' }}>Électorale du HCTE</span>
                  </h1>
                  <p className="text-lg md:text-xl text-white/80 mb-4 max-w-2xl mx-auto leading-relaxed">
                    Le Haut Conseil des Togolais de l&apos;Extérieur organise les élections de ses représentants.
                    Inscrivez-vous, candidatez et votez depuis n&apos;importe où dans le monde.
                  </p>

                  {election && (
                    <div className="inline-block bg-white/10 backdrop-blur-sm border border-white/20 rounded-xl px-6 py-3 mb-8">
                      <p className="text-white/70 text-sm">Élection en cours</p>
                      <p className="text-xl font-bold">{election.name}</p>
                      {election.start_date && election.end_date && (
                        <p className="text-white/60 text-sm mt-1">
                          Du {new Date(election.start_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })} au{' '}
                          {new Date(election.end_date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-4 justify-center mt-6">
                    {(election?.status === 'registration' || election?.status === 'candidacy') && (
                      <>
                        <Link href={`${electionLink}/inscription`}
                          className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg shadow-yellow-500/20">
                          Je veux être électeur
                        </Link>
                        <Link href={`${electionLink}/candidature`}
                          className="bg-white/10 hover:bg-white/20 text-white border border-white/30 font-semibold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 backdrop-blur-sm">
                          Je veux être candidat
                        </Link>
                      </>
                    )}
                    {election?.status === 'campaign' && (
                      <Link href={`${electionLink}/campagne`}
                        className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg shadow-yellow-500/20">
                        Découvrir les candidats
                      </Link>
                    )}
                    {election?.status === 'voting' && (
                      <Link href={`${electionLink}/vote`}
                        className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg shadow-yellow-500/20 animate-pulse">
                        Voter maintenant
                      </Link>
                    )}
                    {(election?.status === 'counting' || election?.status === 'closed') && (
                      <Link href={`${electionLink}/resultats`}
                        className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg shadow-yellow-500/20">
                        Consulter les résultats
                      </Link>
                    )}
                    <Link href={electionLink}
                      className="bg-white/10 hover:bg-white/20 text-white border border-white/30 font-semibold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 backdrop-blur-sm">
                      En savoir plus
                    </Link>
                  </div>

                  {/* Bloc stats retiré : exposait des compteurs publics
                      (circonscriptions, pays, électeurs inscrits) que l'on
                      ne souhaite plus diffuser sans authentification. */}
                </div>
              )}

              {/* Chargement */}
              {!ready && (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white/50" />
                </div>
              )}

              {/* Mode sans élection */}
              {ready && !election && (
                <div className="text-center max-w-5xl mx-auto px-2">
                  <h1 className="mx-auto max-w-5xl text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight mb-6 leading-tight text-balance">
                    Bienvenue sur la plateforme
                    <br />
                    <span style={{ color: '#f0c040' }}>Électorale du HCTE</span>
                  </h1>
                  <p className="text-lg text-white/70 max-w-2xl mx-auto">
                    Aucune élection n&apos;est programmée pour le moment.
                  </p>
                </div>
              )}
          </div>

          <div className="absolute bottom-0 left-0 right-0">
            <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
              <path d="M0 60L60 52C120 44 240 28 360 24C480 20 600 28 720 32C840 36 960 36 1080 32C1200 28 1320 20 1380 16L1440 12V60H0Z" fill="#f9fafb"/>
            </svg>
          </div>
        </section>

        {/* ═══ Sections visibles uniquement quand le processus est actif ═══ */}
        {isActive(election?.status) && (<>

        {/* ═══ LES 5 PHASES ═══ */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Un processus électoral en <span className="text-hcte">5 étapes</span>
              </h2>
              <p className="text-gray-600 max-w-2xl mx-auto">
                De l&apos;inscription au résultat final, chaque phase est transparente, sécurisée et accessible.
              </p>
            </div>

            <div className="relative">
              <div className="hidden md:block absolute top-8 left-[10%] right-[10%] h-0.5 bg-hcte-100 z-0" />
              <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
                {phaseSteps.map((phase) => (
                  <div key={phase.num} className="relative text-center group">
                    <div className="w-16 h-16 bg-white border-2 border-hcte rounded-full flex items-center justify-center mx-auto mb-4 text-hcte text-xl font-bold relative z-10 group-hover:bg-hcte group-hover:text-white transition-colors shadow-sm">
                      {phase.num}
                    </div>
                    <h3 className="font-semibold text-gray-900 mb-2">{phase.title}</h3>
                    <p className="text-sm text-gray-500 leading-relaxed">{phase.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {election && (
              <div className="text-center mt-12">
                <Link href={`${electionLink}/inscription`}
                  className="inline-block bg-hcte hover:bg-hcte-light text-white font-semibold px-8 py-3 rounded-lg transition-colors">
                  Commencer mon inscription
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* ═══ SÉCURITÉ ═══ */}
        <section className="py-20 bg-white">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-16">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                Votre vote est <span className="text-hcte">protégé</span>
              </h2>
              <p className="text-gray-600 max-w-2xl mx-auto">
                La plateforme utilise les technologies les plus avancées pour garantir l&apos;intégrité et la confidentialité de chaque vote.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {securityFeatures.map(({ Icon, title, desc }) => (
                <div key={title} className="bg-gray-50 rounded-xl p-6 hover:shadow-md transition-shadow">
                  <div className="w-14 h-14 bg-hcte-50 rounded-xl flex items-center justify-center text-hcte mb-4">
                    <Icon />
                  </div>
                  <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ CONDITIONS ═══ */}
        <section className="py-20 bg-gray-50">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-12">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">Conditions de participation</h2>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white rounded-xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-hcte-50 rounded-lg flex items-center justify-center text-hcte">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
                    </svg>
                  </div>
                  <h3 className="font-semibold text-hcte text-lg">Pour voter</h3>
                </div>
                <ul className="space-y-3 text-sm text-gray-600">
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Être de nationalité togolaise</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Résider à l&apos;extérieur du Togo</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Être inscrit(e) sur la liste électorale du HCTE</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Disposer d&apos;une pièce d&apos;identité valide</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Avoir un numéro de téléphone actif pour la vérification</span></li>
                </ul>
              </div>

              <div className="bg-white rounded-xl p-6 shadow-sm">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-hcte-50 rounded-lg flex items-center justify-center text-hcte">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
                    </svg>
                  </div>
                  <h3 className="font-semibold text-hcte text-lg">Pour être candidat(e)</h3>
                </div>
                <ul className="space-y-3 text-sm text-gray-600">
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Remplir toutes les conditions d&apos;électeur</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Résider dans le pays de la circonscription depuis au moins 5 ans</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Fournir CV, lettre de motivation et recommandation</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Présenter un programme pour la diaspora</span></li>
                  <li className="flex items-start gap-2"><span className="text-hcte mt-0.5">✓</span><span>Dossier validé par la commission électorale</span></li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ CTA FINAL ═══ */}
        <section className="py-20 text-white" style={{ background: 'linear-gradient(135deg, #013d35 0%, #016655 50%, #018a72 100%)' }}>
          <div className="max-w-3xl mx-auto px-4 text-center">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">Prêt(e) à participer ?</h2>
            <p className="text-white/80 text-lg mb-8">
              Rejoignez des milliers de Togolais de l&apos;extérieur et faites entendre votre voix.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              {election?.status === 'registration' && (
                <Link href={`${electionLink}/inscription`}
                  className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg">
                  S&apos;inscrire maintenant
                </Link>
              )}
              {election?.status === 'candidacy' && (
                <Link href={`${electionLink}/candidature`}
                  className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg">
                  Déposer ma candidature
                </Link>
              )}
              {election?.status === 'voting' && (
                <Link href={`${electionLink}/vote`}
                  className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg">
                  Voter maintenant
                </Link>
              )}
              {(election?.status === 'counting' || election?.status === 'closed') && (
                <Link href={`${electionLink}/resultats`}
                  className="bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-bold px-8 py-4 rounded-xl text-lg transition-all hover:scale-105 shadow-lg">
                  Voir les résultats
                </Link>
              )}
              <Link href="/auth"
                className="bg-white/10 hover:bg-white/20 text-white border border-white/30 font-semibold px-8 py-4 rounded-xl text-lg transition-all backdrop-blur-sm">
                J&apos;ai déjà un compte
              </Link>
            </div>
          </div>
        </section>

        </>)}
      </main>
    </>
  );
}
