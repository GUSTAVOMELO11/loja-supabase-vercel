import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AdminMark } from '@/components/admin/AdminBanner';
import './admin-auth.css';

export function AdminAuthLayout({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <main className="admin-auth">
    <section className="admin-auth-card" aria-label="Acesso administrativo">
      <div className="admin-auth-brand"><AdminMark /><span>PAINEL DE GESTÃO</span><ShieldCheck size={18} aria-hidden="true" /></div>
      <h1>{title}</h1>
      <p className="admin-auth-intro">{description}</p>
      {children}
      <p className="admin-auth-footer"><ShieldCheck size={14} aria-hidden="true" />Acesso restrito a administradores autorizados.</p>
    </section>
  </main>;
}
