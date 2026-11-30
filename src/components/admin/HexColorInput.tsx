import { useEffect, useRef, useState } from 'react';
import { normalizeHex } from '@/lib/hex-color';
import { cn } from '@/lib/utils';

/**
 * Campo de texto para código HEX ao lado do seletor visual de cor.
 * Colar (Ctrl+V) substitui todo o código; ao clicar, o código atual fica selecionado.
 * Só envia cores válidas; código inválido é sinalizado e volta ao valor salvo ao sair do campo.
 */
export function HexColorInput({ value, onChange, label, placeholder, allowEmpty = false, className }: {
  value: string | null | undefined; onChange: (hex: string) => void; label: string; placeholder?: string | undefined; allowEmpty?: boolean; className?: string | undefined;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(value ?? '');
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if (document.activeElement !== ref.current) { setText(value ?? ''); setInvalid(false); }
  }, [value]);

  const apply = (next: string) => {
    setText(next);
    if (!next.trim() && allowEmpty) { setInvalid(false); onChange(''); return; }
    const hex = normalizeHex(next);
    setInvalid(!!next.trim() && !hex);
    if (hex && hex !== (value ?? '').toLowerCase()) onChange(hex);
  };

  return (
    <input
      ref={ref}
      type="text"
      inputMode="text"
      autoComplete="off"
      spellCheck={false}
      aria-label={`${label} em código HEX`}
      aria-invalid={invalid || undefined}
      title={invalid ? 'Código inválido. Use o formato #440125.' : 'Cole ou digite um código HEX, ex.: #440125'}
      value={text}
      placeholder={placeholder ?? '#000000'}
      maxLength={24}
      onFocus={e => { const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
      onPaste={e => {
        const pasted = e.clipboardData.getData('text');
        e.preventDefault();
        const hex = normalizeHex(pasted);
        if (hex) apply(hex); else { setText(pasted.trim().slice(0, 24)); setInvalid(true); }
      }}
      onChange={e => apply(e.target.value)}
      onBlur={() => { if (invalid || (!text.trim() && !allowEmpty)) { setText(value ?? ''); setInvalid(false); } else { const hex = normalizeHex(text); if (hex) setText(hex); } }}
      className={cn(
        'h-8 w-24 min-w-0 rounded-md border border-input bg-background px-2 font-mono text-xs uppercase placeholder:normal-case focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        invalid && 'border-destructive focus-visible:ring-destructive',
        className,
      )}
    />
  );
}
