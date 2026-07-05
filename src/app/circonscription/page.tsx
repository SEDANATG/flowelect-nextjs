'use client';

import { useEffect, useMemo, useState } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { api } from '@/lib/api';
import type { Constituency, Country } from '@/types';

type LookupState = 'idle' | 'loading' | 'found' | 'not-found' | 'error';
type CountryLinkState = 'loading' | 'linked' | 'unlinked';

function SearchIcon() {
  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.197 5.197a7.5 7.5 0 0 0 10.606 10.606Z" />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75 3.75 4.5v14.25L9 21m0-14.25 6-3m-6 3V21m6-17.25 5.25 2.25v14.25L15 18m0-14.25V18m0 0-6 3" />
    </svg>
  );
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function countryLabel(country: Country) {
  return country.french_name || country.name || country.iso_code;
}

export default function CirconscriptionPage() {
  const [countries, setCountries] = useState<Country[]>([]);
  const [query, setQuery] = useState('');
  const [selectedIso, setSelectedIso] = useState('');
  const [constituency, setConstituency] = useState<Constituency | null>(null);
  const [state, setState] = useState<LookupState>('idle');
  const [countriesLoading, setCountriesLoading] = useState(true);
  const [countriesError, setCountriesError] = useState(false);
  const [countryLinkStates, setCountryLinkStates] = useState<Record<string, CountryLinkState>>({});

  useEffect(() => {
    let mounted = true;

    api.getCountries()
      .then((response) => {
        if (!mounted) return;
        if (response.success && response.data) {
          setCountries(response.data);
          return;
        }
        setCountriesError(true);
      })
      .catch(() => {
        if (mounted) setCountriesError(true);
      })
      .finally(() => {
        if (mounted) setCountriesLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const selectedCountry = useMemo(
    () => countries.find((country) => country.iso_code === selectedIso) || null,
    [countries, selectedIso]
  );

  const matchedCountries = useMemo(() => {
    const cleanQuery = normalize(query).slice(0, 80);
    const source = [...countries].sort((a, b) => countryLabel(a).localeCompare(countryLabel(b), 'fr'));

    if (!cleanQuery) return source.slice(0, 12);

    return source
      .filter((country) => {
        const label = normalize(countryLabel(country));
        const english = normalize(country.name || '');
        const iso = normalize(country.iso_code || '');
        return label.includes(cleanQuery) || english.includes(cleanQuery) || iso.includes(cleanQuery);
      })
      .slice(0, 12);
  }, [countries, query]);

  const filteredCountries = useMemo(
    () => matchedCountries.filter((country) => countryLinkStates[country.iso_code] === 'linked'),
    [matchedCountries, countryLinkStates]
  );

  const visibleCountryIsos = useMemo(
    () => matchedCountries.map((country) => country.iso_code).filter(Boolean),
    [matchedCountries]
  );
  const visibleCountryIsosKey = visibleCountryIsos.join('|');

  const checkingCountryLinks = matchedCountries.some((country) => countryLinkStates[country.iso_code] === 'loading' || !countryLinkStates[country.iso_code]);

  useEffect(() => {
    const pending = visibleCountryIsos.filter((iso) => !countryLinkStates[iso]);
    if (pending.length === 0) return;

    let cancelled = false;
    setCountryLinkStates((current) => {
      const next = { ...current };
      pending.forEach((iso) => {
        next[iso] = 'loading';
      });
      return next;
    });

    pending.forEach((iso) => {
      api.getConstituencyByCountry(iso)
        .then((response) => {
          if (cancelled) return;
          setCountryLinkStates((current) => ({
            ...current,
            [iso]: response.success && response.data ? 'linked' : 'unlinked',
          }));
        })
        .catch(() => {
          if (cancelled) return;
          setCountryLinkStates((current) => ({
            ...current,
            [iso]: 'unlinked',
          }));
        });
    });

    return () => {
      cancelled = true;
    };
  }, [visibleCountryIsosKey]);

  const lookupConstituency = async (iso: string) => {
    const country = countries.find((item) => item.iso_code === iso);
    if (!country) return;

    setSelectedIso(iso);
    setConstituency(null);
    setState('loading');

    try {
      const response = await api.getConstituencyByCountry(country.iso_code);
      if (response.success && response.data) {
        setConstituency(response.data);
        setState('found');
        return;
      }
      setState('not-found');
    } catch {
      setState('not-found');
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <section className="border-b border-gray-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <div className="max-w-3xl">
              <p className="text-sm font-bold uppercase tracking-wide text-hcte">Circonscription électorale</p>
              <h1 className="mt-3 text-4xl font-bold tracking-tight text-gray-900 md:text-5xl">
                Connaître ma circonscription
              </h1>
              <p className="mt-5 text-lg leading-8 text-gray-600">
                Sélectionnez votre pays de résidence pour identifier la circonscription HCTE 2022 associée.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:px-8">
          <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <label htmlFor="country-search" className="text-sm font-semibold uppercase tracking-wide text-gray-500">
              Pays de résidence
            </label>
            <div className="mt-3 flex items-center gap-3 rounded-lg border border-gray-300 bg-white px-4 py-3 focus-within:border-hcte focus-within:ring-2 focus-within:ring-hcte/15">
              <span className="text-gray-400">
                <SearchIcon />
              </span>
              <input
                id="country-search"
                type="search"
                value={query}
                maxLength={80}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setState((current) => (current === 'found' ? current : 'idle'));
                }}
                placeholder="Rechercher un pays"
                className="min-w-0 flex-1 border-0 bg-transparent text-base text-gray-900 outline-none placeholder:text-gray-400"
                autoComplete="off"
              />
            </div>

            {countriesLoading && (
              <div className="mt-6 grid gap-2">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="h-12 animate-pulse rounded-lg bg-gray-100" />
                ))}
              </div>
            )}

            {countriesError && (
              <div className="mt-6 rounded-lg border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                Impossible de charger la liste des pays pour le moment.
              </div>
            )}

            {!countriesLoading && !countriesError && (
              <div className="mt-5 grid gap-2">
                {filteredCountries.map((country) => {
                  const active = selectedIso === country.iso_code;
                  return (
                    <button
                      key={country.id}
                      type="button"
                      onClick={() => lookupConstituency(country.iso_code)}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left transition ${
                        active
                          ? 'border-hcte bg-hcte-50 text-hcte'
                          : 'border-gray-200 bg-white text-gray-800 hover:border-hcte/40 hover:bg-gray-50'
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{countryLabel(country)}</span>
                        <span className="mt-0.5 block text-xs text-gray-500">{country.iso_code} · {country.phone_code}</span>
                      </span>
                      <span className="ml-3 flex shrink-0 items-center gap-2">
                        <span className="rounded bg-gray-100 px-2 py-1 text-xs font-bold text-gray-500">
                          {country.iso_code}
                        </span>
                      </span>
                    </button>
                  );
                })}

                {checkingCountryLinks && filteredCountries.length === 0 && (
                  <div className="grid gap-2">
                    {Array.from({ length: Math.min(3, Math.max(1, matchedCountries.length)) }).map((_, index) => (
                      <div key={index} className="h-16 animate-pulse rounded-lg bg-gray-100" />
                    ))}
                  </div>
                )}

                {!checkingCountryLinks && filteredCountries.length === 0 && (
                  <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
                    Aucun pays rattaché à une circonscription HCTE 2022 ne correspond à cette recherche.
                  </div>
                )}
              </div>
            )}
          </div>

          <aside className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm lg:sticky lg:top-24 lg:self-start">
            <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-hcte-50 text-hcte">
              <MapIcon />
            </div>
            <p className="mt-5 text-sm font-bold uppercase tracking-wide text-hcte">Résultat</p>

            {state === 'idle' && (
              <>
                <h2 className="mt-2 text-2xl font-bold text-gray-900">Choisissez un pays</h2>
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  La correspondance est calculée à partir de la liste officielle des circonscriptions HCTE 2022.
                </p>
              </>
            )}

            {state === 'loading' && (
              <div className="mt-6">
                <div className="h-8 w-3/4 animate-pulse rounded bg-gray-100" />
                <div className="mt-3 h-5 w-1/2 animate-pulse rounded bg-gray-100" />
              </div>
            )}

            {state === 'found' && constituency && selectedCountry && (
              <>
                <h2 className="mt-2 text-2xl font-bold text-gray-900">{constituency.name}</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <div className="rounded-lg bg-gray-50 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Pays sélectionné</p>
                    <p className="mt-1 font-semibold text-gray-900">{countryLabel(selectedCountry)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-hcte-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-hcte">Code</p>
                      <p className="mt-1 font-bold text-hcte">{constituency.code}</p>
                    </div>
                    <div className="rounded-lg bg-yellow-50 p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-yellow-700">Sièges</p>
                      <p className="mt-1 font-bold text-yellow-800">{constituency.seat || '—'}</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {state === 'not-found' && selectedCountry && (
              <>
                <h2 className="mt-2 text-2xl font-bold text-gray-900">Aucune circonscription trouvée</h2>
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  {countryLabel(selectedCountry)} ne figure pas dans la liste des pays rattachés aux circonscriptions HCTE 2022.
                  Avec ce pays de résidence, vous ne pouvez pas participer aux élections HCTE.
                </p>
              </>
            )}

            {state === 'error' && (
              <>
                <h2 className="mt-2 text-2xl font-bold text-gray-900">Recherche indisponible</h2>
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  Le service n’a pas pu vérifier la circonscription. Réessayez dans quelques instants.
                </p>
              </>
            )}
          </aside>
        </section>
      </main>
    </>
  );
}
