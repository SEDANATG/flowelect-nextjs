'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/layout/Navbar';
import { OtpInput } from '@/components/ui/OtpInput';
import { WhatsAppInvitePanel } from '@/components/ui/WhatsAppInvitePanel';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

export default function AuthPage() {
  const { requestOtp, login } = useAuth();
  const router = useRouter();

  const [hcteCode, setHcteCode] = useState('');
  const [step, setStep] = useState<'id' | 'channel' | 'otp'>('id');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [maskedPhone, setMaskedPhone] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpChannel, setOtpChannel] = useState<'sms' | 'whatsapp'>('sms');
  const [resendTimer, setResendTimer] = useState(0);
  const [waInviteStep, setWaInviteStep] = useState(false);
  const [waOtpNumber, setWaOtpNumber] = useState('');
  const [waInviteMessage, setWaInviteMessage] = useState('');

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    // check_only=true : vérifie que l'identifiant existe sans envoyer de code
    const result = await requestOtp(hcteCode, true);

    if (result.success) {
      setMaskedPhone(result.masked_phone || '');
      setStep('channel');
    } else {
      setError(result.message);
    }

    setLoading(false);
  };

  const sendCodeViaChannel = async (channel: 'sms' | 'whatsapp') => {
    setOtpChannel(channel);
    setLoading(true);
    setError('');
    setWaInviteStep(false);

    const result = await requestOtp(hcteCode, false, channel);

    if (result.success) {
      if (channel === 'whatsapp' && (result.await_user_message || result.await_consent)) {
        setWaOtpNumber(String(result.whatsapp_number || ''));
        setWaInviteMessage(String(result.consent_message || ''));
        setWaInviteStep(true);
        setStep('otp');
      } else {
        setStep('otp');
        startResendTimer();
      }
    } else {
      setError(result.message);
    }

    setLoading(false);
  };

  useEffect(() => {
    if (!waInviteStep || otpChannel !== 'whatsapp') return;

    const interval = setInterval(async () => {
      try {
        const result = await api.checkWhatsAppOtpStatus({ hcte_code: hcteCode });
        if (result.otp_sent) {
          clearInterval(interval);
          setWaInviteStep(false);
          startResendTimer();
        }
      } catch {
        // Continue polling
      }
    }, 3000);

    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waInviteStep, otpChannel, hcteCode]);

  const handleOtpComplete = async (code: string) => {
    setOtpLoading(true);
    setOtpError(false);
    setError('');

    const success = await login(hcteCode, code);

    if (success) {
      router.push('/elections');
    } else {
      setOtpError(true);
      setError('Code invalide ou expiré.');
    }

    setOtpLoading(false);
  };

  const startResendTimer = () => {
    setResendTimer(60);
    const interval = setInterval(() => {
      setResendTimer(prev => {
        if (prev <= 1) { clearInterval(interval); return 0; }
        return prev - 1;
      });
    }, 1000);
  };

  const resendCode = async () => {
    if (resendTimer > 0) return;
    setError('');
    const result = await requestOtp(hcteCode, false, otpChannel);
    if (result.success) {
      setMaskedPhone(result.masked_phone || '');
      if (otpChannel === 'whatsapp' && (result.await_user_message || result.await_consent)) {
        setWaOtpNumber(String(result.whatsapp_number || ''));
        setWaInviteMessage(String(result.consent_message || ''));
        setWaInviteStep(true);
      } else {
        setWaInviteStep(false);
        startResendTimer();
      }
    } else {
      setError(result.message);
    }
  };

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-gray-50 flex items-center justify-center py-12 px-4">
        <div className="max-w-md w-full">
          <div className="bg-white rounded-xl shadow-sm p-8">

            {/* ── Étape 1 : Saisie HCTE ID ── */}
            {step === 'id' && (
              <>
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-hcte-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" />
                    </svg>
                  </div>
                  <h1 className="text-2xl font-bold text-gray-900">Connexion</h1>
                  <p className="text-gray-600 mt-2">Entrez votre identifiant HCTE ou votre numéro de téléphone</p>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{error}</div>
                )}

                <form onSubmit={handleRequestOtp}>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Identifiant HCTE ou téléphone</label>
                  <input type="text" value={hcteCode} onChange={(e) => {
                    const val = e.target.value;
                    // Si ça ressemble à un numéro (commence par + ou ne contient que des chiffres), ne pas UPPER
                    const isPhoneish = /^[\+\d\s\-\.\(\)]+$/.test(val);
                    setHcteCode(isPhoneish ? val : val.toUpperCase());
                  }}
                    placeholder="Ex: HCTE2026105001 ou +22892146591"
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-lg font-mono focus:ring-2 focus:ring-hcte focus:border-transparent outline-none" required />
                  <p className="text-xs text-gray-400 mt-2">L&apos;identifiant HCTE ou le numéro de téléphone utilisé lors de votre inscription.</p>
                  <button type="submit" disabled={loading || !hcteCode}
                    className="w-full mt-6 bg-hcte hover:bg-hcte-light disabled:bg-gray-300 text-white font-semibold py-3 rounded-lg transition-colors">
                    {loading ? 'Vérification...' : 'Continuer'}
                  </button>
                </form>

                <div className="mt-6 text-center">
                  <Link href="/elections" className="text-sm text-hcte hover:text-hcte-light transition-colors">Pas encore inscrit ? S&apos;inscrire</Link>
                </div>
              </>
            )}

            {/* ── Étape 2 : Choix du canal ── */}
            {step === 'channel' && (
              <>
                <div className="text-center mb-8">
                  <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                    </svg>
                  </div>
                  <h2 className="text-2xl font-bold text-gray-900">Recevoir le code</h2>
                  <p className="text-gray-600 mt-2">Un code de vérification sera envoyé au {maskedPhone}</p>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{error}</div>
                )}

                <div className="space-y-3">
                  <button type="button" onClick={() => sendCodeViaChannel('sms')} disabled={loading}
                    className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-hcte hover:bg-hcte/5 transition-all disabled:opacity-50">
                    <div className="w-12 h-12 bg-hcte-50 rounded-full flex items-center justify-center flex-shrink-0">
                      <svg className="w-6 h-6 text-hcte" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z"/></svg>
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-gray-900">Par SMS</p>
                      <p className="text-sm text-gray-500">Recevoir un code par message texte</p>
                      <p className="text-xs text-gray-400">Des frais de réception peuvent s&apos;appliquer selon votre opérateur</p>
                    </div>
                  </button>

                  <button type="button" onClick={() => sendCodeViaChannel('whatsapp')} disabled={loading}
                    className="w-full flex items-center gap-4 p-4 border-2 border-gray-200 rounded-xl hover:border-[#25D366] hover:bg-green-50 transition-all disabled:opacity-50">
                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0">
                      <svg className="w-6 h-6 text-[#25D366]" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/></svg>
                    </div>
                    <div className="text-left">
                      <p className="font-semibold text-gray-900">Par WhatsApp</p>
                      <p className="text-sm text-gray-500">Recevoir un code via WhatsApp</p>
                    </div>
                  </button>
                </div>

                {loading && (
                  <div className="flex items-center justify-center gap-2 text-sm text-hcte mt-4">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" /> Envoi du code...
                  </div>
                )}

                <button type="button" onClick={() => { setStep('id'); setError(''); }}
                  className="w-full mt-6 text-sm text-gray-500 hover:text-gray-700 transition-colors">
                  ← Changer d&apos;identifiant
                </button>
              </>
            )}

            {/* ── Étape 3 : Invite WhatsApp ou saisie OTP ── */}
            {step === 'otp' && (
              <>
                {waInviteStep && waOtpNumber && waInviteMessage ? (
                  <WhatsAppInvitePanel
                    whatsappNumber={waOtpNumber}
                    inviteMessage={waInviteMessage}
                    onSent={() => {
                      setWaInviteStep(false);
                      startResendTimer();
                    }}
                    onUseSms={() => {
                      setWaInviteStep(false);
                      sendCodeViaChannel('sms');
                    }}
                  />
                ) : (
                  <>
                    <div className="text-center mb-8">
                      <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                        </svg>
                      </div>
                      <h2 className="text-2xl font-bold text-gray-900">Vérification</h2>
                      <p className="text-gray-600 mt-2">
                        Code envoyé par {otpChannel === 'whatsapp' ? 'WhatsApp' : 'SMS'} au {maskedPhone}
                      </p>
                    </div>

                    {error && (
                      <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-6 text-sm">{error}</div>
                    )}

                    <div className="mb-4">
                      <p className="text-sm text-gray-500 text-center mb-4">Saisissez le code à 5 chiffres</p>
                      <OtpInput length={5} onComplete={handleOtpComplete} disabled={otpLoading} error={otpError} />
                    </div>

                    {otpLoading && (
                      <div className="flex items-center justify-center gap-2 text-sm text-hcte mt-4">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-hcte" /> Connexion...
                      </div>
                    )}

                    <div className="mt-6 text-center space-y-3">
                      <p className="text-xs text-gray-400">Vous n&apos;avez pas reçu le code ?</p>
                      <button type="button" onClick={resendCode} disabled={resendTimer > 0}
                        className="text-sm text-hcte hover:text-hcte-light disabled:text-gray-400 transition-colors">
                        {resendTimer > 0 ? `Renvoyer (${resendTimer}s)` : 'Renvoyer le code'}
                      </button>
                      <div>
                        <button type="button" onClick={() => { setStep('channel'); setError(''); setOtpError(false); setWaInviteStep(false); }}
                          className="text-sm text-gray-500 hover:text-gray-700 transition-colors">← Changer de canal</button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
