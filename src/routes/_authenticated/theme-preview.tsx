import { createFileRoute } from '@tanstack/react-router';
import { ThemePreview } from '@/components/admin/ThemePreview';
export const Route=createFileRoute('/_authenticated/theme-preview')({
 head:()=>({meta:[{title:'Prévia do tema | Editor da loja'},{name:'description',content:'Pré-visualização privada de rascunhos da loja.'},{property:'og:title',content:'Prévia do tema | Editor da loja'},{property:'og:description',content:'Pré-visualização privada de rascunhos da loja.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'},{name:'robots',content:'noindex'}]}),component:ThemePreview,
});
