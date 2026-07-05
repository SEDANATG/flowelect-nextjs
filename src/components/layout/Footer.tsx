'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { api } from '@/lib/api';

type FooterSettings = {
  org_name: string;
  whatsapp_numbers: string[];
  support_emails: string[];
  support_phones: string[];
};

type FooterLink = {
  href: string;
  label: string;
};

const defaultSettings: FooterSettings = {
  org_name: 'HCTE',
  whatsapp_numbers: ['+22870220000'],
  support_emails: [],
  support_phones: [],
};

const primaryLinks: FooterLink[] = [
  { href: '/', label: 'Accueil' },
  { href: '/elections', label: 'Élections' },
  { href: '/circonscription', label: 'Ma circonscription' },
  { href: '/auth', label: 'Connexion' },
  { href: '/dashboard', label: 'Tableau de bord' },
];

const processLinks: FooterLink[] = [
  { href: '/elections', label: 'Inscription électorale' },
  { href: '/circonscription', label: 'Connaître ma circonscription' },
  { href: '/elections', label: 'Candidature' },
  { href: '/elections', label: 'Campagne' },
  { href: '/elections', label: 'Vote et résultats' },
];

const resourceLinks: FooterLink[] = [
  { href: '/guide', label: 'Guide électeur' },
  { href: '/documentation', label: 'Documentation' },
  { href: '/blog', label: 'Actualités' },
  { href: '/page/politique-de-confidentialite', label: 'Confidentialité' },
  { href: '/page/conditions-utilisation', label: 'Conditions d’utilisation' },
];

function FooterHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-900">
      {children}
    </h2>
  );
}

function FooterNavList({ links }: { links: FooterLink[] }) {
  return (
    <ul className="mt-4 space-y-3">
      {links.map((link) => (
        <li key={`${link.href}-${link.label}`}>
          <Link
            href={link.href}
            className="text-sm text-gray-600 transition-colors hover:text-hcte focus:outline-none focus:ring-2 focus:ring-hcte/30 focus:ring-offset-2 focus:ring-offset-[#eef2f1]"
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ContactLink({ href, label }: FooterLink) {
  return (
    <a
      href={href}
      className="inline-flex max-w-full items-center gap-2 text-sm text-gray-600 transition-colors hover:text-hcte focus:outline-none focus:ring-2 focus:ring-hcte/30 focus:ring-offset-2 focus:ring-offset-[#eef2f1]"
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-yellow-400" />
      <span className="truncate">{label}</span>
    </a>
  );
}

export function Footer() {
  const [settings, setSettings] = useState<FooterSettings>(defaultSettings);

  useEffect(() => {
    api.getSettings()
      .then((response) => {
        if (!response.success || !response.data) return;

        setSettings({
          org_name: response.data.org_name || defaultSettings.org_name,
          whatsapp_numbers: response.data.whatsapp_numbers?.length
            ? response.data.whatsapp_numbers
            : defaultSettings.whatsapp_numbers,
          support_emails: response.data.support_emails || [],
          support_phones: response.data.support_phones || [],
        });
      })
      .catch(() => undefined);
  }, []);

  const year = new Date().getFullYear();
  const firstWhatsApp = settings.whatsapp_numbers[0];
  const whatsappHref = firstWhatsApp
    ? `https://wa.me/${firstWhatsApp.replace(/[^0-9]/g, '')}`
    : null;

  return (
    <footer className="relative overflow-hidden bg-[#eef2f1] text-gray-900">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <div className="absolute -right-24 top-10 h-72 w-72 rounded-full bg-hcte-light/10 blur-3xl" />
        <div className="absolute -left-28 bottom-16 h-80 w-80 rounded-full bg-yellow-300/20 blur-3xl" />
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'linear-gradient(115deg, transparent 0%, transparent 42%, rgba(1,102,85,0.12) 42.2%, transparent 42.8%, transparent 100%), linear-gradient(155deg, transparent 0%, transparent 58%, rgba(1,102,85,0.08) 58.2%, transparent 58.8%, transparent 100%)',
          }}
        />
        <div
          className="absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, rgba(1,77,68,0.14) 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />
      </div>

      <div className="relative border-b border-gray-300/70 bg-[#e2e8e6]/90">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-hcte">
              Plateforme officielle
            </p>
            <p className="mt-1 text-lg font-semibold">
              Élections HCTE 2026
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <span className="rounded border border-gray-300 bg-white/60 px-3 py-1.5 text-gray-700">
              Inscription
            </span>
            <span className="rounded border border-gray-300 bg-white/60 px-3 py-1.5 text-gray-700">
              Candidature
            </span>
            <span className="rounded border border-gray-300 bg-white/60 px-3 py-1.5 text-gray-700">
              Vote sécurisé
            </span>
            <span className="rounded border border-gray-300 bg-white/60 px-3 py-1.5 text-gray-700">
              Résultats
            </span>
          </div>
        </div>
      </div>

      <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-[1.35fr_0.85fr_0.85fr_1fr]">
          <section>
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-white p-2">
                <Image
                  src="/images/logo-hcte.jpeg"
                  alt="Logo HCTE"
                  width={96}
                  height={96}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-base font-semibold">
                  Haut Conseil des Togolais de l’Extérieur
                </p>
                <p className="mt-2 max-w-md text-sm leading-6 text-gray-600">
                  Service numérique électoral pour informer, accompagner et sécuriser la participation des Togolais de l’extérieur.
                </p>
              </div>
            </div>

            <div className="mt-6 flex items-center gap-4 border-t border-gray-300/70 pt-6">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded bg-white p-2">
                <Image
                  src="/images/blason-togo.png"
                  alt="Blason de la République Togolaise"
                  width={96}
                  height={96}
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-sm font-medium">République Togolaise</p>
                <p className="mt-1 text-xs leading-5 text-gray-500">
                  Processus électoral organisé par {settings.org_name}.
                </p>
              </div>
            </div>
          </section>

          <nav aria-label="Navigation principale">
            <FooterHeading>Navigation</FooterHeading>
            <FooterNavList links={primaryLinks} />
          </nav>

          <nav aria-label="Processus électoral">
            <FooterHeading>Processus</FooterHeading>
            <FooterNavList links={processLinks} />
          </nav>

          <section>
            <FooterHeading>Assistance</FooterHeading>
            <p className="mt-4 text-sm leading-6 text-gray-600">
              Une question sur l’inscription, la candidature ou le vote ? Le support accompagne les électeurs pendant le processus.
            </p>
            <div className="mt-5 grid gap-3">
              {whatsappHref && (
                <ContactLink href={whatsappHref} label={`WhatsApp ${firstWhatsApp}`} />
              )}
              {settings.support_phones.map((phone) => (
                <ContactLink key={phone} href={`tel:${phone}`} label={phone} />
              ))}
              {settings.support_emails.map((email) => (
                <ContactLink key={email} href={`mailto:${email}`} label={email} />
              ))}
            </div>
          </section>
        </div>

        <div className="mt-10 border-t border-gray-300/70 pt-8">
          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <nav aria-label="Ressources et mentions">
              <ul className="flex flex-wrap gap-x-5 gap-y-3">
                {resourceLinks.map((link) => (
                  <li key={`${link.href}-${link.label}`}>
                    <Link
                      href={link.href}
                      className="text-sm text-gray-600 transition-colors hover:text-hcte focus:outline-none focus:ring-2 focus:ring-hcte/30 focus:ring-offset-2 focus:ring-offset-[#eef2f1]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <p className="text-sm text-gray-500 lg:text-right">
              &copy; {year} HCTE 2026. Tous droits réservés.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
