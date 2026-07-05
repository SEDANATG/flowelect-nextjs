'use client';

import { QRCodeSVG } from 'qrcode.react';

type WhatsAppInvitePanelProps = {
  whatsappNumber: string;
  inviteMessage: string;
  title?: string;
  description?: string;
  onSent?: () => void;
  onUseSms?: () => void;
  showSmsFallback?: boolean;
};

export function WhatsAppInvitePanel({
  whatsappNumber,
  inviteMessage,
  title = 'Envoyez le premier message WhatsApp',
  description = 'Pour des raisons de sécurité et conformité WhatsApp Business, vous devez envoyer le message ci-dessous depuis votre téléphone. Votre code sera répondu sur WhatsApp après réception.',
  onSent,
  onUseSms,
  showSmsFallback = true,
}: WhatsAppInvitePanelProps) {
  const digits = whatsappNumber.replace(/[^0-9]/g, '');
  const waUrl = `https://wa.me/${digits}?text=${encodeURIComponent(inviteMessage)}`;

  const openWhatsApp = () => {
    window.open(waUrl, '_blank');
  };

  return (
    <div className="bg-green-50 border border-green-200 rounded-xl p-6">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 bg-[#25D366] rounded-full flex items-center justify-center shrink-0">
          <svg className="w-6 h-6 text-white" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
          </svg>
        </div>
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900 mb-2">{title}</h3>
          <p className="text-sm text-gray-600 mb-4">{description}</p>

          <div className="flex flex-col sm:flex-row gap-4 items-stretch">
            <div className="flex-1 space-y-4">
              <div className="bg-white rounded-lg p-3 border border-green-200">
                <p className="text-xs text-gray-500 mb-1">Message à envoyer :</p>
                <p className="text-sm text-gray-800 font-mono break-all">{inviteMessage}</p>
              </div>
              <div className="bg-white rounded-lg p-3 border border-green-200">
                <p className="text-xs text-gray-500 mb-1">Au numéro :</p>
                <p className="text-lg font-mono font-bold text-gray-900">{whatsappNumber}</p>
              </div>
            </div>

            <div className="sm:w-44 flex flex-col items-center justify-center bg-white rounded-lg p-3 border border-green-200">
              <QRCodeSVG value={waUrl} size={140} level="M" marginSize={2} />
              <p className="text-[11px] text-gray-500 text-center mt-2 leading-tight">
                Scannez pour ouvrir WhatsApp avec le message pré-rempli
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 mt-4">
        <button
          type="button"
          onClick={openWhatsApp}
          className="w-full flex items-center justify-center gap-2 bg-[#25D366] hover:bg-[#20bd5a] text-white font-semibold py-3 rounded-lg transition-colors"
        >
          Ouvrir WhatsApp et envoyer
        </button>

        {onSent && (
          <button
            type="button"
            onClick={onSent}
            className="w-full bg-hcte hover:bg-hcte-light text-white font-semibold py-3 rounded-lg transition-colors"
          >
            J&apos;ai envoyé le message — passer à la saisie du code
          </button>
        )}

        {showSmsFallback && onUseSms && (
          <button
            type="button"
            onClick={onUseSms}
            className="text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            Recevoir par SMS à la place
          </button>
        )}
      </div>
    </div>
  );
}