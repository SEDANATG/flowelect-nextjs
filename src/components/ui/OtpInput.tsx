'use client';

import { useState, useRef, useEffect, useCallback } from 'react';

interface OtpInputProps {
  length?: number;
  onComplete: (code: string) => void;
  disabled?: boolean;
  error?: boolean;
}

export function OtpInput({ length = 6, onComplete, disabled = false, error = false }: OtpInputProps) {
  const [values, setValues] = useState<string[]>(Array(length).fill(''));
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Focus first input on mount
  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  // Web OTP API (Chrome/Android) — auto-fill when an SMS matching the
  // `@<host> #<code>` binding signature arrives. iOS Safari uses the
  // separate `autocomplete="one-time-code"` autofill flow on the input.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('OTPCredential' in window)) return;
    const ac = new AbortController();
    navigator.credentials
      .get({
        otp: { transport: ['sms'] },
        signal: ac.signal,
      } as CredentialRequestOptions)
      .then((credential) => {
        const cred = credential as { code?: string } | null;
        const code = String(cred?.code ?? '').replace(/\D/g, '').slice(0, length);
        if (!code) return;
        const next = Array(length).fill('');
        for (let i = 0; i < code.length; i++) next[i] = code[i];
        setValues(next);
        if (code.length === length) onComplete(code);
      })
      .catch(() => { /* user dismissed or no SMS — silent */ });
    return () => ac.abort();
  }, [length, onComplete]);

  const triggerComplete = useCallback((newValues: string[]) => {
    const code = newValues.join('');
    if (code.length === length) {
      onComplete(code);
    }
  }, [length, onComplete]);

  const handleChange = (index: number, value: string) => {
    // Only allow digits
    const digit = value.replace(/\D/g, '').slice(-1);

    const newValues = [...values];
    newValues[index] = digit;
    setValues(newValues);

    if (digit && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }

    triggerComplete(newValues);
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!values[index] && index > 0) {
        const newValues = [...values];
        newValues[index - 1] = '';
        setValues(newValues);
        inputRefs.current[index - 1]?.focus();
      } else {
        const newValues = [...values];
        newValues[index] = '';
        setValues(newValues);
      }
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < length - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (pasted) {
      const newValues = Array(length).fill('');
      for (let i = 0; i < pasted.length; i++) {
        newValues[i] = pasted[i];
      }
      setValues(newValues);
      const focusIndex = Math.min(pasted.length, length - 1);
      inputRefs.current[focusIndex]?.focus();
      triggerComplete(newValues);
    }
  };

  const reset = () => {
    setValues(Array(length).fill(''));
    inputRefs.current[0]?.focus();
  };

  // Expose reset
  useEffect(() => {
    if (error) {
      // Shake animation + clear after delay
      setTimeout(reset, 600);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [error]);

  return (
    <div className="flex justify-center gap-2 sm:gap-3" onPaste={handlePaste}>
      {values.map((val, i) => (
        <input
          key={i}
          ref={el => { inputRefs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          value={val}
          onChange={e => handleChange(i, e.target.value)}
          onKeyDown={e => handleKeyDown(i, e)}
          onFocus={e => e.target.select()}
          disabled={disabled}
          className={`
            w-12 h-14 sm:w-14 sm:h-16 text-center text-2xl sm:text-3xl font-bold rounded-xl border-2
            outline-none transition-all duration-200
            ${disabled ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : ''}
            ${error
              ? 'border-red-400 bg-red-50 text-red-600 animate-[shake_0.5s_ease-in-out]'
              : val
                ? 'border-hcte bg-hcte-50 text-hcte-dark'
                : 'border-gray-300 bg-white text-gray-900 focus:border-hcte focus:ring-2 focus:ring-hcte/20'
            }
          `}
        />
      ))}
    </div>
  );
}
