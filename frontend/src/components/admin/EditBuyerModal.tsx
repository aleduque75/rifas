'use client';

import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Save } from 'lucide-react';
import { User } from '@/types';
import { apiRequest } from '@/lib/api';
import { formatPhoneBR, isSyntheticBuyerEmail } from '@/lib/format';
import { ModalDialog } from '@/components/ui/ModalDialog';

export interface EditableBuyer {
  id: string;
  name: string;
  phone: string;
  email: string;
}

interface EditBuyerModalProps {
  buyer: EditableBuyer | null;
  onClose: () => void;
  onSaved: (updated: User) => void | Promise<void>;
}

interface FieldErrors {
  name?: string;
  phone?: string;
  email?: string;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateName(value: string): string | undefined {
  if (value.trim().length < 2) {
    return 'Informe o nome completo com pelo menos 2 caracteres.';
  }
  return undefined;
}

function validatePhone(value: string): string | undefined {
  const digits = value.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 13) {
    return 'Informe um WhatsApp válido com DDD (10 a 13 dígitos).';
  }
  return undefined;
}

function validateEmail(value: string, hadRealEmail: boolean): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) {
    return hadRealEmail
      ? 'Informe um e-mail válido para manter o cadastro deste comprador.'
      : undefined;
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Informe um e-mail válido no formato nome@dominio.com.';
  }
  return undefined;
}

