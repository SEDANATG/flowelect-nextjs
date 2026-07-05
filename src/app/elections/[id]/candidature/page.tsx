'use client';

import { useState, useEffect, useMemo, useRef, use } from 'react';
import { Navbar } from '@/components/layout/Navbar';
import { StepIndicator } from '@/components/elections/StepIndicator';
import { OtpInput } from '@/components/ui/OtpInput';
import { WhatsAppInvitePanel } from '@/components/ui/WhatsAppInvitePanel';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

type Step = 'auth' | 'channel' | 'otp' | 'form';
type Section = 'a' | 'b' | 'c' | 'd' | 'e';

const sections: { key: Section; title: string; description: string }[] = [
  { key: 'a', title: 'A. Identité et parcours', description: 'Informations personnelles et professionnelles' },
  { key: 'b', title: 'B. Profil et compétences', description: 'Biographie, capacités et inspiration' },
  { key: 'c', title: 'C. Engagements et défis', description: 'Vos initiatives et les défis rencontrés' },
  { key: 'd', title: 'D. Vision et propositions', description: 'Secteurs prioritaires et suggestions' },
  { key: 'e', title: 'E. Documents', description: 'Pièces justificatives à fournir' },
];

const experienceOptions = [
  { value: 'less_5', label: 'Moins de 5 ans' },
  { value: '5_10', label: '5 à 10 ans' },
  { value: '10_15', label: '10 à 15 ans' },
  { value: '15_20', label: '15 à 20 ans' },
  { value: 'more_20', label: 'Plus de 20 ans' },
];

const residenceOptions = [
  { value: 'choice_1', label: 'Moins de 5 ans' },
  { value: 'choice_2', label: '5 à 9 ans' },
  { value: 'choice_3', label: '10 à 14 ans' },
  { value: 'choice_4', label: '15 à 20 ans' },
  { value: 'choice_5', label: 'Plus de 20 ans' },
];

function ExistingDocCard({ doc, onRemove, locked = false }: { doc: { id: number; file_name: string; mime_type: string; minio_key: string }; onRemove: () => void; locked?: boolean }) {
  const isImage = (doc.mime_type || '').startsWith('image/');
  const ext = (doc.file_name.split('.').pop() || '').toUpperCase();
  return (
    <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-lg px-4 py-3">
      <div className="w-10 h-10 rounded-lg bg-white border border-green-200 flex items-center justify-center text-xs font-semibold text-green-700">
        {isImage ? 'IMG' : (ext || 'PDF')}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-800 truncate">{doc.file_name}</p>
        <p className="text-xs text-green-700">Document déjà enregistré</p>
      </div>
      {!locked && (
        <button type="button" onClick={onRemove} className="text-red-500 hover:text-red-700 text-sm font-medium">
          Retirer
        </button>
      )}
    </div>
  );
}

const sectorOptions = [
  { value: 'immobilier', label: 'Immobilier' },
  { value: 'entreprises', label: 'Entreprises / Activités professionnelles' },
  { value: 'services', label: 'Services' },
  { value: 'agriculture', label: 'Agriculture' },
  { value: 'sante', label: 'Santé et Éducation' },
  { value: 'autres', label: 'Autres' },
];

