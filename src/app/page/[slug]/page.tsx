'use client';

import { useState, useEffect, use } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

interface WPPage {
  id: number;
  title: string;
  content: string;
  slug: string;
}

const fallbackPages: Record<string, WPPage> = {
  'politique-de-confidentialite': {
    id: 0,
    slug: 'politique-de-confidentialite',
    title: 'Politique de confidentialité',
    content: `
      <p>La plateforme HCTE 2026 protège les informations personnelles collectées dans le cadre du processus électoral des Togolais de l’extérieur.</p>
      <h2>Données collectées</h2>
      <p>Les données traitées peuvent inclure l’identité, le numéro de téléphone, l’adresse email, le pays de résidence, les justificatifs transmis, les informations de candidature et les éléments nécessaires à l’authentification.</p>
      <h2>Finalités du traitement</h2>
      <p>Ces données sont utilisées pour vérifier l’éligibilité, gérer l’inscription électorale, traiter les candidatures, sécuriser le vote, assurer le support aux électeurs et produire les informations nécessaires au suivi du processus.</p>
      <h2>Sécurité</h2>
      <p>La plateforme applique des mesures de sécurité techniques et organisationnelles afin de limiter l’accès aux seules personnes habilitées et de protéger les données contre l’accès non autorisé, la perte ou l’altération.</p>
      <h2>Conservation</h2>
      <p>Les données sont conservées pendant la durée nécessaire à l’organisation, à l’audit et à la traçabilité du processus électoral, conformément aux obligations applicables.</p>
      <h2>Droits des personnes</h2>
      <p>Chaque utilisateur peut demander l’accès, la rectification ou la mise à jour de ses informations lorsque cela est compatible avec les exigences de sécurité et d’intégrité du scrutin.</p>
      <h2>Assistance</h2>
      <p>Pour toute question relative à la confidentialité ou à l’utilisation de vos données, contactez l’assistance officielle indiquée sur la plateforme.</p>
    `,
  },
  'conditions-utilisation': {
    id: 0,
    slug: 'conditions-utilisation',
    title: 'Conditions d’utilisation',
    content: `
      <p>Les présentes conditions encadrent l’utilisation de la plateforme HCTE 2026 dédiée au processus électoral des Togolais de l’extérieur.</p>
      <h2>Accès à la plateforme</h2>
      <p>L’accès aux services peut nécessiter une authentification par identifiant HCTE, téléphone, code OTP ou tout autre mécanisme de vérification mis en place pour sécuriser le processus.</p>
      <h2>Responsabilités de l’utilisateur</h2>
      <p>L’utilisateur s’engage à fournir des informations exactes, à protéger ses codes d’accès, à ne pas tenter de contourner les contrôles de sécurité et à utiliser la plateforme uniquement dans le cadre prévu.</p>
      <h2>Documents transmis</h2>
      <p>Les pièces justificatives et documents de candidature doivent être lisibles, authentiques et conformes aux exigences publiées pour chaque étape du processus électoral.</p>
      <h2>Disponibilité du service</h2>
      <p>La plateforme peut être temporairement indisponible pour maintenance, correction, mise à jour ou incident technique. Les équipes mettent en œuvre les moyens nécessaires pour rétablir le service dans les meilleurs délais.</p>
      <h2>Sécurité et intégrité</h2>
      <p>Toute tentative de fraude, d’usurpation d’identité, de double inscription, de double vote ou d’altération du fonctionnement de la plateforme peut entraîner la suspension de l’accès et les suites prévues par les règles du processus électoral.</p>
      <h2>Évolution des conditions</h2>
      <p>Ces conditions peuvent être mises à jour afin de refléter l’évolution du service, des règles électorales ou des obligations applicables.</p>
    `,
  },
};

export default function WordPressPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);

  const [page, setPage] = useState<WPPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const result = await api.getPage(slug);
        if (result.success && result.data) {
          setPage(result.data);
        } else {
          const fallback = fallbackPages[slug];
          if (fallback) setPage(fallback);
          else setNotFound(true);
        }
      } catch {
        const fallback = fallbackPages[slug];
        if (fallback) setPage(fallback);
        else setNotFound(true);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [slug]);

  if (loading) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-hcte" />
        </main>
      </>
    );
  }

  if (notFound || !page) {
    return (
      <>
        <Navbar />
        <main className="flex-1 bg-gray-50 flex items-center justify-center">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Page introuvable</h1>
            <p className="text-gray-500">Cette page n&apos;existe pas ou a été supprimée.</p>
          </div>
        </main>
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-8">{page.title}</h1>
          <div
            className="wp-content max-w-none"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.content) }}
          />
        </div>
      </main>
    </>
  );
}
