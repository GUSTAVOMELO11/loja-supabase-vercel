import { useRef, useState, type CSSProperties } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { companyValue, footerPhoneHref } from '@/lib/store-footer';
import type { Product, StoreSettings } from '@/lib/product-types';
import type { ReviewColors } from '@/lib/product-reviews';

/** Contact-based collection uses the merchant's published contacts; it never publishes a review automatically. */
export default function ProductReviewSubmission({ product, store, preview, colors, onClose }: { product: Product; store: StoreSettings | undefined; preview: boolean; colors: ReviewColors; onClose: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [name, setName] = useState('');
  const [rating, setRating] = useState('');
  const [text, setText] = useState('');
  const footer = store?.home?.footer;
  const fields = footer?.company?.fields;
  const contact = footer?.contact;
  const enabled = contact?.enabled !== false;
  const email = enabled && contact?.show_email !== false ? (fields ? companyValue(fields, 'email') : store?.support_email) : '';
  const phone = enabled && contact?.show_whatsapp !== false ? (fields ? companyValue(fields, 'whatsapp') : store?.whatsapp) : '';
  const whatsapp = phone ? footerPhoneHref(phone, 'whatsapp') : null;
  const validEmail = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
  const message = `Avaliação de ${product.title || product.name}\nNome: ${name.trim()}\nNota: ${rating} de 5\n\n${text.trim()}`;
  const send = (method: 'email' | 'whatsapp') => {
    if (preview || !form.current?.reportValidity()) return;
    if (method === 'whatsapp' && whatsapp) window.open(`${whatsapp}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    if (method === 'email' && validEmail) window.location.assign(`mailto:${validEmail}?subject=${encodeURIComponent(`Avaliação: ${product.title || product.name}`)}&body=${encodeURIComponent(message)}`);
  };
  const style = { background: colors.card, color: colors.heading, fontFamily: 'var(--font-sn-body, sans-serif)' } as CSSProperties;
  const fieldClass = 'w-full rounded-md border border-current/20 bg-transparent px-3 py-2 text-sm';
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><DialogContent style={style} className="max-h-[90svh] max-w-[440px] overflow-y-auto">
    <DialogHeader><DialogTitle>Escrever uma avaliação</DialogTitle><DialogDescription style={{ color: colors.text }}>Envie seu depoimento à loja pelo contato abaixo. Sua avaliação não será publicada automaticamente.</DialogDescription></DialogHeader>
    <form ref={form} onSubmit={event => event.preventDefault()} className="space-y-4">
      <label className="block space-y-1 text-sm"><span>Seu nome</span><input autoComplete="name" required maxLength={80} value={name} onChange={event => setName(event.target.value)} className={fieldClass} /></label>
      <label className="block space-y-1 text-sm"><span>Sua nota</span><select required value={rating} onChange={event => setRating(event.target.value)} className={fieldClass}><option value="">Selecione a nota</option>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} {n === 1 ? 'estrela' : 'estrelas'}</option>)}</select></label>
      <label className="block space-y-1 text-sm"><span>Sua avaliação</span><textarea required minLength={3} maxLength={2000} rows={4} value={text} onChange={event => setText(event.target.value)} className={fieldClass} /></label>
      <div className="grid gap-2">{whatsapp && <button type="button" disabled={preview} onClick={() => send('whatsapp')} className="rounded-lg px-4 py-3 text-sm font-semibold disabled:opacity-50" style={{ background: colors.button, color: colors.button_text }}>Enviar pelo WhatsApp</button>}
        {validEmail && <button type="button" disabled={preview} onClick={() => send('email')} className="rounded-lg border px-4 py-3 text-sm font-semibold disabled:opacity-50">Enviar por e-mail</button>}
        {!whatsapp && !validEmail && <p className="text-sm" style={{ color: colors.text }}>O recebimento de novas avaliações estará disponível quando a loja cadastrar seu contato.</p>}
      </div>
    </form>
  </DialogContent></Dialog>;
}
