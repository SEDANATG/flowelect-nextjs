'use client';

import { useState, useEffect, use, useRef } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { StepIndicator } from '@/components/elections/StepIndicator';
import { api } from '@/lib/api';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import { OtpInput } from '@/components/ui/OtpInput';
import { WhatsAppInvitePanel } from '@/components/ui/WhatsAppInvitePanel';
import type { Country, ApiResponse } from '@/types';

type VerifierMode = 'hcte_id' | 'phone' | 'old_hcte';
type Step = 'choix' | 'verifier' | 'census_upgrade' | 'formulaire' | 'channel' | 'sms' | 'succes';

// ─── Types ───

interface HcteRecord {
  hcteId: string;
  name: string;
  phone: string;
  email: string;
  country: string;
  status: string;
}

interface CensusRecord {
  censusCode: string;
  name: string;
  lastname: string;
  firstname: string;
  maskedPhone: string;
  maskedEmail: string;
  hasPhone: boolean;
  country: string;
  birthdate: string;
  genre: string;
  hcteId?: boolean | null;
}

// ─── Champs pièce d'identité ───

const documentFields: Record<string, { label: string; defaultAuthority?: string; fields: { name: string; label: string; type: string; placeholder?: string }[] }> = {
  passport: {
    label: 'Passeport',
    defaultAuthority: 'DGDN',
    fields: [
      { name: 'doc_number', label: 'Numéro du passeport', type: 'text', placeholder: 'Ex: P00123456' },
      { name: 'doc_country', label: 'Pays de délivrance', type: 'select' },
      { name: 'doc_issue_date', label: 'Date de délivrance', type: 'date' },
      { name: 'doc_expiry_date', label: "Date d'expiration", type: 'date' },
      { name: 'doc_authority', label: 'Autorité de délivrance', type: 'text', placeholder: 'Ex: Préfecture de Lomé' },
    ],
  },
  cni: {
    label: "Carte nationale d'identité",
    defaultAuthority: 'DGDN',
    fields: [
      { name: 'doc_number', label: 'Numéro de la CNI', type: 'text', placeholder: 'Ex: CNI-123456789' },
      { name: 'doc_country', label: 'Pays de délivrance', type: 'select' },
      { name: 'doc_issue_date', label: 'Date de délivrance', type: 'date' },
      { name: 'doc_authority', label: 'Autorité de délivrance', type: 'text', placeholder: 'Ex: Mairie de Lomé' },
    ],
  },
  sejour: {
    label: 'Titre de séjour',
    fields: [
      { name: 'doc_number', label: 'Numéro du titre', type: 'text', placeholder: 'Ex: FREST0012345' },
      { name: 'doc_country', label: 'Pays de délivrance', type: 'select' },
      { name: 'doc_issue_date', label: 'Date de délivrance', type: 'date' },
      { name: 'doc_expiry_date', label: "Date d'expiration", type: 'date' },
      { name: 'doc_authority', label: 'Autorité de délivrance', type: 'text', placeholder: 'Ex: Préfecture de Paris' },
    ],
  },
  consulaire: {
    label: 'Carte consulaire',
    defaultAuthority: 'Consulat du Togo',
    fields: [
      { name: 'doc_number', label: 'Numéro de la carte', type: 'text', placeholder: 'Ex: CC-TG-2024-001' },
      { name: 'doc_country', label: 'Pays de délivrance', type: 'select' },
      { name: 'doc_issue_date', label: 'Date de délivrance', type: 'date' },
      { name: 'doc_authority', label: 'Consulat / Ambassade', type: 'text', placeholder: "Ex: Ambassade du Togo à Paris" },
    ],
  },
  acte_naissance: {
    label: 'Acte de naissance',
    defaultAuthority: 'ETAT-CIVIL',
    fields: [
      { name: 'doc_number', label: "Numéro de l'acte", type: 'text', placeholder: 'Ex: AN-2024-001' },
      { name: 'doc_country', label: 'Pays de délivrance', type: 'select' },
      { name: 'doc_issue_date', label: 'Date de délivrance', type: 'date' },
      { name: 'doc_authority', label: 'Autorité de délivrance', type: 'text', placeholder: "Ex: Mairie de Lomé" },
    ],
  },
};

// ─── Composant ───