export function EditBuyerModal({
  buyer,
  onClose,
  onSaved,
}: EditBuyerModalProps) {
  const idPrefix = useId();
  const nameInputRef = useRef<HTMLInputElement>(null);
  const phoneInputRef = useRef<HTMLInputElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState<{
    name?: boolean;
    phone?: boolean;
    email?: boolean;
  }>({});
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const hasSyntheticEmail = buyer ? isSyntheticBuyerEmail(buyer.email) : false;

  useEffect(() => {
    if (!buyer) return;
    setName(buyer.name);
    setPhone(formatPhoneBR(buyer.phone));
    setEmail(isSyntheticBuyerEmail(buyer.email) ? '' : buyer.email);
    setTouched({});
    setFieldErrors({});
    setServerError(null);
  }, [buyer]);

  const handleClose = () => {
    if (saving) return;
    onClose();
  };

  const handleNameChange = (value: string) => {
    setName(value);
    if (fieldErrors.name && !validateName(value)) {
      setFieldErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const handlePhoneChange = (value: string) => {
    setPhone(value);
    if (fieldErrors.phone && !validatePhone(value)) {
      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
    }
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    if (fieldErrors.email && !validateEmail(value, !hasSyntheticEmail)) {
      setFieldErrors((prev) => ({ ...prev, email: undefined }));
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!buyer) return;

    const nextErrors: FieldErrors = {
      name: validateName(name),
      phone: validatePhone(phone),
      email: validateEmail(email, !hasSyntheticEmail),
    };

    setTouched({ name: true, phone: true, email: true });
    setFieldErrors(nextErrors);
    setServerError(null);

    if (nextErrors.name) {
      nameInputRef.current?.focus();
      return;
    }
    if (nextErrors.phone) {
      phoneInputRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailInputRef.current?.focus();
      return;
    }

    setSaving(true);
    try {
      const trimmedEmail = email.trim();
      const updated = await apiRequest<User>(`/admin/buyers/${buyer.id}`, {
        method: 'PATCH',
        auth: true,
        body: {
          name: name.trim(),
          phone: phone.trim(),
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
        },
      });
      await onSaved(updated);
      onClose();
    } catch (err) {
      setServerError(
        err instanceof Error
          ? err.message
          : 'Erro ao atualizar dados do comprador.',
      );
    } finally {
      setSaving(false);
    }
  };

  const nameId = `${idPrefix}-name`;
  const nameErrorId = `${idPrefix}-name-error`;
  const phoneId = `${idPrefix}-phone`;
  const phoneHintId = `${idPrefix}-phone-hint`;
  const phoneErrorId = `${idPrefix}-phone-error`;
  const emailId = `${idPrefix}-email`;
  const emailHintId = `${idPrefix}-email-hint`;
  const emailErrorId = `${idPrefix}-email-error`;

  return (
    <ModalDialog
      open={Boolean(buyer)}
      onClose={handleClose}
      title="Editar dados do comprador"
    >
      {buyer && (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
            As alterações atualizam o cadastro deste comprador em todos os
            pedidos dele, nos links do WhatsApp e na busca pública de bilhetes.
          </p>

          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs font-medium text-rose-800"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                aria-hidden="true"
              />
              <span>{serverError}</span>
            </div>
          )}

          <div>
            <label
              htmlFor={nameId}
              className="block text-sm font-semibold text-slate-800"
            >
              Nome completo <span aria-hidden="true">*</span>
            </label>
            <input
              ref={nameInputRef}
              id={nameId}
              name="name"
              type="text"
              autoComplete="name"
              enterKeyHint="next"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, name: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  name: validateName(name),
                }));
              }}
              aria-invalid={Boolean(touched.name && fieldErrors.name)}
              aria-describedby={
                touched.name && fieldErrors.name ? nameErrorId : undefined
              }
              className={`mt-1.5 min-h-12 w-full rounded-xl border px-3.5 py-2.5 text-base text-slate-900 sm:text-sm ${
                touched.name && fieldErrors.name
                  ? 'border-rose-500 bg-rose-50/40'
                  : 'border-slate-300 bg-white'
              }`}
            />
            {touched.name && fieldErrors.name && (
              <p
                id={nameErrorId}
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{fieldErrors.name}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={phoneId}
              className="block text-sm font-semibold text-slate-800"
            >
              WhatsApp (com DDD) <span aria-hidden="true">*</span>
            </label>
            <p id={phoneHintId} className="mt-0.5 text-xs text-slate-500">
              Formato com DDD: ex. (11) 99999-8888
            </p>
            <input
              ref={phoneInputRef}
              id={phoneId}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              enterKeyHint="next"
              required
              minLength={10}
              maxLength={20}
              value={phone}
              onChange={(e) => handlePhoneChange(e.target.value)}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, phone: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  phone: validatePhone(phone),
                }));
              }}
              aria-invalid={Boolean(touched.phone && fieldErrors.phone)}
              aria-describedby={
                touched.phone && fieldErrors.phone
                  ? `${phoneHintId} ${phoneErrorId}`
                  : phoneHintId
              }
              placeholder="(11) 99999-8888"
              className={`mt-1.5 min-h-12 w-full rounded-xl border px-3.5 py-2.5 font-mono text-base text-slate-900 sm:text-sm ${
                touched.phone && fieldErrors.phone
                  ? 'border-rose-500 bg-rose-50/40'
                  : 'border-slate-300 bg-white'
              }`}
            />
            {touched.phone && fieldErrors.phone && (
              <p
                id={phoneErrorId}
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{fieldErrors.phone}</span>
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor={emailId}
              className="block text-sm font-semibold text-slate-800"
            >
              E-mail {hasSyntheticEmail ? '(opcional)' : <span aria-hidden="true">*</span>}
            </label>
            <p id={emailHintId} className="mt-0.5 text-xs text-slate-500">
              {hasSyntheticEmail
                ? 'Sem e-mail cadastrado — atualizado automaticamente pelo WhatsApp. Preencha só se quiser definir um e-mail real.'
                : 'Formato: nome@dominio.com'}
            </p>
            <input
              ref={emailInputRef}
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              enterKeyHint="done"
              required={!hasSyntheticEmail}
              maxLength={180}
              value={email}
              onChange={(e) => handleEmailChange(e.target.value)}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, email: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  email: validateEmail(email, !hasSyntheticEmail),
                }));
              }}
              aria-invalid={Boolean(touched.email && fieldErrors.email)}
              aria-describedby={
                touched.email && fieldErrors.email
                  ? `${emailHintId} ${emailErrorId}`
                  : emailHintId
              }
              placeholder={
                hasSyntheticEmail
                  ? 'Opcional — ex: comprador@email.com'
                  : 'comprador@email.com'
              }
              className={`mt-1.5 min-h-12 w-full rounded-xl border px-3.5 py-2.5 text-base text-slate-900 sm:text-sm ${
                touched.email && fieldErrors.email
                  ? 'border-rose-500 bg-rose-50/40'
                  : 'border-slate-300 bg-white'
              }`}
            />
            {touched.email && fieldErrors.email && (
              <p
                id={emailErrorId}
                className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-700"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{fieldErrors.email}</span>
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleClose}
              className="min-h-11 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
          </div>
        </form>
      )}
    </ModalDialog>
  );
}