export default function CandidaturePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const electionId = parseInt(id, 10);

  const { user, isAuthenticated } = useAuth();
  const [step, setStep] = useState<Step>('auth');
  const [activeSection, setActiveSection] = useState<Section>('a');
  const [candidatureClosed, setCandidatureClosed] = useState(false);
  const [autoLoginDone, setAutoLoginDone] = useState(false);

  // Check if candidatures are closed
  useEffect(() => {
    api.getSettings().then(r => {
      if (r.success && r.data?.candidature_closed) setCandidatureClosed(true);
    }).catch((err) => console.error("Request failed:", err));
  }, []);

  // Auto-login: if user is already authenticated, skip auth + OTP steps
  useEffect(() => {
    if (autoLoginDone || !isAuthenticated || !user?.hcte_code) return;
    setAutoLoginDone(true);

    const userCode = user.hcte_code;
    setHcteCode(userCode);
    setHcteId(userCode);

    // Load profile for circonscription + read-only electeur banner.
    api.getProfile().then(prof => {
      if (prof.success && prof.data) {
        const p = prof.data;
        setElecteurProfile({
          last_name: p.last_name, first_name: p.first_name,
          email: p.email, phone: p.phone, country_code: p.country_code,
        });
        if (p.country_code) {
          api.getConstituencyByCountry(p.country_code).then(circ => {
            if (circ.success && circ.data) setCirconscription(`${circ.data.name} (${circ.data.code})`);
          }).catch((err) => console.error("Request failed:", err));
        }
      }
    }).catch((err) => console.error("Request failed:", err));

    // Load existing candidature
    api.getCandidature(userCode).then((cand) => {
      if (cand.success && cand.data) {
        const d = cand.data;
        if (d.circonscription) setCirconscription(d.circonscription);
        if (d.application_status) setApplicationStatus(d.application_status);
        setFormData(prev => {
          const merged = { ...prev };
          for (const key in d) { if (key in merged && d[key]) merged[key] = d[key]; }
          return merged;
        });
        setCompletion(cand.completion || 0);
      }
    }).catch((err) => console.error("Request failed:", err));

    loadExistingDocs(userCode);
    setStep('form');
  }, [isAuthenticated, user, autoLoginDone]);

  // Auth
  const [hcteId, setHcteId] = useState('');
  const [phone, setPhone] = useState('');
  const [hcteCode, setHcteCode] = useState('');
  const [circonscription, setCirconscription] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // OTP
  const [otpError, setOtpError] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpChannel, setOtpChannel] = useState<'sms' | 'whatsapp'>('sms');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [waInviteStep, setWaInviteStep] = useState(false);
  const [waOtpNumber, setWaOtpNumber] = useState('');
  const [waInviteMessage, setWaInviteMessage] = useState('');

  // Profil électeur — affiché en bandeau read-only en tête du formulaire pour
  // éviter au candidat de re-saisir des infos déjà fournies à l'inscription.
  const [electeurProfile, setElecteurProfile] = useState<{
    last_name?: string;
    first_name?: string;
    email?: string;
    phone?: string;
    country_code?: string;
    country_name?: string;
  } | null>(null);

  // Form
  const [formData, setFormData] = useState<Record<string, string>>({
    job_name: '', experience_year: '', residence_year: '',
    candidate_company: '', company_address: '',
    is_outgoing_delegate: '', outgoing_mandate_report: '',
    biography: '', capacity_mobilisation: '', candidate_team: '',
    candidate_challenges: '', candidate_inspiration: '',
    candidate_sectors: '', candidate_services: '', other_invest: '',
    candidate_suggestions: '',
    candidate_photo: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [docMotivation, setDocMotivation] = useState<File | null>(null);
  const [docIdentity, setDocIdentity] = useState<File | null>(null);
  const [docCv, setDocCv] = useState<File | null>(null);
  const [docUploadStatus, setDocUploadStatus] = useState<Record<string, string>>({});
  const uploadedDocsRef = useRef<{ motivation?: string; identity?: string; cv?: string; photo?: string }>({});
  type ExistingDoc = { id: number; file_name: string; mime_type: string; minio_key: string };
  const [existingDocs, setExistingDocs] = useState<{ lettre_motivation?: ExistingDoc; piece_identite?: ExistingDoc; cv?: ExistingDoc; candidature_photo?: ExistingDoc }>({});
  const [completion, setCompletion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveMessage, setSaveMessage] = useState('');
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [applicationStatus, setApplicationStatus] = useState<string>('draft');

  const inputClass = "w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:ring-2 focus:ring-hcte focus:border-transparent outline-none";
  const textareaClass = inputClass + " min-h-[120px]";
  const isLocked = applicationStatus !== 'draft';

  // Live completion % — same 13-item denominator as the server, but reflects
  // the in-progress local state (file picks not yet saved, text fields being
  // typed) so the progress bar moves immediately rather than only after save.
  const liveCompletion = useMemo(() => {
    const textFields = [
      'job_name', 'experience_year', 'residence_year',
      'biography', 'capacity_mobilisation',
      'candidate_challenges', 'candidate_inspiration',
      'candidate_sectors', 'candidate_suggestions',
    ];
    let filled = 0;
    for (const f of textFields) if ((formData[f] || '').toString().trim()) filled++;
    if (formData.candidate_photo || existingDocs.candidature_photo) filled++;
    if (docMotivation || existingDocs.lettre_motivation) filled++;
    if (docIdentity || existingDocs.piece_identite) filled++;
    if (docCv || existingDocs.cv) filled++;
    return Math.round((filled / 13) * 100);
  }, [formData, docMotivation, docIdentity, docCv, existingDocs]);

  // Display the higher of (server-saved completion, live completion). The
  // server value can briefly be higher if it knows about MinIO docs the client
  // hasn't fetched yet; the live value reflects unsaved progress.
  const displayCompletion = Math.max(completion, liveCompletion);

  const sectionKeys: Section[] = ['a', 'b', 'c', 'd', 'e'];
  const sectionIdx = sectionKeys.indexOf(activeSection);
  const isFirstSection = sectionIdx === 0;
  const isLastSection = sectionIdx === sectionKeys.length - 1;
  const goToSection = (delta: number) => {
    const next = sectionKeys[sectionIdx + delta];
    if (next) {
      setActiveSection(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Charge la liste des documents déjà uploadés sous {code}/candidature/ pour
  // afficher "déjà fourni · Retirer" au lieu d'un widget upload vide.
  async function loadExistingDocs(code: string) {
    if (!code) return;
    try {
      const res = await api.listDocuments(code, 'candidature');
      if (!res.success || !Array.isArray(res.data)) return;
      const next: { lettre_motivation?: ExistingDoc; piece_identite?: ExistingDoc; cv?: ExistingDoc; candidature_photo?: ExistingDoc } = {};
      for (const d of res.data) {
        const slot = d.document_type as 'lettre_motivation' | 'piece_identite' | 'cv' | 'candidature_photo';
        if (slot === 'lettre_motivation' || slot === 'piece_identite' || slot === 'cv' || slot === 'candidature_photo') {
          if (!next[slot]) next[slot] = { id: d.id, file_name: d.file_name, mime_type: d.mime_type, minio_key: d.minio_key };
        }
      }
      setExistingDocs(next);
    } catch (e) {
      console.error('[Candidature listDocuments]', e);
    }
  }

  async function removeExistingDoc(slot: 'lettre_motivation' | 'piece_identite' | 'cv' | 'candidature_photo') {
    const doc = existingDocs[slot];
    if (!doc) return;
    if (!confirm('Retirer ce document ?')) return;
    try {
      await api.deleteDocument(doc.id);
      setExistingDocs(prev => { const n = { ...prev }; delete n[slot]; return n; });
      // Allow re-upload in same session
      if (slot === 'lettre_motivation') uploadedDocsRef.current.motivation = undefined;
      else if (slot === 'piece_identite') uploadedDocsRef.current.identity = undefined;
      else if (slot === 'cv') uploadedDocsRef.current.cv = undefined;
      else if (slot === 'candidature_photo') uploadedDocsRef.current.photo = undefined;
    } catch (e) {
      console.error('[Candidature deleteDocument]', e);
      setSaveMessage('Erreur lors de la suppression du document.');
    }
  }

  // Envoyer OTP pour vérification
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      // Check_only : vérifier que l'identifiant/téléphone existe sans envoyer d'OTP
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const result = await api.requestOtp(hcteId.trim(), true);
      if (result.success) {
        setMaskedPhone(result.masked_phone || '');
        setStep('channel');
      } else {
        setAuthError(result.message || 'Identifiant introuvable.');
      }
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { message?: string } } };
      setAuthError(axiosErr.response?.data?.message || "Erreur lors de la vérification.");
    } finally { setAuthLoading(false); }
  };

  const sendCandidatureOtp = async (channel: 'sms' | 'whatsapp') => {
    setOtpChannel(channel);
    setAuthLoading(true);
    setAuthError('');
    setWaInviteStep(false);
    try {
      const result = await api.requestOtp(hcteId.trim(), false, channel);
      if (result.success) {
        if (channel === 'whatsapp' && (result.await_user_message || result.await_consent)) {
          setWaOtpNumber(result.whatsapp_number || '');
          setWaInviteMessage(result.consent_message || '');
          setWaInviteStep(true);
        }
        setStep('otp');
      } else {
        setAuthError(result.message || "Erreur lors de l'envoi du code.");
      }
    } catch {
      setAuthError("Erreur lors de l'envoi du code.");
    } finally { setAuthLoading(false); }
  };

  useEffect(() => {
    if (!waInviteStep || otpChannel !== 'whatsapp') return;

    const interval = setInterval(async () => {
      try {
        const result = await api.checkWhatsAppOtpStatus({ hcte_code: hcteId.trim() });
        if (result.otp_sent) {
          clearInterval(interval);
          setWaInviteStep(false);
        }
      } catch {
        // Continue polling
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [waInviteStep, otpChannel, hcteId]);

  // Vérifier OTP + charger candidature existante
  const handleOtpComplete = async (code: string) => {
    setOtpLoading(true);
    setOtpError(false);
    try {
      const result = await api.verifyOtp(hcteId.trim(), code);
      if (result.success && result.user) {
        const userHcteCode = result.user.hcte_code;
        setHcteCode(userHcteCode);

        // Charger le profil pour récupérer le pays de résidence, puis dériver la circonscription
        try {
          const prof = await api.getProfile();
          if (prof.success && prof.data) {
            const p = prof.data;
            setElecteurProfile({
              last_name: p.last_name, first_name: p.first_name,
              email: p.email, phone: p.phone, country_code: p.country_code,
            });
            if (p.country_code) {
              try {
                const circ = await api.getConstituencyByCountry(p.country_code);
                if (circ.success && circ.data) {
                  setCirconscription(`${circ.data.name} (${circ.data.code})`);
                }
              } catch {
                // Aucune circonscription liée à ce pays
              }
            }
          }
        } catch { /* profile unavailable */ }

        // Load existing candidature
        try {
          const cand = await api.getCandidature(userHcteCode);
          if (cand.success && cand.data) {
            if (cand.data.circonscription) setCirconscription(cand.data.circonscription);
            if (cand.data.application_status) setApplicationStatus(cand.data.application_status);
            const existing = cand.data as Record<string, string>;
            setFormData(prev => {
              const merged = { ...prev };
              for (const key in existing) {
                if (key in merged && existing[key]) {
                  merged[key] = existing[key];
                }
              }
              return merged;
            });
            setCompletion(cand.completion || 0);
          }
        } catch { /* no existing candidature */ }
        loadExistingDocs(userHcteCode);
        setStep('form');
      } else {
        setOtpError(true);
        setAuthError('Code invalide ou expiré.');
      }
    } catch {
      setOtpError(true);
    } finally { setOtpLoading(false); }
  };

  // Upload des pièces vers MinIO (bucket hcte-documents) sous {HCTE_CODE}/candidature/.
  // Idempotent : on ne ré-envoie pas un fichier déjà uploadé dans la session (signature name+size).
  const uploadCandidatureDocs = async (uploadCode: string) => {
    if (!uploadCode) return;
    const docsToUpload: { file: File; type: string; key: 'motivation' | 'identity' | 'cv' | 'photo' }[] = [];

    if (formData.candidate_photo) {
      const photoSig = formData.candidate_photo.slice(0, 64) + ':' + formData.candidate_photo.length;
      if (uploadedDocsRef.current.photo !== photoSig) {
        try {
          const photoBlob = await fetch(formData.candidate_photo).then(r => r.blob());
          docsToUpload.push({ file: new File([photoBlob], 'photo_candidat.jpg', { type: 'image/jpeg' }), type: 'candidature_photo', key: 'photo' });
        } catch { /* skip */ }
      }
    }

    const sig = (f: File) => `${f.name}:${f.size}:${f.lastModified}`;
    if (docMotivation && uploadedDocsRef.current.motivation !== sig(docMotivation)) {
      docsToUpload.push({ file: docMotivation, type: 'lettre_motivation', key: 'motivation' });
    }
    if (docIdentity && uploadedDocsRef.current.identity !== sig(docIdentity)) {
      docsToUpload.push({ file: docIdentity, type: 'piece_identite', key: 'identity' });
    }
    if (docCv && uploadedDocsRef.current.cv !== sig(docCv)) {
      docsToUpload.push({ file: docCv, type: 'cv', key: 'cv' });
    }

    if (docsToUpload.length === 0) return;

    const fd = new FormData();
    fd.append('phone', phone || user?.phone || '');
    fd.append('hcte_code', uploadCode);
    fd.append('folder', 'candidature');
    fd.append('document_type', 'candidature');
    docsToUpload.forEach(({ file, type }) => {
      fd.append('files[]', file);
      fd.append('file_types[]', type);
    });

    const res = await fetch('/api/hcte/documents/upload', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data?.success) {
      docsToUpload.forEach(d => {
        uploadedDocsRef.current[d.key] = d.key === 'photo'
          ? formData.candidate_photo.slice(0, 64) + ':' + formData.candidate_photo.length
          : sig(d.file);
      });
      // Refresh server-side doc list so the UI shows the green "déjà enregistré" cards
      // and clears the local File slots that have just been persisted.
      try {
        await loadExistingDocs(uploadCode);
        if (docsToUpload.some(d => d.key === 'motivation')) setDocMotivation(null);
        if (docsToUpload.some(d => d.key === 'identity')) setDocIdentity(null);
        if (docsToUpload.some(d => d.key === 'cv')) setDocCv(null);
      } catch { /* non-critical */ }
    }
  };

  // Sauvegarde progressive
  const handleSave = async () => {
    const code = hcteCode || user?.hcte_code || '';
    if (!code) {
      setSaveMessage('Erreur : identifiant HCTE non disponible. Reconnectez-vous.');
      return;
    }
    setSaving(true);
    setSaveMessage('');
    try {
      // Persist the auto-derived circonscription so the candidature record
      // keeps its own copy independent of the electeur's country lookup.
      const payload = circonscription ? { ...formData, circonscription } : formData;
      const result = await api.saveCandidature(code, payload);
      if (result.success) {
        setCompletion(result.completion || 0);
        setLastSaved(new Date());
        try { await uploadCandidatureDocs(code); } catch (e) { console.error('[Candidature Upload Error]', e); }
        setSaveMessage('Candidature sauvegardée avec succès.');
        setTimeout(() => setSaveMessage(''), 3000);
      } else {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setSaveMessage((result as any).message || 'Erreur lors de la sauvegarde.');
      }
    } catch (err) {
      console.error('[Candidature Save Error]', err);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const axiosErr = err as any;
      const msg = axiosErr?.response?.data?.message || 'Erreur lors de la sauvegarde.';
      setSaveMessage(msg);
    } finally { setSaving(false); }
  };

  // Auto-save toutes les 2 minutes
  useEffect(() => {
    if (step !== 'form') return;
    const interval = setInterval(() => { handleSave(); }, 120000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, formData]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) setFieldErrors(prev => { const next = { ...prev }; delete next[name]; return next; });
  };

  const requiredFields: Record<string, string> = {
    job_name: 'La profession est requise.',
    experience_year: 'La durée d\'expérience est requise.',
    residence_year: 'Le nombre d\'années de résidence est requis.',
    biography: 'La biographie est requise.',
    capacity_mobilisation: 'La capacité de mobilisation est requise.',
    candidate_challenges: 'Les impacts de vos initiatives sont requis.',
    candidate_inspiration: 'Les défis rencontrés sont requis.',
    candidate_sectors: 'Le secteur prioritaire est requis.',
    candidate_suggestions: 'Les observations et suggestions sont requises.',
  };

  const validateCandidature = (): boolean => {
    const errors: Record<string, string> = {};
    for (const [field, msg] of Object.entries(requiredFields)) {
      if (!formData[field]?.trim()) errors[field] = msg;
    }
    if (formData.is_outgoing_delegate === 'yes' && !formData.outgoing_mandate_report?.trim()) {
      errors.outgoing_mandate_report = 'Le bilan de mandat est requis pour les délégués sortants.';
    }
    if (!formData.candidate_photo && !existingDocs.candidature_photo) errors.candidate_photo = 'La photo du candidat est requise.';
    if (!docMotivation && !existingDocs.lettre_motivation) errors.doc_motivation = 'La lettre de motivation est requise.';
    if (!docIdentity && !existingDocs.piece_identite) errors.doc_identity = 'L\'extrait de naissance ou la pièce d\'identité est requis.';
    if (!docCv && !existingDocs.cv) errors.doc_cv = 'Le CV est requis.';
    setFieldErrors(errors);
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      // Find which section the error is in and switch to it
      const sectionMap: Record<string, Section> = {
        candidate_photo: 'a',
        job_name: 'a', experience_year: 'a', residence_year: 'a', candidate_company: 'a', company_address: 'a',
        is_outgoing_delegate: 'a', outgoing_mandate_report: 'a',
        biography: 'b', capacity_mobilisation: 'b', candidate_team: 'b',
        candidate_challenges: 'c', candidate_inspiration: 'c',
        candidate_sectors: 'd', candidate_services: 'd', other_invest: 'd', candidate_suggestions: 'd',
        doc_motivation: 'e', doc_identity: 'e', doc_cv: 'e',
      };
      const targetSection = sectionMap[firstError];
      if (targetSection && targetSection !== activeSection) setActiveSection(targetSection);
      setTimeout(() => {
        const el = document.querySelector(`[data-field="${firstError}"]`);
        if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('animate-pulse'); setTimeout(() => el.classList.remove('animate-pulse'), 2000); }
      }, 200);
      setSaveMessage(`${Object.keys(errors).length} champ(s) obligatoire(s) à compléter.`);
      return false;
    }
    return true;
  };

  const getFieldClass = (name: string) => {
    if (fieldErrors[name]) return inputClass.replace('border-gray-300', 'border-2 border-red-400 bg-red-50');
    return inputClass;
  };
  const getTextareaClass = (name: string) => {
    if (fieldErrors[name]) return textareaClass.replace('border-gray-300', 'border-2 border-red-400 bg-red-50');
    return textareaClass;
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Limite à 2 MB
    if (file.size > 2 * 1024 * 1024) {
      setSaveMessage('La photo doit faire moins de 2 Mo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setFormData(prev => ({ ...prev, candidate_photo: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitCandidature = async () => {
    if (!validateCandidature()) return;
    if (!confirm('Confirmer la soumission de votre candidature ? Vous ne pourrez plus la modifier.')) return;
    setSubmitting(true);
    try {
      const code = hcteCode || user?.hcte_code || '';
      const result = await api.saveCandidature(code, { ...formData, ...(circonscription ? { circonscription } : {}), application_status: 'pending' });
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((result as any).success) {
        setApplicationStatus('pending');
        setSaveMessage('Candidature soumise avec succès !');

        // Upload all candidature documents to MinIO (idempotent — skips files already uploaded)
        const uploadCode = code || hcteCode || user?.hcte_code || '';
        try { await uploadCandidatureDocs(uploadCode); } catch (e) { console.error('[Candidature Upload Error]', e); }
      } else {
        setSaveMessage("Erreur lors de la soumission. Réessayez.");
      }
    } catch {
      setSaveMessage("Erreur lors de la soumission. Réessayez.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-12">
          <StepIndicator currentPhase="candidacy" currentStep="Dépôt de candidature" />

          {/* ═══ AUTHENTIFICATION ═══ */}
          {/* Candidatures fermées */}
          {candidatureClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8 text-center max-w-lg mx-auto">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">Candidatures fermées</h2>
              <p className="text-gray-600 mb-6">La période de dépôt des candidatures est terminée. Les nouvelles candidatures ne sont plus acceptées.</p>
              <a href={`/elections/${electionId}`} className="bg-hcte hover:bg-hcte-light text-white font-semibold py-2.5 px-6 rounded-lg transition-colors">
                Retour à l&apos;élection
              </a>
            </div>
          )}

          {step === 'auth' && !candidatureClosed && (
            <div className="bg-white rounded-xl shadow-sm p-8 max-w-lg mx-auto">
              <h1 className="text-2xl font-bold text-gray-900 mb-2">Dépôt de candidature</h1>
              <p className="text-gray-600 mb-6">Identifiez-vous avec votre HCTE ID pour accéder au formulaire de candidature.</p>

              {circonscription && (
                <div className="bg-hcte-50 border border-hcte-100 rounded-lg p-3 mb-6 text-sm text-hcte">
                  Circonscription détectée : <strong>{circonscription}</strong>
                </div>
              )}

              {authError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{authError}</div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Identifiant HCTE ou téléphone</label>
                  <input type="text" value={hcteId} onChange={e => {
                    const val = e.target.value;
                    const isPhoneish = /^[\+\d\s\-\.\(\)]+$/.test(val);
                    setHcteId(isPhoneish ? val : val.toUpperCase());
                  }}
                    placeholder="Ex: HCTE2026105001 ou +22892146591"
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg font-mono focus:ring-2 focus:ring-hcte focus:border-transparent outline-none" required />
                  <p className="text-xs text-gray-400 mt-2">L&apos;identifiant HCTE ou le numéro de téléphone utilisé lors de votre inscription.</p>
                </div>
                <button type="submit" disabled={authLoading || !hcteId}
                  className="w-full bg-hcte hover:bg-hcte-light disabled:bg-gray-300 text-white font-semibold py-3 rounded-lg transition-colors">
                  {authLoading ? 'Vérification...' : 'Continuer'}
                </button>
              </form>
            </div>
          )}

          {/* ═══ CHOIX DU CANAL ═══ */}
          {step === 'channel' && (
            <div className="bg-white rounded-xl shadow-sm p-8 max-w-lg mx-auto">
              <button onClick={() => { setStep('auth'); setAuthError(''); }}
                className="text-sm text-hcte hover:text-hcte-light mb-4">← Changer d&apos;identifiant</button>

              <div className="text-center mb-8">
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-gray-900">Recevoir le code</h2>
                <p className="text-gray-600 mt-2">
                  Un code sera envoyé au <strong className="font-mono">{maskedPhone}</strong>
                </p>
              </div>

              {authError && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{authError}</div>
              )}

              <div className="space-y-3">
                <button type="button" onClick={() => sendCandidatureOtp('sms')} disabled={authLoading}
                  className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-hcte hover:bg-hcte/5 transition-all disabled:opacity-50">
                  <div className="w-12 h-12 bg-hcte-50 rounded-full flex items-center justify-center flex-shrink-0">
                    <svg className="w-6 h-6 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z"/></svg>
                  </div>
                  <div className="text-left flex-1">
                    <p className="font-semibold text-gray-900">Par SMS</p>
                    <p className="text-sm text-gray-500">Recevoir le code par message texte</p>
                  </div>
                </button>
                <button type="button" onClick={() => sendCandidatureOtp('whatsapp')} disabled={authLoading}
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

              {authLoading && (
                <div className="flex items-center justify-center gap-2 text-sm text-hcte mt-4">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" /> Envoi du code...
                </div>
              )}
            </div>
          )}

          {/* ═══ OTP ═══ */}
          {step === 'otp' && (
            <div className="bg-white rounded-xl shadow-sm p-8 max-w-lg mx-auto text-center">
              <button onClick={() => { setStep('channel'); setOtpError(false); setAuthError(''); setWaInviteStep(false); }}
                className="block text-sm text-hcte hover:text-hcte-light mb-4">← Changer de canal</button>

              {waInviteStep && waOtpNumber && waInviteMessage ? (
                <WhatsAppInvitePanel
                  whatsappNumber={waOtpNumber}
                  inviteMessage={waInviteMessage}
                  onSent={() => setWaInviteStep(false)}
                  onUseSms={() => {
                    setWaInviteStep(false);
                    sendCandidatureOtp('sms');
                  }}
                />
              ) : (
                <>
                  <h2 className="text-xl font-bold text-gray-900 mb-2">Vérification</h2>
                  <p className="text-gray-500 mb-6">
                    Code envoyé par {otpChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'} au <strong className="font-mono">{maskedPhone}</strong>
                  </p>
                  {authError && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-4 text-sm">{authError}</div>}
                  <OtpInput length={6} onComplete={handleOtpComplete} disabled={otpLoading} error={otpError} />
                  {otpLoading && (
                    <div className="flex items-center justify-center gap-2 text-sm text-hcte mt-4">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" /> Vérification...
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ═══ FORMULAIRE DE CANDIDATURE ═══ */}
          {step === 'form' && (
            <div>
              {/* Header avec barre de progression */}
              <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h1 className="text-xl font-bold text-gray-900">Ma candidature</h1>
                    <p className="text-sm text-gray-500">Circonscription : <strong className="text-hcte">{circonscription || 'Non détectée'}</strong></p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-hcte">{displayCompletion}%</p>
                    <p className="text-xs text-gray-500">complété</p>
                  </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                  <div className="bg-hcte h-2.5 rounded-full transition-all duration-500" style={{ width: `${displayCompletion}%` }} />
                </div>
                {lastSaved && (
                  <p className="text-xs text-gray-400 mt-2">Dernière sauvegarde : {lastSaved.toLocaleTimeString('fr-FR')}</p>
                )}
              </div>

              {/* Bandeau électeur — données déjà fournies à l'inscription, en lecture seule */}
              {electeurProfile && (electeurProfile.first_name || electeurProfile.last_name || electeurProfile.phone || electeurProfile.email) && (
                <div className="bg-hcte-50 border border-hcte-100 rounded-xl shadow-sm p-4 mb-6">
                  <p className="text-xs font-semibold text-hcte uppercase tracking-wider mb-3">Vos informations d&apos;électeur</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    {(electeurProfile.first_name || electeurProfile.last_name) && (
                      <div>
                        <p className="text-xs text-gray-500">Nom complet</p>
                        <p className="font-medium text-gray-900">{[electeurProfile.first_name, electeurProfile.last_name].filter(Boolean).join(' ')}</p>
                      </div>
                    )}
                    {electeurProfile.phone && (
                      <div>
                        <p className="text-xs text-gray-500">Téléphone</p>
                        <p className="font-medium text-gray-900 font-mono">{electeurProfile.phone}</p>
                      </div>
                    )}
                    {electeurProfile.email && (
                      <div>
                        <p className="text-xs text-gray-500">Email</p>
                        <p className="font-medium text-gray-900 break-all">{electeurProfile.email}</p>
                      </div>
                    )}
                    {electeurProfile.country_code && (
                      <div>
                        <p className="text-xs text-gray-500">Pays de résidence</p>
                        <p className="font-medium text-gray-900">{electeurProfile.country_code}</p>
                      </div>
                    )}
                    {circonscription && (
                      <div className="sm:col-span-2">
                        <p className="text-xs text-gray-500">Circonscription</p>
                        <p className="font-medium text-hcte">{circonscription}</p>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 mt-3">Ces informations proviennent de votre inscription comme électeur — pas besoin de les ressaisir.</p>
                </div>
              )}

              {/* Bandeau verrou — candidature déjà soumise/validée/rejetée */}
              {isLocked && (
                <div className={`rounded-xl shadow-sm p-4 mb-6 border-2 ${
                  applicationStatus === 'pending' ? 'bg-yellow-50 border-yellow-200 text-yellow-800' :
                  applicationStatus === 'validated' ? 'bg-green-50 border-green-200 text-green-800' :
                  'bg-red-50 border-red-200 text-red-800'
                }`}>
                  <p className="font-semibold">
                    {applicationStatus === 'pending' && 'Candidature soumise — en cours d\'examen.'}
                    {applicationStatus === 'validated' && 'Candidature validée.'}
                    {applicationStatus === 'rejected' && 'Candidature rejetée.'}
                  </p>
                  <p className="text-sm mt-1 opacity-90">
                    Votre candidature ne peut plus être modifiée. Consultez votre tableau de bord pour suivre l&apos;avancement.
                  </p>
                </div>
              )}

              {/* Navigation sections — hidden when candidature is locked (already submitted) */}
              {!isLocked && (
                <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
                  {sections.map(s => (
                    <button key={s.key} onClick={() => setActiveSection(s.key)}
                      className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                        activeSection === s.key ? 'bg-hcte text-white' : 'bg-white text-gray-700 hover:bg-gray-100'
                      }`}>
                      {s.title}
                    </button>
                  ))}
                </div>
              )}

              {/* Form sections — hidden once submitted; the locked banner above
                  conveys the status and the dashboard link is available in the navbar. */}
              {!isLocked && (
              <fieldset disabled={isLocked} className={isLocked ? 'opacity-90' : ''}>

              {/* Section A */}
              {activeSection === 'a' && (
                <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">A. Identité et parcours professionnel</h2>

                  {/* Photo du candidat */}
                  <div data-field="candidate_photo">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Photo du candidat <span className="text-red-400">*</span></label>
                    <div className={`flex items-center gap-4 ${fieldErrors.candidate_photo ? 'p-3 rounded-lg border-2 border-red-400 bg-red-50' : ''}`}>
                      <div className="w-24 h-24 rounded-full bg-gray-100 border-2 border-gray-200 flex items-center justify-center overflow-hidden shrink-0">
                        {formData.candidate_photo ? (
                          <img src={formData.candidate_photo} alt="Candidat" className="w-full h-full object-cover" />
                        ) : (
                          <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                          </svg>
                        )}
                      </div>
                      <div className="flex-1">
                        {!isLocked && (
                          <label className="inline-block cursor-pointer bg-hcte hover:bg-hcte-light text-white font-medium px-4 py-2 rounded-lg transition-colors text-sm">
                            {formData.candidate_photo ? 'Changer la photo' : 'Choisir une photo'}
                            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoChange} className="hidden" />
                          </label>
                        )}
                        {!isLocked && <p className="text-xs text-gray-400 mt-2">JPG, PNG ou WebP · max 2 Mo · visible sur le bulletin de vote</p>}
                      </div>
                    </div>
                    {fieldErrors.candidate_photo && <p className="text-red-500 text-xs mt-1">{fieldErrors.candidate_photo}</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div data-field="job_name">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Profession <span className="text-red-400">*</span></label>
                      <input type="text" name="job_name" value={formData.job_name} onChange={handleChange} className={getFieldClass('job_name')} />
                      {fieldErrors.job_name && <p className="text-red-500 text-xs mt-1">{fieldErrors.job_name}</p>}
                    </div>
                    <div data-field="experience_year">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Durée d&apos;expérience <span className="text-red-400">*</span></label>
                      <select name="experience_year" value={formData.experience_year} onChange={handleChange} className={getFieldClass('experience_year')}>
                        <option value="">Sélectionner</option>
                        {experienceOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                      {fieldErrors.experience_year && <p className="text-red-500 text-xs mt-1">{fieldErrors.experience_year}</p>}
                    </div>
                  </div>
                  <div data-field="residence_year">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nombre d&apos;années de résidence <span className="text-red-400">*</span></label>
                    <select name="residence_year" value={formData.residence_year} onChange={handleChange} className={getFieldClass('residence_year')}>
                      <option value="">Sélectionner</option>
                      {residenceOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {fieldErrors.residence_year && <p className="text-red-500 text-xs mt-1">{fieldErrors.residence_year}</p>}
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Entreprise / Structure</label>
                    <input type="text" name="candidate_company" value={formData.candidate_company} onChange={handleChange} className={inputClass} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Adresse de l&apos;entreprise</label>
                    <input type="text" name="company_address" value={formData.company_address} onChange={handleChange} className={inputClass} />
                  </div>

                  {/* Délégué sortant */}
                  <div className="border-t pt-4 mt-4" data-field="is_outgoing_delegate">
                    <label className="block text-sm font-medium text-gray-700 mb-2">Êtes-vous un délégué pays sortant ?</label>
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="is_outgoing_delegate" value="yes" checked={formData.is_outgoing_delegate === 'yes'} onChange={handleChange}
                          className="w-4 h-4 text-hcte border-gray-300 focus:ring-hcte" />
                        <span className="text-sm text-gray-700">Oui</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="is_outgoing_delegate" value="no" checked={formData.is_outgoing_delegate === 'no'} onChange={handleChange}
                          className="w-4 h-4 text-hcte border-gray-300 focus:ring-hcte" />
                        <span className="text-sm text-gray-700">Non</span>
                      </label>
                    </div>
                  </div>

                  {formData.is_outgoing_delegate === 'yes' && (
                    <div data-field="outgoing_mandate_report">
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Bilan de votre mandat <span className="text-red-400">*</span>
                      </label>
                      <textarea name="outgoing_mandate_report" value={formData.outgoing_mandate_report} onChange={handleChange}
                        className={getTextareaClass('outgoing_mandate_report')}
                        placeholder="Décrivez les réalisations de votre mandat, les actions menées, les résultats obtenus et les défis rencontrés..." />
                      {fieldErrors.outgoing_mandate_report && <p className="text-red-500 text-xs mt-1">{fieldErrors.outgoing_mandate_report}</p>}
                    </div>
                  )}
                </div>
              )}

              {/* Section B */}
              {activeSection === 'b' && (
                <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">B. Profil et compétences</h2>
                  <div data-field="biography">
                    <label className="block text-sm font-medium text-gray-700 mb-1">B.1. Biographie succincte <span className="text-red-400">*</span></label>
                    <textarea name="biography" value={formData.biography} onChange={handleChange} className={getTextareaClass('biography')}
                      placeholder="Présentez votre parcours, vos compétences et votre expérience..." />
                    {fieldErrors.biography && <p className="text-red-500 text-xs mt-1">{fieldErrors.biography}</p>}
                  </div>
                  <div data-field="capacity_mobilisation">
                    <label className="block text-sm font-medium text-gray-700 mb-1">B.2. Capacité à mobiliser des ressources <span className="text-red-400">*</span></label>
                    <textarea name="capacity_mobilisation" value={formData.capacity_mobilisation} onChange={handleChange} className={getTextareaClass('capacity_mobilisation')}
                      placeholder="Décrivez votre capacité à mobiliser des ressources humaines, économiques et techniques..." />
                    {fieldErrors.capacity_mobilisation && <p className="text-red-500 text-xs mt-1">{fieldErrors.capacity_mobilisation}</p>}
                  </div>
                  <div data-field="candidate_team">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Votre équipe</label>
                    <textarea name="candidate_team" value={formData.candidate_team} onChange={handleChange} className={textareaClass}
                      placeholder="Présentez les membres de votre équipe..." />
                  </div>
                </div>
              )}

              {/* Section C */}
              {activeSection === 'c' && (
                <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">C. Engagements et défis</h2>
                  <div data-field="candidate_challenges">
                    <label className="block text-sm font-medium text-gray-700 mb-1">C.1. Impacts de vos initiatives <span className="text-red-400">*</span></label>
                    <textarea name="candidate_challenges" value={formData.candidate_challenges} onChange={handleChange} className={getTextareaClass('candidate_challenges')}
                      placeholder="Retombées de vos initiatives vis-à-vis de votre communauté dans le pays d'adoption..." />
                    {fieldErrors.candidate_challenges && <p className="text-red-500 text-xs mt-1">{fieldErrors.candidate_challenges}</p>}
                  </div>
                  <div data-field="candidate_inspiration">
                    <label className="block text-sm font-medium text-gray-700 mb-1">C.2. Défis rencontrés <span className="text-red-400">*</span></label>
                    <textarea name="candidate_inspiration" value={formData.candidate_inspiration} onChange={handleChange} className={getTextareaClass('candidate_inspiration')}
                      placeholder="Défis auxquels vous êtes confronté lors de vos initiatives..." />
                    {fieldErrors.candidate_inspiration && <p className="text-red-500 text-xs mt-1">{fieldErrors.candidate_inspiration}</p>}
                  </div>
                </div>
              )}

              {/* Section D */}
              {activeSection === 'd' && (
                <div className="bg-white rounded-xl shadow-sm p-6 space-y-4">
                  <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">D. Vision et propositions</h2>
                  <div data-field="candidate_sectors">
                    <label className="block text-sm font-medium text-gray-700 mb-1">D.1. Secteurs prioritaires d&apos;investissement <span className="text-red-400">*</span></label>
                    <select name="candidate_sectors" value={formData.candidate_sectors} onChange={handleChange} className={getFieldClass('candidate_sectors')}>
                      <option value="">Sélectionner un secteur</option>
                      {sectorOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                    {fieldErrors.candidate_sectors && <p className="text-red-500 text-xs mt-1">{fieldErrors.candidate_sectors}</p>}
                  </div>
                  {formData.candidate_sectors === 'services' && (
                    <div data-field="candidate_services">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Précisez les services</label>
                      <textarea name="candidate_services" value={formData.candidate_services} onChange={handleChange} className={textareaClass} />
                    </div>
                  )}
                  {formData.candidate_sectors === 'autres' && (
                    <div data-field="other_invest">
                      <label className="block text-sm font-medium text-gray-700 mb-1">Précisez</label>
                      <textarea name="other_invest" value={formData.other_invest} onChange={handleChange} className={textareaClass} />
                    </div>
                  )}
                  <div data-field="candidate_suggestions">
                    <label className="block text-sm font-medium text-gray-700 mb-1">D.2. Observations et suggestions <span className="text-red-400">*</span></label>
                    <textarea name="candidate_suggestions" value={formData.candidate_suggestions} onChange={handleChange} className={getTextareaClass('candidate_suggestions')}
                      placeholder="Vos observations et suggestions sur vos attentes..." />
                    {fieldErrors.candidate_suggestions && <p className="text-red-500 text-xs mt-1">{fieldErrors.candidate_suggestions}</p>}
                  </div>
                </div>
              )}

              {/* Section E — Documents */}
              {activeSection === 'e' && (
                <div className="bg-white rounded-xl shadow-sm p-6 space-y-5">
                  <h2 className="text-lg font-semibold text-gray-900 border-b pb-2">E. Documents justificatifs</h2>
                  <p className="text-sm text-gray-500">Veuillez numériser vos documents et les soumettre en <strong>PDF</strong>. Taille maximale : 10 Mo par fichier.</p>

                  {/* Lettre de motivation */}
                  <div data-field="doc_motivation">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Lettre de motivation <span className="text-red-400">*</span></label>
                    {existingDocs.lettre_motivation ? (
                      <ExistingDocCard doc={existingDocs.lettre_motivation} onRemove={() => removeExistingDoc('lettre_motivation')} locked={isLocked} />
                    ) : (
                      <div className="flex items-center gap-3">
                        <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-4 py-2 rounded-lg transition-colors text-sm">
                          {docMotivation ? '📄 ' + docMotivation.name : 'Choisir un fichier PDF'}
                          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f && f.size > 10 * 1024 * 1024) { setDocUploadStatus(s => ({ ...s, motivation: 'Fichier trop volumineux (max 10 Mo)' })); return; }
                            if (f) { setDocMotivation(f); setDocUploadStatus(s => ({ ...s, motivation: '' })); }
                          }} />
                        </label>
                        {docMotivation && <button type="button" onClick={() => setDocMotivation(null)} className="text-red-400 hover:text-red-600 text-sm">Supprimer</button>}
                      </div>
                    )}
                    {docUploadStatus.motivation && <p className="text-red-500 text-xs mt-1">{docUploadStatus.motivation}</p>}
                    {fieldErrors.doc_motivation && <p className="text-red-500 text-xs mt-1">{fieldErrors.doc_motivation}</p>}
                  </div>

                  {/* Extrait de naissance ou pièce d'identité */}
                  <div data-field="doc_identity">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Extrait de naissance ou pièce d&apos;identité <span className="text-red-400">*</span></label>
                    {existingDocs.piece_identite ? (
                      <ExistingDocCard doc={existingDocs.piece_identite} onRemove={() => removeExistingDoc('piece_identite')} locked={isLocked} />
                    ) : (
                      <div className="flex items-center gap-3">
                        <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-4 py-2 rounded-lg transition-colors text-sm">
                          {docIdentity ? '📄 ' + docIdentity.name : 'Choisir un fichier PDF'}
                          <input type="file" accept="application/pdf,image/jpeg,image/png" className="hidden" onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f && f.size > 10 * 1024 * 1024) { setDocUploadStatus(s => ({ ...s, identity: 'Fichier trop volumineux (max 10 Mo)' })); return; }
                            if (f) { setDocIdentity(f); setDocUploadStatus(s => ({ ...s, identity: '' })); }
                          }} />
                        </label>
                        {docIdentity && <button type="button" onClick={() => setDocIdentity(null)} className="text-red-400 hover:text-red-600 text-sm">Supprimer</button>}
                      </div>
                    )}
                    {docUploadStatus.identity && <p className="text-red-500 text-xs mt-1">{docUploadStatus.identity}</p>}
                    {fieldErrors.doc_identity && <p className="text-red-500 text-xs mt-1">{fieldErrors.doc_identity}</p>}
                  </div>

                  {/* CV */}
                  <div data-field="doc_cv">
                    <label className="block text-sm font-medium text-gray-700 mb-1">CV <span className="text-red-400">*</span></label>
                    {existingDocs.cv ? (
                      <ExistingDocCard doc={existingDocs.cv} onRemove={() => removeExistingDoc('cv')} locked={isLocked} />
                    ) : (
                      <div className="flex items-center gap-3">
                        <label className="cursor-pointer bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-4 py-2 rounded-lg transition-colors text-sm">
                          {docCv ? '📄 ' + docCv.name : 'Choisir un fichier PDF'}
                          <input type="file" accept="application/pdf" className="hidden" onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f && f.size > 10 * 1024 * 1024) { setDocUploadStatus(s => ({ ...s, cv: 'Fichier trop volumineux (max 10 Mo)' })); return; }
                            if (f) { setDocCv(f); setDocUploadStatus(s => ({ ...s, cv: '' })); }
                          }} />
                        </label>
                        {docCv && <button type="button" onClick={() => setDocCv(null)} className="text-red-400 hover:text-red-600 text-sm">Supprimer</button>}
                      </div>
                    )}
                    {docUploadStatus.cv && <p className="text-red-500 text-xs mt-1">{docUploadStatus.cv}</p>}
                    {fieldErrors.doc_cv && <p className="text-red-500 text-xs mt-1">{fieldErrors.doc_cv}</p>}
                  </div>
                </div>
              )}
              </fieldset>
              )}

              {/* Bouton sauvegarder + soumettre si 100% */}
              <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex-1">
                  {saveMessage && (
                    <p className={`text-sm ${saveMessage.includes('Erreur') || saveMessage.includes('Erreur') ? 'text-red-600' : 'text-hcte'}`}>{saveMessage}</p>
                  )}
                </div>
                <div className="flex gap-3 flex-wrap">
                  {applicationStatus === 'draft' && !isFirstSection && (
                    <button type="button" onClick={() => goToSection(-1)} disabled={saving || submitting}
                      className="bg-white border border-gray-300 hover:bg-gray-50 disabled:opacity-50 text-gray-700 font-medium py-3 px-5 rounded-lg transition-colors flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
                      </svg>
                      Précédent
                    </button>
                  )}
                  {applicationStatus === 'draft' && (
                    <button type="button" onClick={handleSave} disabled={saving || submitting}
                      className="bg-gray-600 hover:bg-gray-700 disabled:bg-gray-300 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center gap-2">
                      {saving ? (
                        <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Sauvegarde...</>
                      ) : (
                        <>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
                          </svg>
                          Enregistrer
                        </>
                      )}
                    </button>
                  )}
                  {applicationStatus === 'draft' && !isLastSection && (
                    <button type="button" onClick={() => goToSection(1)} disabled={saving || submitting}
                      className="bg-hcte hover:bg-hcte-light disabled:bg-gray-300 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center gap-2">
                      Suivant
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </button>
                  )}
                  {applicationStatus === 'draft' && isLastSection && (
                    <button type="button" onClick={handleSubmitCandidature} disabled={saving || submitting}
                      className="bg-yellow-500 hover:bg-yellow-400 disabled:bg-gray-300 text-hcte-dark font-bold py-3 px-8 rounded-lg transition-all hover:scale-105 shadow-lg shadow-yellow-500/20 flex items-center gap-2">
                      {submitting ? (
                        <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte-dark" /> Soumission...</>
                      ) : (
                        <>
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          Soumettre ma candidature
                        </>
                      )}
                    </button>
                  )}
                  {applicationStatus === 'pending' && (
                    <div className="inline-flex items-center gap-2 bg-yellow-50 text-yellow-700 border border-yellow-200 font-medium px-5 py-3 rounded-lg">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Candidature soumise — en cours d&apos;examen
                    </div>
                  )}
                  {applicationStatus === 'validated' && (
                    <div className="inline-flex items-center gap-2 bg-green-50 text-green-700 border border-green-200 font-medium px-5 py-3 rounded-lg">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      Candidature validée
                    </div>
                  )}
                </div>
              </div>

              {applicationStatus === 'draft' && completion < 100 && (
                <p className="text-xs text-gray-400 text-center mt-4">
                  Complétez tous les champs (actuellement {displayCompletion}%) pour pouvoir soumettre votre candidature. Sauvegarde automatique toutes les 2 minutes.
                </p>
              )}
              {applicationStatus === 'draft' && completion >= 100 && (
                <p className="text-xs text-hcte text-center mt-4 font-medium">
                  ✓ Formulaire complet. Vous pouvez maintenant soumettre votre candidature.
                </p>
              )}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