export default function InscriptionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const electionId = parseInt(id, 10);

  const [countries, setCountries] = useState<Country[]>([]);
  const [step, setStep] = useState<Step>('choix');
  const [verifierMode, setVerifierMode] = useState<VerifierMode>('hcte_id');
  const [electionClosed, setElectionClosed] = useState(false);
  const [electionStatus, setElectionStatus] = useState('');

  // Vérification
  const [verifyInput, setVerifyInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<{ found: boolean; message: string; data?: HcteRecord } | null>(null);
  const [censusResult, setCensusResult] = useState<CensusRecord | null>(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  // Formulaire
  const [formData, setFormData] = useState<Record<string, string>>({
    last_name: '', first_name: '',
    birth_date: '',
    phone: '', email: '',
    country_code: '', genre: '', document_type: '',
    old_hcte_id: '',
  });
  const [phoneCountryCode, setPhoneCountryCode] = useState('');  // e.g. "+241"
  const [phoneLocal, setPhoneLocal] = useState('');               // e.g. "77123456"
  const [rgpdConsent, setRgpdConsent] = useState(false);
  const [rgpdPolicy, setRgpdPolicy] = useState('');
  const [showRgpdModal, setShowRgpdModal] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  // OTP
  const [otpChannel, setOtpChannel] = useState<'sms' | 'whatsapp'>('sms');
  const [otpSending, setOtpSending] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [smsLoading, setSmsLoading] = useState(false);
  const [smsError, setSmsError] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [hcteId, setHcteId] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  // WhatsApp consent flow
  const [waConsentStep, setWaConsentStep] = useState(false);
  const [waOtpNumber, setWaOtpNumber] = useState('');
  const [waConsentMessage, setWaConsentMessage] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Géolocalisation — bloquer selon les réglages HCTE
  const [geoBlocked, setGeoBlocked] = useState(false);
  const [geoLoading, setGeoLoading] = useState(true);
  const [geoCoords, setGeoCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [geoCountry, setGeoCountry] = useState('');
  const [geoBlockEnabled, setGeoBlockEnabled] = useState(true);
  const [blockedCountries, setBlockedCountries] = useState<string[]>(['TG']);

  useEffect(() => {
    api.getCountries().then(r => { if (r.success && r.data) setCountries(r.data); }).catch((err) => console.error("Request failed:", err));

    // Charger les réglages HCTE (geo_block_enabled, blocked_countries, rgpd, etc.)
    const settingsPromise = api.getSettings().then(r => {
      if (r.success && r.data) {
        if (r.data.rgpd_policy) setRgpdPolicy(r.data.rgpd_policy);
        // Arrêt des inscriptions depuis l'admin
        if (r.data.inscription_closed) setElectionClosed(true);
        // Réglages géo depuis le back-office (avec valeurs par défaut sécurisées)
        const blockEnabled = r.data.geo_block_enabled ?? true;
        const blocked = r.data.blocked_countries ?? ['TG'];
        setGeoBlockEnabled(blockEnabled);
        setBlockedCountries(blocked);
        return { blockEnabled, blocked };
      }
      return { blockEnabled: true, blocked: ['TG'] };
    }).catch(() => ({ blockEnabled: true, blocked: ['TG'] }));

    // Check if inscription is still open
    api.getElection(electionId).then(r => {
      if (r.success && r.data) {
        setElectionStatus(r.data.status);
        const closedStatuses = ['voting', 'counting', 'closed'];
        if (closedStatuses.includes(r.data.status)) {
          setElectionClosed(true);
        }
      }
    }).catch((err) => console.error("Request failed:", err));

    // Les contrôles réseau/IP ne doivent pas reposer sur le navigateur.
    // Le frontend applique seulement les réglages d'affichage; le backend
    // vérifie l'éligibilité à partir des données serveur.
    settingsPromise.then(() => {
      setGeoLoading(false);
    });
  }, [electionId]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    const updated = { ...formData, [name]: value };

    // Auto-remplir l'autorité de délivrance si le pays est Togo
    if (name === 'doc_country') {
      const isTogo = /^togo$/i.test(value.trim());
      const docConfig = documentFields[updated.document_type];
      if (isTogo && docConfig?.defaultAuthority) {
        updated.doc_authority = docConfig.defaultAuthority;
      }
    }

    setFormData(updated);
    // Effacer l'erreur du champ quand l'utilisateur le modifie
    if (fieldErrors[name]) {
      setFieldErrors(prev => { const next = { ...prev }; delete next[name]; return next; });
    }
  };

  const scrollToField = (fieldName: string) => {
    const el = document.querySelector(`[data-field="${fieldName}"]`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      // Flash effect pour attirer l'attention
      el.classList.add('animate-pulse');
      setTimeout(() => el.classList.remove('animate-pulse'), 2000);
    }
  };

  const getFieldClass = (fieldName: string) => {
    if (fieldErrors[fieldName]) {
      return "w-full border-2 border-red-400 bg-red-50 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-red-400 focus:border-transparent outline-none";
    }
    return inputClass;
  };

  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const [docError, setDocError] = useState('');

  const handleDocChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const maxSize = 10 * 1024 * 1024; // 10 Mo
    const rejected: string[] = [];
    const accepted: File[] = [];

    Array.from(files).forEach(f => {
      if (f.size > maxSize) {
        rejected.push(`${f.name} (${(f.size / 1024 / 1024).toFixed(1)} Mo)`);
      } else {
        accepted.push(f);
      }
    });

    if (rejected.length > 0) {
      setDocError(`Fichier(s) trop volumineux (max 10 Mo) : ${rejected.join(', ')}`);
    } else {
      setDocError('');
    }

    if (accepted.length > 0) {
      setDocFiles(prev => [...prev, ...accepted]);
    }

    // Reset input pour permettre de re-sélectionner le même fichier
    e.target.value = '';
  };

  const removeDocFile = (index: number) => {
    setDocFiles(prev => prev.filter((_, i) => i !== index));
  };

  // ─── Vérifier HCTE ID ou téléphone (API réelle) ───
  const handleVerifyHcte = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyLoading(true);
    setVerifyResult(null);
    try {
      // Normaliser le numéro avec code pays si besoin
      let input = verifyInput.trim().replace(/[\s\-\.\(\)]/g, '');
      if (verifierMode === 'phone' && /^\d+$/.test(input) && input.length >= 7 && !input.startsWith('+')) {
        const fallbackIso = phoneCountryCode || geoCountry || formData.country_code || '';
        const fallbackCountry = countries.find(c => c.iso_code === fallbackIso);
        if (fallbackCountry) input = fallbackCountry.phone_code + input;
        else input = '+' + input;
      }
      if (input.startsWith('00')) input = '+' + input.slice(2);

      // check_only=true : vérifier l'existence SANS envoyer d'OTP
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await api.requestOtp(input, true);
      if (result.success) {
        setVerifyResult({
          found: true,
          message: 'Vous êtes déjà inscrit sur la liste électorale HCTE 2026.',
          data: {
            hcteId: '',
            name: '',
            phone: result.masked_phone || '',
            email: '',
            country: '',
            status: 'registered',
          },
        });
      } else if (result.needs_migration) {
        // Old HCTE code found but not yet registered for 2026 — redirect to old HCTE verification
        setVerifierMode('old_hcte');
        setVerifyInput(result.old_hcte_code || verifyInput.trim());
        setVerifyResult(null);
      } else {
        setVerifyResult({ found: false, message: result.message || 'Aucun HCTE ID trouvé.' });
      }
    } catch {
      setVerifyResult({ found: false, message: 'Identifiant introuvable. Vérifiez votre HCTE ID.' });
    } finally { setVerifyLoading(false); }
  };

  // ─── Vérifier Census ID (API réelle) ───
  const handleVerifyCensus = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyLoading(true);
    setCensusResult(null);
    setVerifyResult(null);
    try {
      // Détecter si l'entrée est un identifiant HCTE — on garde alors les tirets
      // intacts (ex: HCTE-000001). Sinon, on normalise comme un numéro de téléphone
      // en strippant les espaces/tirets/points/parenthèses et en complétant
      // l'indicatif pays si nécessaire.
      const trimmed = verifyInput.trim();
      const isHcteCode = /^HCTE[-\s]?\d/i.test(trimmed);
      let normalized: string;
      if (isHcteCode) {
        // Normalise la casse + insère le tiret au format canonique HCTE-XXXXXX
        const digits = trimmed.replace(/^HCTE[-\s]?/i, '').replace(/[\s\-]/g, '');
        normalized = digits ? 'HCTE-' + digits.toUpperCase() : trimmed.toUpperCase();
      } else {
        normalized = trimmed.replace(/[\s\-\.\(\)]/g, '');
        if (/^\d+$/.test(normalized) && normalized.length >= 7 && !normalized.startsWith('+')) {
          const fallbackIso = phoneCountryCode || geoCountry || formData.country_code || '';
          const fallbackCountry = countries.find(c => c.iso_code === fallbackIso);
          if (fallbackCountry) {
            normalized = fallbackCountry.phone_code + normalized;
          } else if (!normalized.startsWith('00')) {
            normalized = '+' + normalized;
          }
        }
        if (normalized.startsWith('00')) normalized = '+' + normalized.slice(2);
      }

      const result = await api.searchCensus(normalized);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rData = result.data as any;
      if (result.success && rData) {
        // Déjà inscrit HCTE 2026 → rediriger vers la page de connexion
        if (rData.already_registered) {
          setVerifyResult({
            found: true,
            message: rData.message || 'Vous êtes déjà inscrit. Connectez-vous.',
            data: { hcteId: '', name: '', phone: rData.masked_phone || '', email: '', country: '', status: 'registered' },
          });
          setCensusResult(null);
          return;
        }
        setCensusResult({
          censusCode: rData.census_code,
          name: rData.name,
          lastname: rData.lastname,
          firstname: rData.firstname,
          maskedPhone: rData.masked_phone,
          maskedEmail: rData.masked_email,
          hasPhone: rData.has_phone,
          country: rData.country,
          birthdate: rData.birthdate,
          genre: rData.genre || '',
          hcteId: rData.hcte_2026 ? true : null,
        });
      } else {
        setVerifyResult({ found: false, message: result.message || 'Aucun enregistrement de recensement trouvé.' });
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setVerifyResult({
        found: false,
        message: axiosErr.response?.data?.message || 'Aucun HCTE ID ou numéro correspondant trouvé sur la liste électorale.'
      });
    } finally { setVerifyLoading(false); }
  };

  // ─── Décomposer un numéro international en (iso_code, local) ───
  const splitPhone = (fullPhone: string) => {
    if (!fullPhone) return;
    // Try to match against known country phone codes (longest match first)
    const sorted = [...countries].sort((a, b) => b.phone_code.length - a.phone_code.length);
    for (const c of sorted) {
      if (fullPhone.startsWith(c.phone_code) && (!geoBlockEnabled || !blockedCountries.includes(c.iso_code))) {
        setPhoneCountryCode(c.iso_code);
        setPhoneLocal(fullPhone.slice(c.phone_code.length));
        return;
      }
    }
    // Fallback: put everything in local
    setPhoneLocal(fullPhone.replace(/^\+/, ''));
  };

  // ─── Pré-remplir le formulaire depuis census ───
  const prefillFromCensus = (census: CensusRecord) => {
    setFormData({
      ...formData,
      last_name: census.lastname || '',
      first_name: census.firstname || '',
      birth_date: '', // masked — user must re-enter
      genre: census.genre || '',
      country_code: census.country,
      old_hcte_id: census.censusCode,
    });
    // Pre-fill phone country code from country
    if (census.country) {
      setPhoneCountryCode(census.country);
    }
    // Si l'utilisateur a recherché par numéro de téléphone, pré-remplir le champ téléphone
    const trimmedInput = verifyInput.trim().replace(/[\s\-\.\(\)]/g, '');
    if (/^\+?\d{7,}$/.test(trimmedInput)) {
      const normalized = trimmedInput.startsWith('00')
        ? '+' + trimmedInput.slice(2)
        : trimmedInput.startsWith('+') ? trimmedInput : '+' + trimmedInput;
      splitPhone(normalized);
    }
    setStep('formulaire');
  };

  // ─── Validation ───
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.last_name.trim()) errors.last_name = 'Le nom est requis.';
    if (!formData.first_name.trim()) errors.first_name = 'Le prénom est requis.';

    if (!formData.birth_date) {
      errors.birth_date = 'La date de naissance est requise.';
    } else {
      const birth = new Date(formData.birth_date);
      const today = new Date();
      let age = today.getFullYear() - birth.getFullYear();
      const md = today.getMonth() - birth.getMonth();
      if (md < 0 || (md === 0 && today.getDate() < birth.getDate())) age--;
      if (age < 18) errors.birth_date = 'Vous devez avoir au moins 18 ans.';
      if (age > 98) errors.birth_date = 'Veuillez vérifier votre date de naissance (max 98 ans).';
    }

    if (!formData.genre) errors.genre = 'Le genre est requis.';

    if (!phoneCountryCode) {
      errors.phone = 'Veuillez sélectionner le pays du numéro.';
    } else if (!phoneLocal.trim()) {
      errors.phone = 'Le numéro de téléphone est requis.';
    } else if (!/^\d{6,14}$/.test(phoneLocal.trim())) {
      errors.phone = 'Numéro invalide. Entrez uniquement les chiffres sans le code pays.';
    } else if (geoBlockEnabled && blockedCountries.includes(phoneCountryCode)) {
      const blockedName = countries.find(c => c.iso_code === phoneCountryCode)?.french_name || phoneCountryCode;
      errors.phone = `Les numéros de ${blockedName} ne sont pas autorisés. Cette plateforme est réservée à la diaspora.`;
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Adresse email invalide.';
    }

    if (!formData.country_code) errors.country_code = 'Le pays de résidence est requis.';
    // En mode mise à jour (renouvellement), la pièce d'identité est facultative
    const renewing = !!formData.old_hcte_id;
    if (!renewing && !formData.document_type) errors.document_type = 'Le type de pièce est requis.';
    if (!rgpdConsent) errors.rgpd = 'Vous devez accepter la politique de protection des données.';

    // Champs dynamiques de la pièce — seulement si un type a été sélectionné
    if (!renewing && formData.document_type && documentFields[formData.document_type]) {
      for (const field of documentFields[formData.document_type].fields) {
        if (!formData[field.name]?.trim()) {
          errors[field.name] = `${field.label} est requis.`;
        }
      }
    }

    setFieldErrors(errors);

    // Scroll vers la première erreur
    const firstErrorField = Object.keys(errors)[0];
    if (firstErrorField) {
      setTimeout(() => scrollToField(firstErrorField), 100);
      setError(`${Object.keys(errors).length} champ(s) à corriger.`);
      return false;
    }

    return true;
  };

  // Build full international phone number from country selector + local number
  const buildFullPhone = (): string => {
    const country = countries.find(c => c.iso_code === phoneCountryCode);
    if (!country || !phoneLocal.trim()) return '';
    return country.phone_code + phoneLocal.trim();
  };

  // ─── Submit ───
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});

    // Compose the full phone number into formData before validation
    const fullPhone = buildFullPhone();
    formData.phone = fullPhone;

    if (!validateForm()) return;

    setLoading(true);
    try {
      // ── Vérification anti-doublon : téléphone et nom+prénom+naissance ──
      // 1. Vérifier si le téléphone existe déjà dans hcte_data ou hcte_electeurs
      try {
        const phoneCheck = await api.searchCensus(fullPhone);
        if (phoneCheck.success && phoneCheck.data) {
          if (phoneCheck.data.hcte_2026) {
            setError('Ce numéro de téléphone est déjà associé à un identifiant HCTE 2026. Rendez-vous sur la page de connexion pour récupérer votre compte.');
            setLoading(false);
            return;
          }
          if (!formData.old_hcte_id && phoneCheck.data.census_code) {
            setError('Ce numéro est déjà enregistré. Utilisez "Vérifier mon ancien IDENTIFIANT HCTE" pour migrer votre compte.');
            setLoading(false);
            return;
          }
        }
      } catch {
        // 404 = pas de doublon, on continue
      }

      // Aller à l'étape de choix du canal (SMS/WhatsApp)
      setStep('channel');
    } catch { setError("Erreur lors de l'inscription."); }
    finally { setLoading(false); }
  };

  // ─── Envoyer OTP ───
  const startResendTimer = () => {
    setResendTimer(60);
    const interval = setInterval(() => {
      setResendTimer(prev => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const sendOtp = async (channel: 'sms' | 'whatsapp') => {
    setOtpSending(true);
    setSmsError('');
    setOtpChannel(channel);
    setWaConsentStep(false);
    try {
      const result = await api.registrationRequestOtp(formData.phone, channel);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const data = result as any;

      if (data.success) {
        if (channel === 'whatsapp' && (data.await_user_message || data.await_consent)) {
          setWaOtpNumber(data.whatsapp_number || '');
          setWaConsentMessage(data.consent_message || '');
          setWaConsentStep(true);
          setOtpSent(false);
        } else {
          setWaConsentStep(false);
          setOtpSent(true);
          startResendTimer();
        }
      } else {
        setSmsError(data.message || "Erreur lors de l'envoi.");
      }
    } catch {
      setSmsError("Erreur réseau. Réessayez.");
    } finally { setOtpSending(false); }
  };

  const handleWhatsAppConsentSent = () => {
    setWaConsentStep(false);
    setOtpSent(true);
    startResendTimer();
  };

  // Poll until OTP is delivered after user sends the first WhatsApp message
  useEffect(() => {
    if (!waConsentStep || !formData.phone) return;

    const interval = setInterval(async () => {
      try {
        const result = await api.checkConsentStatus({ phone: formData.phone });
        if (result.otp_sent) {
          clearInterval(interval);
          setWaConsentStep(false);
          setOtpSent(true);
          startResendTimer();
        }
      } catch {
        // Silently continue polling
      }
    }, 3000);

    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waConsentStep, formData.phone]);

  // ─── Vérifier OTP puis créer le vrai HCTE ID ───
  const handleOtpComplete = async (code: string) => {
    setSmsLoading(true);
    setSmsError('');
    setOtpError(false);
    try {
      // 1. Vérifier le code OTP
      const verifyResult = await api.registrationVerifyOtp(formData.phone, code);
      if (!verifyResult.success) {
        setOtpError(true);
        setSmsError(verifyResult.message || 'Code invalide ou expiré.');
        return;
      }

      // 2. Créer le vrai HCTE ID dans la base WordPress
      const submitData = {
        ...formData,
        ...(geoCoords ? { geo_lat: String(geoCoords.lat), geo_lon: String(geoCoords.lon) } : {}),
        ...(geoCountry ? { geo_country: geoCountry } : {}),
        rgpd_consent: rgpdConsent ? '1' : '0',
      };
      const completeResult = await api.registrationComplete(submitData);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cr = completeResult as any;
      if (cr.success) {
        const newHcteId = cr.hcte_id || cr.data?.hcte_id || '';
        setHcteId(newHcteId);

        // Upload photo + documents to MinIO (folder: {hcte_id}/inscription/)
        const uploadPhone = formData.phone || buildFullPhone();
        const allFiles: { file: File; type: string }[] = [];
        if (photoFile) allFiles.push({ file: photoFile, type: 'photo' });
        docFiles.forEach(f => allFiles.push({ file: f, type: formData.document_type || 'identity' }));

        if (allFiles.length > 0 && newHcteId) {
          try {
            const fd = new FormData();
            fd.append('phone', uploadPhone);
            fd.append('hcte_code', newHcteId);
            fd.append('document_type', formData.document_type || 'identity');
            fd.append('folder', 'inscription');
            allFiles.forEach(({ file, type }) => {
              fd.append('files[]', file);
              fd.append('file_types[]', type);
            });
            const uploadRes = await fetch('/api/hcte/documents/upload', { method: 'POST', body: fd });
            const uploadData = await uploadRes.json();
            if (!uploadRes.ok || !uploadData?.success) {
              throw new Error(uploadData?.message || 'Document upload failed');
            }
          } catch (uploadErr) {
            console.error('[HCTE Upload] Error:', uploadErr);
          }
        }

        // Reset form data
        setFormData({ last_name: '', first_name: '', birth_date: '', phone: '', email: '', country_code: '', genre: '', document_type: '', old_hcte_id: '' });
        setPhotoFile(null);
        setPhotoPreview(null);
        setDocFiles([]);
        setPhoneCountryCode('');
        setPhoneLocal('');
        setCensusResult(null);
        setStep('succes');
      } else {
        setSmsError(cr.message || 'Erreur lors de la création de l\'identifiant.');
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string; already_migrated?: boolean } } };
      const serverMsg = axiosErr.response?.data?.message;
      setOtpError(!axiosErr.response?.data?.already_migrated);
      setSmsError(serverMsg || 'Erreur lors de la vérification.');
    } finally { setSmsLoading(false); }
  };

  const currentDocFields = formData.document_type ? documentFields[formData.document_type] : null;
  const isRenewal = !!formData.old_hcte_id;
  const inputClass = "w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-hcte focus:border-transparent outline-none";

  // Bornes date de naissance — cohérentes avec validateForm.
  //   âge MINIMUM 18 ans  → date de naissance la plus récente = aujourd'hui - 18 ans (attribut `max`)
  //   âge MAXIMUM 98 ans  → date de naissance la plus ancienne = aujourd'hui - 98 ans (attribut `min`)
  // Le date-picker s'ouvre donc naturellement autour de "il y a 18 ans",
  // ce qui couvre l'électeur moyen, et les dates impossibles sont grisées.
  const today = new Date();
  const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);
  const maxBirthDate = toIsoDate(new Date(today.getFullYear() - 18, today.getMonth(), today.getDate()));
  const minBirthDate = toIsoDate(new Date(today.getFullYear() - 98, today.getMonth(), today.getDate()));

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-3xl mx-auto px-4 py-12">
          <StepIndicator currentPhase="registration" currentStep="Inscription sur la liste électorale" />

          {/* ════════════ BADGE LOCALISATION ════════════ */}
          {!geoLoading && geoCountry && !geoBlocked && (
            <div className="flex items-center gap-2 mb-4 text-sm">
              <span className="inline-flex items-center gap-1.5 bg-green-50 text-green-700 border border-green-200 rounded-full px-3 py-1">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
                Position détectée : {countries.find(c => c.iso_code === geoCountry)?.french_name || countries.find(c => c.iso_code === geoCountry)?.name || geoCountry}
              </span>
            </div>
          )}

          {/* ════════════ INSCRIPTIONS FERMÉES ════════════ */}
          {electionClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Inscriptions fermées</h2>
              <p className="text-gray-600 mb-6">
                La période d&apos;inscription sur la liste électorale est terminée. Les nouvelles inscriptions ne sont plus acceptées.
              </p>
              <p className="text-sm text-gray-500 mb-6">
                Si vous êtes déjà inscrit(e), vous pouvez vérifier votre présence sur la liste ou vous connecter.
              </p>
              <div className="flex gap-3 justify-center">
                <button onClick={() => { setElectionClosed(false); setStep('verifier'); setVerifierMode('hcte_id'); }}
                  className="bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 px-6 rounded-lg transition-colors">
                  Vérifier mon inscription
                </button>
                <a href="/auth" className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-2.5 px-6 rounded-lg transition-colors">
                  Se connecter
                </a>
              </div>
            </div>
          )}

          {/* ════════════ GÉOLOCALISATION EN COURS ════════════ */}
          {geoLoading && !electionClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center">
              <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-gray-900 mb-2">Vérification de votre position</h2>
              <p className="text-gray-600">Veuillez autoriser la géolocalisation pour continuer votre inscription.</p>
            </div>
          )}

          {/* ════════════ BLOQUÉ — UTILISATEUR AU TOGO ════════════ */}
          {geoBlocked && !geoLoading && !electionClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Inscription non disponible</h2>
              <p className="text-gray-600 mb-4">
                Cette plateforme est réservée aux Togolais de la diaspora.
                {geoCountry && blockedCountries.includes(geoCountry)
                  ? ` Les inscriptions depuis ${countries.find(c => c.iso_code === geoCountry)?.french_name || countries.find(c => c.iso_code === geoCountry)?.name || geoCountry} ne sont pas autorisées.`
                  : ' Les inscriptions depuis votre position actuelle ne sont pas autorisées.'
                }
              </p>

              {/* Statut de géolocalisation détectée */}
              <div className="mb-4 inline-flex items-center gap-2 bg-red-50 text-red-700 border border-red-200 rounded-full px-4 py-1.5 text-sm">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
                {geoCountry
                  ? <>Position détectée : <strong>{countries.find(c => c.iso_code === geoCountry)?.french_name || countries.find(c => c.iso_code === geoCountry)?.name || geoCountry}</strong></>
                  : 'Position non détectée — géolocalisation désactivée ou indisponible'
                }
              </div>

              <p className="text-sm text-gray-500 mb-6">
                Si vous êtes à l&apos;étranger, veuillez activer la géolocalisation dans votre navigateur et rafraîchir la page.
              </p>
              <button onClick={() => window.location.reload()}
                className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-2.5 px-6 rounded-lg transition-colors">
                Rafraîchir la page
              </button>
            </div>
          )}

          {/* ════════════ CHOIX DU PARCOURS ════════════ */}
          {step === 'choix' && !electionClosed && !geoBlocked && !geoLoading && (
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Inscription sur la liste électorale</h1>
              <p className="text-gray-600 mb-8">Bienvenue ! Choisissez la situation qui vous correspond.</p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Nouvel électeur */}
                <button onClick={() => setStep('formulaire')}
                  className="bg-white border-2 border-gray-200 hover:border-hcte rounded-xl p-7 transition-all hover:shadow-lg group text-center">
                  <div className="w-16 h-16 bg-hcte-50 rounded-full flex items-center justify-center mx-auto mb-4 text-hcte group-hover:bg-hcte group-hover:text-white transition-colors">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM4 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 0110.374 21c-2.331 0-4.512-.645-6.374-1.766z" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-gray-900 mb-2 text-base">Je m&apos;inscris pour la première fois</h3>
                  <p className="text-gray-500 text-sm leading-relaxed">Je n&apos;ai jamais participé aux élections HCTE et je souhaite m&apos;inscrire.</p>
                </button>

                {/* Ancien électeur 2022 */}
                <button onClick={() => { setVerifierMode('old_hcte'); setStep('verifier'); }}
                  className="bg-white border-2 border-gray-200 hover:border-blue-500 rounded-xl p-7 transition-all hover:shadow-lg group text-center">
                  <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182M2.985 19.644l-2.478 2.478" />
                    </svg>
                  </div>
                  <h3 className="font-bold text-gray-900 mb-2 text-base">J&apos;ai voté en 2022</h3>
                  <p className="text-gray-500 text-sm leading-relaxed">J&apos;avais un identifiant HCTE lors des précédentes élections et je souhaite le renouveler.</p>
                </button>
              </div>

              {/* ── Vérifier mon inscription ── */}
              <div className="mt-10">
                <h2 className="text-xl font-bold text-gray-900 mb-4">Vérifier mon inscription</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Électeur inscrit 2026 */}
                  <button onClick={() => { setVerifierMode('hcte_id'); setStep('verifier'); }}
                    className="bg-white border-2 border-gray-200 hover:border-yellow-500 rounded-xl p-7 transition-all hover:shadow-lg group text-center">
                    <div className="w-16 h-16 bg-yellow-50 rounded-full flex items-center justify-center mx-auto mb-4 text-yellow-600 group-hover:bg-yellow-500 group-hover:text-white transition-colors">
                      <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h3 className="font-bold text-gray-900 mb-2 text-base">Je suis déjà inscrit(e)</h3>
                    <p className="text-gray-500 text-sm leading-relaxed">J&apos;ai déjà un identifiant HCTE-2026 et je veux vérifier mon inscription.</p>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ════════════ VÉRIFIER ════════════ */}
          {step === 'verifier' && !geoBlocked && (
            <div className="bg-white rounded-xl shadow-sm p-8">
              <button onClick={() => { setStep('choix'); setVerifyResult(null); setCensusResult(null); setVerifyInput(''); }}
                className="text-sm text-hcte hover:text-hcte-light mb-4">← Retour</button>

              {/* ── HCTE ID / Téléphone ── */}
              {(verifierMode === 'hcte_id' || verifierMode === 'phone') && (
                <>
                  <h1 className="text-2xl font-bold text-gray-900 mb-6">Vérifier mon HCTE ID</h1>
                  <div className="flex gap-2 mb-6">
                    <button onClick={() => { setVerifierMode('hcte_id'); setVerifyResult(null); setVerifyInput(''); }}
                      className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${verifierMode === 'hcte_id' ? 'bg-hcte text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                      J&apos;ai mon HCTE ID
                    </button>
                    <button onClick={() => { setVerifierMode('phone'); setVerifyResult(null); setVerifyInput(''); }}
                      className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-colors ${verifierMode === 'phone' ? 'bg-hcte text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                      J&apos;ai oublié mon HCTE ID
                    </button>
                  </div>

                  <form onSubmit={handleVerifyHcte} className="space-y-4">
                    {verifierMode === 'hcte_id' ? (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Identifiant HCTE</label>
                        <input type="text" value={verifyInput} onChange={e => setVerifyInput(e.target.value)}
                          placeholder="Ex: HCTE-4355560" required className={inputClass} />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Numéro de téléphone</label>
                        <input type="tel" value={verifyInput} onChange={e => setVerifyInput(e.target.value)}
                          placeholder="+24177123456" required className={inputClass} />
                        <p className="text-xs text-gray-500 mt-1">Le numéro utilisé lors de votre enregistrement.</p>
                      </div>
                    )}
                    <button type="submit" disabled={verifyLoading || !verifyInput}
                      className="w-full bg-hcte hover:bg-hcte-light disabled:bg-gray-300 text-white font-semibold py-3 rounded-lg transition-colors">
                      {verifyLoading ? 'Recherche...' : 'Vérifier'}
                    </button>
                  </form>

                  {/* Résultat HCTE trouvé */}
                  {/* Déjà inscrit HCTE 2026 → redirection vers /auth */}
                  {verifyResult?.found && verifyResult.data?.status === 'registered' && (
                    <div className="mt-6 bg-green-50 border border-green-200 rounded-lg p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <p className="font-semibold text-green-800">Vous êtes déjà inscrit !</p>
                          {verifyResult.data.phone && (
                            <p className="text-sm text-green-600 font-mono">{verifyResult.data.phone}</p>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-green-700 mb-4">
                        Ce numéro est déjà associé à un identifiant HCTE 2026. Connectez-vous avec votre HCTE ID.
                      </p>
                      <a href="/auth" className="block text-center bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors">
                        Me connecter →
                      </a>
                    </div>
                  )}

                  {/* Non trouvé */}
                  {verifyResult && !verifyResult.found && (
                    <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <p className="font-medium text-yellow-800 mb-3">{verifyResult.message}</p>
                      <div className="flex flex-col gap-2">
                        <button onClick={() => { setVerifierMode('old_hcte'); setVerifyResult(null); setVerifyInput(''); }}
                          className="text-sm text-blue-600 hover:text-blue-800 font-medium text-left">
                          → J&apos;ai un ancien HCTE ID
                        </button>
                        <button onClick={() => { setStep('formulaire'); setVerifyResult(null); }}
                          className="text-sm text-hcte hover:text-hcte-light font-medium text-left">
                          → S&apos;inscrire comme nouvel électeur
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ── CENSUS ID ── */}
              {verifierMode === 'old_hcte' && (
                <>
                  <h1 className="text-2xl font-bold text-gray-900 mb-2">Vérifier mon ancien IDENTIFIANT HCTE</h1>
                  <p className="text-gray-600 mb-6">Entrez votre ancien identifiant HCTE ou votre numéro de téléphone pour retrouver votre fiche.</p>

                  <form onSubmit={handleVerifyCensus} className="space-y-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Ancien identifiant HCTE ou téléphone</label>
                      <input type="text" value={verifyInput} onChange={e => setVerifyInput(e.target.value)}
                        placeholder="Ex: HCTE-4355560 ou +24177123456" required className={inputClass} />
                    </div>
                    <button type="submit" disabled={verifyLoading || !verifyInput}
                      className="w-full bg-blue-600 hover:bg-blue-500 disabled:bg-gray-300 text-white font-semibold py-3 rounded-lg transition-colors">
                      {verifyLoading ? 'Recherche...' : 'Rechercher mon ancien HCTE ID'}
                    </button>
                  </form>

                  {/* Déjà inscrit HCTE 2026 → redirection vers connexion */}
                  {verifyResult?.found && verifyResult.data?.status === 'registered' && (
                    <div className="mt-6 bg-green-50 border border-green-200 rounded-lg p-5">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                          <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                        </div>
                        <div>
                          <p className="font-semibold text-green-800">Vous êtes déjà inscrit !</p>
                          {verifyResult.data.phone && (
                            <p className="text-sm text-green-600 font-mono">{verifyResult.data.phone}</p>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-green-700 mb-4">
                        Ce numéro est déjà associé à un identifiant HCTE 2026. Connectez-vous pour accéder à votre espace.
                      </p>
                      <a href="/auth" className="block text-center bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors">
                        Me connecter →
                      </a>
                    </div>
                  )}

                  {/* Census trouvé */}
                  {censusResult && (
                    <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <p className="font-medium text-blue-800 mb-4">Ancien identifiant HCTE trouvé !</p>

                      <div className="bg-white rounded-lg p-4 border border-blue-200 mb-4">
                        <p className="text-xs text-gray-500 mb-1">Ancien Identifiant HCTE</p>
                        <p className="font-mono text-lg text-blue-800 font-bold">{censusResult.censusCode}</p>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                        <div><p className="text-gray-500">Nom</p><p className="font-medium">{censusResult.name}</p></div>
                        <div><p className="text-gray-500">Pays</p><p className="font-medium">{countries.find(c => c.iso_code === censusResult.country)?.french_name || censusResult.country}</p></div>
                        {censusResult.maskedPhone && (
                          <div><p className="text-gray-500">Téléphone</p><p className="font-medium font-mono">{censusResult.maskedPhone}</p></div>
                        )}
                        <div><p className="text-gray-500">Naissance</p><p className="font-medium">{censusResult.birthdate}</p></div>
                      </div>

                      {censusResult.hcteId ? (
                        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                          <p className="text-sm text-green-800 mb-3">Cet identifiant est déjà associé à un compte HCTE 2026. Connectez-vous pour y accéder.</p>
                          <a href="/auth" className="block text-center bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors">
                            Se connecter
                          </a>
                        </div>
                      ) : censusResult.hasPhone ? (
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                          <p className="text-sm text-yellow-800 mb-3">
                            Pour confirmer votre inscription, un code de vérification sera envoyé au numéro <strong className="font-mono">{censusResult.maskedPhone}</strong> associé à ce compte.
                          </p>
                          <p className="text-xs text-yellow-700 mb-3">
                            Pour l&apos;élection 2026, un nouvel identifiant HCTE vous sera attribué.
                          </p>
                          <button onClick={() => prefillFromCensus(censusResult)}
                            className="w-full bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-semibold py-2.5 rounded-lg transition-colors">
                            Confirmer mon inscription →
                          </button>
                        </div>
                      ) : (
                        <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                          <p className="text-sm text-orange-800 mb-3">
                            Aucun numéro de téléphone n&apos;est associé à cet ancien identifiant. Complétez votre inscription pour confirmer votre participation.
                          </p>
                          <p className="text-xs text-orange-600 mb-3">
                            Pour l&apos;élection 2026, un nouvel identifiant HCTE vous sera attribué.
                          </p>
                          <button onClick={() => prefillFromCensus(censusResult)}
                            className="w-full bg-yellow-500 hover:bg-yellow-400 text-hcte-dark font-semibold py-2.5 rounded-lg transition-colors">
                            Confirmer mon inscription →
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Non trouvé */}
                  {verifyResult && !verifyResult.found && !censusResult && (
                    <div className="mt-6 bg-orange-50 border border-orange-200 rounded-lg p-5">
                      <div className="flex items-start gap-3 mb-3">
                        <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                          <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                          </svg>
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-orange-800 mb-1">Introuvable sur la liste</p>
                          <p className="text-sm text-orange-700">{verifyResult.message}</p>
                        </div>
                      </div>
                      <p className="text-sm text-orange-700 mb-4">
                        Vous pouvez vous inscrire comme nouvel électeur pour les élections 2026.
                      </p>
                      <button onClick={() => { setStep('formulaire'); setVerifyResult(null); setVerifierMode('hcte_id'); }}
                        className="w-full bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors">
                        → S&apos;inscrire comme nouvel électeur
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ════════════ FORMULAIRE ════════════ */}
          {step === 'formulaire' && !electionClosed && !geoBlocked && (
            <div className="bg-white rounded-xl shadow-sm p-8">
              <button onClick={() => { setStep('choix'); setError(''); }}
                className="text-sm text-hcte hover:text-hcte-light mb-4">← Retour</button>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">
                {isRenewal ? 'Mise à jour des données HCTE' : 'Inscription sur la liste électorale'}
              </h1>
              <p className="text-gray-600 mb-6">
                {isRenewal
                  ? 'Confirmez votre numéro de téléphone pour mettre à jour votre inscription pour les élections HCTE 2026.'
                  : 'Après soumission, un code SMS confirmera votre numéro et votre HCTE ID sera généré.'}
              </p>

              {isRenewal && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 flex items-start gap-3">
                  <svg className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                  <p className="text-sm text-yellow-800">
                    <strong>Mise à jour unique :</strong> une fois validée, cette mise à jour ne pourra plus être refaite avec cet ancien identifiant HCTE.
                  </p>
                </div>
              )}

              {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{error}</div>}

              <form onSubmit={handleSubmit} className="space-y-6">
                {/* Identité */}
                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold text-hcte uppercase tracking-wide border-b border-hcte/20 pb-2 mb-2">Identité</legend>
                  <div className="grid grid-cols-2 gap-4">
                    <div data-field="last_name">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Nom <span className="text-red-400">*</span></label>
                      <input type="text" name="last_name" value={formData.last_name} onChange={handleChange} className={getFieldClass('last_name')} />
                      {fieldErrors.last_name && <p className="text-red-500 text-xs mt-1">{fieldErrors.last_name}</p>}
                      <p className="text-xs text-gray-400 mt-1">Tel que figurant sur votre pièce d&apos;identité</p>
                    </div>
                    <div data-field="first_name">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Prénom <span className="text-red-400">*</span></label>
                      <input type="text" name="first_name" value={formData.first_name} onChange={handleChange} className={getFieldClass('first_name')} />
                      {fieldErrors.first_name && <p className="text-red-500 text-xs mt-1">{fieldErrors.first_name}</p>}
                      <p className="text-xs text-gray-400 mt-1">Tel que figurant sur votre pièce d&apos;identité</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div data-field="birth_date">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Date de naissance <span className="text-red-400">*</span></label>
                      <input type="date" name="birth_date" value={formData.birth_date} onChange={handleChange}
                        max={maxBirthDate} min={minBirthDate}
                        className={getFieldClass('birth_date')} />
                      {fieldErrors.birth_date && <p className="text-red-500 text-xs mt-1">{fieldErrors.birth_date}</p>}
                      <p className="text-xs text-gray-400 mt-1">Vous devez avoir au moins 18 ans pour vous inscrire</p>
                    </div>
                    <div data-field="genre">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Sexe <span className="text-red-400">*</span></label>
                      <select name="genre" value={formData.genre} onChange={handleChange} className={getFieldClass('genre')}>
                        <option value="">Sélectionner</option><option value="M">Masculin</option><option value="F">Féminin</option>
                      </select>
                      {fieldErrors.genre && <p className="text-red-500 text-xs mt-1">{fieldErrors.genre}</p>}
                    </div>
                  </div>
                  {/* Situation matrimoniale + nom de jeune fille */}
                  <div className="grid grid-cols-2 gap-4">
                    <div data-field="marital_status">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Situation matrimoniale</label>
                      <select name="marital_status" value={formData.marital_status || ''} onChange={handleChange} className={getFieldClass('marital_status')}>
                        <option value="">Sélectionner</option>
                        <option value="single">Célibataire</option>
                        <option value="married">Marié(e)</option>
                        <option value="divorced">Divorcé(e)</option>
                        <option value="widowed">Veuf/Veuve</option>
                      </select>
                    </div>
                    {formData.genre === 'F' && (formData.marital_status === 'married' || formData.marital_status === 'divorced' || formData.marital_status === 'widowed') && (
                      <div data-field="maiden_name">
                        <label className="block text-sm font-medium text-gray-700 mb-1">Nom de jeune fille <span className="text-gray-400 font-normal">(optionnel)</span></label>
                        <input type="text" name="maiden_name" value={formData.maiden_name || ''} onChange={handleChange} placeholder="Laisser vide si non disponible" className={getFieldClass('maiden_name')} />
                      </div>
                    )}
                  </div>
                </fieldset>

                {/* Pays de résidence & Contact — même ligne */}
                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold text-hcte uppercase tracking-wide border-b border-hcte/20 pb-2 mb-2">Pays de résidence & Contact</legend>
                  <div className="grid grid-cols-2 gap-4">
                    <div data-field="country_code">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Pays de résidence <span className="text-red-400">*</span></label>
                      <select name="country_code" value={formData.country_code} onChange={(e) => {
                        handleChange(e);
                        // Auto-remplir l'indicatif téléphonique avec le pays sélectionné
                        if (!phoneCountryCode || phoneCountryCode === formData.country_code) {
                          setPhoneCountryCode(e.target.value);
                        }
                      }} className={getFieldClass('country_code')}>
                        <option value="">Sélectionner un pays</option>
                        {countries.map(c => <option key={c.id} value={c.iso_code}>{c.french_name || c.name}</option>)}
                      </select>
                      {fieldErrors.country_code && <p className="text-red-500 text-xs mt-1">{fieldErrors.country_code}</p>}
                    </div>
                    <div data-field="email">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email <span className="text-gray-400">(optionnel)</span></label>
                      <input type="email" name="email" value={formData.email} onChange={handleChange} className={getFieldClass('email')} />
                      {fieldErrors.email && <p className="text-red-500 text-xs mt-1">{fieldErrors.email}</p>}
                    </div>
                  </div>
                  <div data-field="phone">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Téléphone <span className="text-red-400">*</span></label>
                    <div className="flex gap-2">
                      <select
                        value={phoneCountryCode}
                        onChange={(e) => {
                          setPhoneCountryCode(e.target.value);
                          if (fieldErrors.phone) setFieldErrors(prev => { const next = { ...prev }; delete next.phone; return next; });
                        }}
                        className={`w-[35%] border border-gray-300 rounded-lg px-3 py-2.5 focus:ring-2 focus:ring-hcte focus:border-transparent outline-none text-sm ${fieldErrors.phone ? 'border-2 border-red-400 bg-red-50' : ''}`}
                      >
                        <option value="">Indicatif</option>
                        {countries
                          .filter(c => !geoBlockEnabled || !blockedCountries.includes(c.iso_code))
                          .map(c => (
                          <option key={c.id} value={c.iso_code}>
                            {c.phone_code} — {c.french_name || c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        value={phoneLocal}
                        onChange={(e) => {
                          const val = e.target.value.replace(/[^\d]/g, '');
                          setPhoneLocal(val);
                          if (fieldErrors.phone) setFieldErrors(prev => { const next = { ...prev }; delete next.phone; return next; });
                        }}
                        placeholder="77123456"
                        className={`flex-1 border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-hcte focus:border-transparent outline-none ${fieldErrors.phone ? 'border-2 border-red-400 bg-red-50' : ''}`}
                      />
                    </div>
                    {fieldErrors.phone && <p className="text-red-500 text-xs mt-1">{fieldErrors.phone}</p>}
                    <p className="text-xs text-gray-400 mt-1.5 flex items-center gap-1">
                      <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"/></svg>
                      Un code de vérification sera envoyé à ce numéro pour valider votre inscription.
                    </p>
                  </div>
                </fieldset>

                {/* Photo — optionnelle en mode mise à jour (laissez vide pour conserver l'ancienne) */}
                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold text-hcte uppercase tracking-wide border-b border-hcte/20 pb-2 mb-2">
                    Photo d&apos;identité {isRenewal && <span className="text-gray-400 font-normal normal-case">(optionnel — laissez vide si pas de changement)</span>}
                  </legend>
                  <div onClick={() => photoInputRef.current?.click()}
                    className="border-2 border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:border-hcte transition-colors">
                    {photoPreview ? (
                      <div className="flex flex-col items-center gap-3">
                        <img src={photoPreview} alt="Photo" className="w-32 h-32 rounded-full object-cover" />
                        <p className="text-sm text-hcte font-medium">Cliquez pour changer</p>
                      </div>
                    ) : (
                      <div>
                        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                        </div>
                        <p className="text-sm text-gray-600">{isRenewal ? 'Mettre à jour votre photo' : 'Télécharger votre photo'}</p>
                        <p className="text-xs text-gray-400 mt-1">JPG ou PNG, fond neutre</p>
                      </div>
                    )}
                  </div>
                  <input ref={photoInputRef} type="file" accept="image/jpeg,image/png" onChange={handlePhotoChange} className="hidden" />
                </fieldset>

                {/* Pièce d'identité — optionnelle en mode mise à jour */}
                <fieldset className="space-y-4">
                  <legend className="text-sm font-semibold text-hcte uppercase tracking-wide border-b border-hcte/20 pb-2 mb-2">
                    Pièce d&apos;identité {isRenewal && <span className="text-gray-400 font-normal normal-case">(optionnel — laissez vide si pas de changement)</span>}
                  </legend>

                  <details className="group border border-gray-200 rounded-lg">
                    <summary className="flex items-center justify-between cursor-pointer px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 rounded-lg select-none">
                      <span className="flex items-center gap-1.5">
                        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                        Quels documents sont acceptés ?
                      </span>
                      <svg className="w-4 h-4 text-gray-400 transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" /></svg>
                    </summary>
                    <div className="px-4 pb-4 pt-1">
                      <ul className="space-y-1.5 text-xs text-gray-600 leading-relaxed">
                        <li>&#8226; <strong>Passeport</strong> — togolais ou étranger, en cours de validité</li>
                        <li>&#8226; <strong>Carte nationale d&apos;identité</strong> — togolaise, en cours de validité</li>
                        <li>&#8226; <strong>Titre de séjour</strong> — délivré par votre pays de résidence</li>
                        <li>&#8226; <strong>Carte consulaire</strong> — délivrée par une ambassade/consulat du Togo</li>
                        <li>&#8226; <strong>Acte de naissance</strong> — original ou copie certifiée conforme</li>
                      </ul>
                    </div>
                  </details>

                  <div data-field="document_type">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Type de pièce <span className="text-red-400">*</span></label>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {[
                        { value: 'passport', label: 'Passeport', icon: (
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
                          </svg>
                        )},
                        { value: 'cni', label: "Carte d'identité", icon: (
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 9h3.75M15 12h3.75M15 15h3.75M4.5 19.5h15a2.25 2.25 0 002.25-2.25V6.75A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25v10.5A2.25 2.25 0 004.5 19.5zm6-10.125a1.875 1.875 0 11-3.75 0 1.875 1.875 0 013.75 0zm1.294 6.336a6.721 6.721 0 01-3.17.789 6.721 6.721 0 01-3.168-.789 3.376 3.376 0 016.338 0z" />
                          </svg>
                        )},
                        { value: 'sejour', label: 'Titre de séjour', icon: (
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15a2.25 2.25 0 012.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                          </svg>
                        )},
                        { value: 'consulaire', label: 'Carte consulaire', icon: (
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5a17.92 17.92 0 01-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                          </svg>
                        )},
                        { value: 'acte_naissance', label: 'Acte de naissance', icon: (
                          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                          </svg>
                        )},
                      ].map(doc => (
                        <button key={doc.value} type="button"
                          onClick={() => {
                            setFormData(prev => ({ ...prev, document_type: doc.value }));
                            if (fieldErrors.document_type) setFieldErrors(prev => { const next = { ...prev }; delete next.document_type; return next; });
                          }}
                          className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-center ${
                            formData.document_type === doc.value
                              ? 'border-hcte bg-hcte/5 text-hcte shadow-sm'
                              : fieldErrors.document_type
                                ? 'border-red-400 bg-red-50 text-red-500'
                                : 'border-gray-200 hover:border-gray-300 text-gray-500 hover:text-gray-700'
                          }`}
                        >
                          {doc.icon}
                          <span className="text-[11px] font-medium leading-tight">{doc.label}</span>
                        </button>
                      ))}
                    </div>
                    {fieldErrors.document_type && <p className="text-red-500 text-xs mt-2">{fieldErrors.document_type}</p>}
                  </div>

                  {currentDocFields && (
                    <div className="bg-gray-50 rounded-lg p-4 space-y-4">
                      <p className="text-sm font-medium text-gray-700">Informations du {currentDocFields.label}</p>
                      {currentDocFields.fields.map(f => (
                        <div key={f.name} data-field={f.name}>
                          <label className="block text-sm text-gray-600 mb-1">{f.label}</label>
                          {f.name === 'doc_country' ? (
                            <select name="doc_country" value={formData.doc_country || ''} onChange={(e) => {
                              const val = e.target.value;
                              const isTogo = /^togo$/i.test(countries.find(c => c.iso_code === val)?.french_name || '') || /^togo$/i.test(countries.find(c => c.iso_code === val)?.name || '');
                              const docConfig = documentFields[formData.document_type];
                              setFormData(prev => ({
                                ...prev,
                                doc_country: val,
                                ...(isTogo && docConfig?.defaultAuthority ? { doc_authority: docConfig.defaultAuthority } : {}),
                              }));
                              if (fieldErrors.doc_country) setFieldErrors(prev => { const next = { ...prev }; delete next.doc_country; return next; });
                            }} className={getFieldClass('doc_country')}>
                              <option value="">Sélectionner un pays</option>
                              {countries.map(c => <option key={c.id} value={c.iso_code}>{c.french_name || c.name}</option>)}
                            </select>
                          ) : (
                            <input type={f.type} name={f.name} value={formData[f.name] || ''} onChange={handleChange}
                              placeholder={f.placeholder} className={getFieldClass(f.name)} />
                          )}
                          {fieldErrors[f.name] && <p className="text-red-500 text-xs mt-1">{fieldErrors[f.name]}</p>}
                        </div>
                      ))}
                    </div>
                  )}

                  {formData.document_type && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Documents numérisés <span className="text-red-400">*</span></label>
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-3 text-xs text-amber-800 space-y-1">
                        <p className="font-semibold">Exigences de qualité :</p>
                        <ul className="space-y-0.5">
                          <li>&#8226; Veuillez <strong>numériser vos documents</strong> et les soumettre de préférence en <strong>PDF</strong></li>
                          <li>&#8226; Photo ou scan <strong>net et lisible</strong> — toutes les informations doivent être déchiffrables</li>
                          <li>&#8226; Document <strong>entier</strong> — ne coupez aucun bord du document</li>
                          <li>&#8226; <strong>Bonne luminosité</strong> — pas de reflets, ombres ou zones sombres</li>
                          <li>&#8226; Formats acceptés : <strong>PDF (recommandé)</strong>, JPG, PNG — taille maximale <strong>10 Mo par fichier</strong></li>
                          <li>&#8226; Vous pouvez envoyer <strong>plusieurs fichiers</strong> (recto, verso, pages supplémentaires)</li>
                          <li>&#8226; Les documents flous, tronqués ou illisibles seront <strong>refusés</strong></li>
                        </ul>
                      </div>

                      {/* Liste des fichiers ajoutés */}
                      {docFiles.length > 0 && (
                        <div className="space-y-2 mb-3">
                          {docFiles.map((f, i) => (
                            <div key={i} className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-lg px-3 py-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <svg className="w-4 h-4 text-hcte flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                <span className="text-sm text-gray-700 truncate">{f.name}</span>
                                <span className="text-xs text-gray-400 flex-shrink-0">({(f.size / 1024 / 1024).toFixed(1)} Mo)</span>
                              </div>
                              <button type="button" onClick={() => removeDocFile(i)} className="text-red-400 hover:text-red-600 flex-shrink-0 ml-2">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div onClick={() => docInputRef.current?.click()}
                        className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center cursor-pointer hover:border-hcte transition-colors">
                        <div>
                          <svg className="w-8 h-8 text-gray-400 mx-auto mb-2" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                          </svg>
                          <p className="text-sm text-gray-600">{docFiles.length > 0 ? 'Ajouter un autre document' : 'Télécharger vos documents numérisés'}</p>
                          <p className="text-xs text-gray-400 mt-1">PDF (recommandé), JPG ou PNG — max 10 Mo par fichier</p>
                        </div>
                      </div>
                      <input ref={docInputRef} type="file" accept="application/pdf,image/jpeg,image/png" multiple onChange={handleDocChange} className="hidden" />
                      {docError && <p className="text-red-500 text-xs mt-2">{docError}</p>}
                    </div>
                  )}
                </fieldset>

                {/* RGPD Consent */}
                <fieldset className="space-y-3" data-field="rgpd">
                  <div className={`flex items-start gap-3 p-4 rounded-lg border ${fieldErrors.rgpd ? 'border-red-400 bg-red-50' : 'border-gray-200 bg-gray-50'}`}>
                    <input
                      type="checkbox"
                      id="rgpd-consent"
                      required
                      aria-required="true"
                      checked={rgpdConsent}
                      onChange={(e) => {
                        setRgpdConsent(e.target.checked);
                        if (fieldErrors.rgpd) setFieldErrors(prev => { const next = { ...prev }; delete next.rgpd; return next; });
                      }}
                      className="mt-1 w-4 h-4 text-hcte rounded border-gray-300 focus:ring-hcte"
                    />
                    <label htmlFor="rgpd-consent" className="text-sm text-gray-700 leading-relaxed">
                      <span className="text-red-500 mr-1" aria-hidden="true">*</span>
                      J&apos;ai lu et j&apos;accepte la{' '}
                      <button type="button" onClick={() => setShowRgpdModal(true)} className="text-hcte hover:text-hcte-light underline font-medium">
                        politique de protection des données personnelles
                      </button>
                      . Je consens au traitement de mes données dans le cadre de mon inscription sur la liste électorale.
                    </label>
                  </div>
                  {fieldErrors.rgpd && <p className="text-red-500 text-xs">{fieldErrors.rgpd}</p>}
                </fieldset>

                <button type="submit" disabled={loading || !rgpdConsent || (!isRenewal && !formData.document_type)}
                  className="w-full bg-hcte hover:bg-hcte-light disabled:bg-gray-300 text-white font-semibold py-3 rounded-lg transition-colors text-lg">
                  {loading ? 'Envoi en cours...' : isRenewal ? 'Valider la mise à jour' : 'Soumettre mon inscription'}
                </button>
              </form>

              {/* RGPD Modal */}
              {showRgpdModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowRgpdModal(false)}>
                  <div className="bg-white rounded-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-8" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-between mb-6">
                      <h2 className="text-xl font-bold text-gray-900">Protection des données personnelles</h2>
                      <button onClick={() => setShowRgpdModal(false)} className="text-gray-400 hover:text-gray-600">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    <div className="prose prose-sm max-w-none text-gray-700 leading-relaxed [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_p]:mb-3" dangerouslySetInnerHTML={{ __html: sanitizeHtml(
                      (rgpdPolicy || 'Politique de protection des données non configurée.')
                        .replace(/\n/g, '<br/>')
                        .replace(/ - /g, '</p><ul><li>')
                        .replace(/<li>([^<]*?)(?=<li>|<\/p>|$)/g, '<li>$1</li>')
                        .replace(/<\/li>(?=\s*[A-ZV])/g, '</li></ul><p>')
                    ) }} />
                    <button onClick={() => { setRgpdConsent(true); setShowRgpdModal(false); if (fieldErrors.rgpd) setFieldErrors(prev => { const next = { ...prev }; delete next.rgpd; return next; }); }}
                      className="w-full mt-6 bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 rounded-lg transition-colors">
                      J&apos;accepte
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════════════ CHOIX DU CANAL (SMS / WhatsApp) ════════════ */}
          {step === 'channel' && !electionClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8">
              <button onClick={() => { setStep('formulaire'); setSmsError(''); }}
                className="text-sm text-hcte hover:text-hcte-light mb-4">← Retour au formulaire</button>

              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Recevoir le code</h2>
                <p className="text-gray-600 mt-2">
                  Choisissez comment recevoir votre code de vérification au <strong className="font-mono">{formData.phone}</strong>
                </p>
              </div>

              {smsError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{smsError}</div>
              )}

              <div className="space-y-3">
                <button type="button" onClick={() => { setStep('sms'); sendOtp('sms'); }} disabled={otpSending}
                  className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-hcte hover:bg-hcte/5 transition-all disabled:opacity-50">
                  <div className="w-12 h-12 bg-hcte-50 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-6 h-6 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z"/></svg>
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-semibold text-gray-900">Par SMS</p>
                    <p className="text-sm text-gray-500">Recevoir le code par message texte</p>
                  </div>
                </button>

                <button type="button" onClick={() => { setStep('sms'); sendOtp('whatsapp'); }} disabled={otpSending}
                  className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-[#25D366] hover:bg-green-50 transition-all disabled:opacity-50">
                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-6 h-6 text-[#25D366]" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/></svg>
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-semibold text-gray-900">Par WhatsApp</p>
                    <p className="text-sm text-gray-500">Recevoir le code via WhatsApp</p>
                  </div>
                </button>
              </div>

              {otpSending && (
                <div className="flex items-center justify-center gap-2 text-sm text-hcte mt-4">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" /> Envoi du code...
                </div>
              )}
            </div>
          )}

          {/* ════════════ OTP VERIFICATION ════════════ */}
          {step === 'sms' && !electionClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8">
              <button onClick={() => { setStep('formulaire'); setOtpSent(false); setSmsError(''); }}
                className="text-sm text-hcte hover:text-hcte-light mb-4">← Retour au formulaire</button>

              <div className="text-center mb-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-2">Confirmez votre numéro</h2>
                <p className="text-gray-500">
                  <strong className="text-gray-900">{formData.phone}</strong>
                </p>
              </div>

              {/* Invite WhatsApp — l'utilisateur envoie le premier message */}
              {waConsentStep && waOtpNumber && waConsentMessage && (
                <WhatsAppInvitePanel
                  whatsappNumber={waOtpNumber}
                  inviteMessage={waConsentMessage}
                  title={waConsentMessage === 'CODE' ? 'Demandez votre code par WhatsApp' : 'Confirmation requise par WhatsApp'}
                  description={
                    waConsentMessage === 'CODE'
                      ? 'Envoyez le message ci-dessous depuis votre téléphone. Votre code de vérification vous sera répondu sur WhatsApp.'
                      : 'Pour des raisons de sécurité et conformité WhatsApp Business, envoyez le message ci-dessous pour confirmer votre consentement et recevoir votre code.'
                  }
                  onSent={handleWhatsAppConsentSent}
                  onUseSms={() => { setWaConsentStep(false); sendOtp('sms'); }}
                />
              )}

              {/* Choix du canal — avant envoi */}
              {!otpSent && !waConsentStep && (
                <div className="space-y-4">
                  <p className="text-sm text-gray-600 text-center mb-4">
                    Comment souhaitez-vous recevoir votre code de vérification ?
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    {/* SMS */}
                    <button onClick={() => sendOtp('sms')} disabled={otpSending}
                      className="flex flex-col items-center gap-3 p-5 border-2 border-gray-200 hover:border-hcte rounded-xl transition-all hover:shadow-sm disabled:opacity-50">
                      <div className="w-12 h-12 bg-hcte-50 rounded-full flex items-center justify-center text-hcte">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                        </svg>
                      </div>
                      <span className="font-medium text-gray-900 text-sm">Par SMS</span>
                      <span className="text-xs text-gray-500">Message texte</span>
                    </button>

                    {/* WhatsApp */}
                    <button onClick={() => sendOtp('whatsapp')} disabled={otpSending}
                      className="flex flex-col items-center gap-3 p-5 border-2 border-gray-200 hover:border-[#25D366] rounded-xl transition-all hover:shadow-sm disabled:opacity-50">
                      <div className="w-12 h-12 bg-green-50 rounded-full flex items-center justify-center text-[#25D366]">
                        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                          <path d="M12 0C5.373 0 0 5.373 0 12c0 2.625.846 5.059 2.284 7.034L.789 23.492a.5.5 0 00.613.613l4.458-1.495A11.952 11.952 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-2.352 0-4.556-.764-6.336-2.071l-.442-.332-3.238 1.085 1.085-3.238-.332-.442A9.96 9.96 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z"/>
                        </svg>
                      </div>
                      <span className="font-medium text-gray-900 text-sm">Par WhatsApp</span>
                      <span className="text-xs text-gray-500">Message instantané</span>
                    </button>
                  </div>

                  {otpSending && (
                    <div className="flex items-center justify-center gap-2 text-sm text-gray-500 mt-4">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" />
                      Envoi du code...
                    </div>
                  )}

                  {smsError && !otpSent && (
                    <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm text-center">{smsError}</div>
                  )}
                </div>
              )}

              {/* Saisie OTP — après envoi */}
              {otpSent && (
                <div className="space-y-6">
                  <div className="text-center">
                    <div className="inline-flex items-center gap-2 bg-hcte-50 text-hcte text-sm font-medium px-3 py-1.5 rounded-full mb-4">
                      {otpChannel === 'whatsapp' ? (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
                        </svg>
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                        </svg>
                      )}
                      Code envoyé par {otpChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'}
                    </div>
                    <p className="text-sm text-gray-500">Saisissez le code à 5 chiffres reçu</p>
                  </div>

                  {smsError && (
                    <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm text-center">{smsError}</div>
                  )}

                  <OtpInput
                    length={6}
                    onComplete={handleOtpComplete}
                    disabled={smsLoading}
                    error={otpError}
                  />

                  {smsLoading && (
                    <div className="flex items-center justify-center gap-2 text-sm text-hcte">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" />
                      Vérification...
                    </div>
                  )}

                  {/* Renvoyer */}
                  <div className="text-center pt-4 border-t border-gray-100">
                    <p className="text-xs text-gray-400 mb-2">Vous n&apos;avez pas reçu le code ?</p>
                    <div className="flex justify-center gap-3">
                      <button onClick={() => sendOtp('sms')} disabled={resendTimer > 0 || otpSending}
                        className="text-sm text-hcte hover:text-hcte-light font-medium disabled:text-gray-400 disabled:cursor-not-allowed">
                        {resendTimer > 0 ? `Renvoyer par SMS (${resendTimer}s)` : 'Renvoyer par SMS'}
                      </button>
                      <span className="text-gray-300">|</span>
                      <button onClick={() => sendOtp('whatsapp')} disabled={resendTimer > 0 || otpSending}
                        className="text-sm text-[#25D366] hover:text-green-700 font-medium disabled:text-gray-400 disabled:cursor-not-allowed">
                        {resendTimer > 0 ? `WhatsApp (${resendTimer}s)` : 'Renvoyer par WhatsApp'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ════════════ SUCCÈS ════════════ */}
          {step === 'succes' && (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center">
              <div className="w-20 h-20 bg-hcte-50 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-10 h-10 text-hcte" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Inscription réussie !</h2>
              <p className="text-gray-600 mb-6">Votre numéro a été confirmé. Voici votre identifiant :</p>
              <div className="bg-hcte-50 border-2 border-hcte rounded-xl p-6 mb-6 inline-block">
                <p className="text-sm text-hcte mb-1">Votre HCTE ID</p>
                <p className="text-3xl font-mono font-bold text-hcte-dark tracking-wider">{hcteId}</p>
              </div>
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 text-left">
                <p className="text-sm text-yellow-800 font-medium mb-2">Important — à lire attentivement</p>
                <ul className="text-sm text-yellow-700 space-y-2 list-disc list-inside">
                  <li><strong>Conservez cet identifiant précieusement.</strong> Il vous sera demandé pour vous connecter, candidater et voter.</li>
                  <li>Votre inscription sera examinée et validée par la commission électorale du HCTE.</li>
                  <li>Vous recevrez une notification par e-mail et/ou SMS une fois votre dossier validé.</li>
                  <li>Vous pourrez ensuite vous connecter et voter <strong>dès que la période de vote sera activée</strong>.</li>
                  <li>La plateforme ne permettra plus de nouvelles inscriptions une fois la période de campagne terminée.</li>
                </ul>
              </div>

              <div className="bg-hcte-50 border border-hcte-100 rounded-lg p-4 mb-8 text-left">
                <p className="text-sm text-hcte font-medium mb-2">Prochaines étapes</p>
                <ol className="text-sm text-hcte-dark space-y-1 list-decimal list-inside">
                  <li>Attendez la validation de votre inscription par la commission</li>
                  <li>Connectez-vous avec votre HCTE ID et votre numéro de téléphone</li>
                  <li>Si vous souhaitez candidater, déposez votre dossier durant la période de candidature</li>
                  <li>Votez pour le candidat de votre choix quand le vote sera ouvert</li>
                </ol>
              </div>

              <a href={`/elections/${electionId}`}
                className="inline-block bg-hcte hover:bg-hcte-light text-white font-semibold py-3 px-8 rounded-lg transition-colors">
                Retour à l&apos;élection
              </a>
            </div>
          )}
        </div>
      </main>
    </>
  );
}
