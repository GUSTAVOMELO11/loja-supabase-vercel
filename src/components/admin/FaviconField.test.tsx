import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FaviconField } from './FaviconField';
const upload=vi.fn(),remove=vi.fn();
beforeEach(()=>{vi.clearAllMocks();upload.mockResolvedValue(undefined)});
const pick=(file:File)=>fireEvent.change(screen.getByLabelText('Arquivo do favicon'),{target:{files:[file]}});
describe('favicon control',()=>{
 it('shows a static tab preview without changing browser metadata or uploading on opening',()=>{
  const existing=document.createElement('link');existing.rel='icon';existing.href='/live.ico';document.head.append(existing);
  render(<FaviconField url={null} storeName="Vivellar" onUpload={upload} onRemove={remove}/>);
  expect(screen.getByText('Vivellar')).toBeInTheDocument();expect(screen.getByAltText('Favicon padrão')).toHaveAttribute('src','/favicon.png');expect(existing.getAttribute('href')).toBe('/live.ico');expect(upload).not.toHaveBeenCalled();existing.remove();
 });
 it('sends PNG unchanged and normalizes ICO files with missing MIME type',async()=>{
  render(<FaviconField url={null} storeName="Loja" onUpload={upload} onRemove={remove}/>);const png=new File(['png bytes'],'favicon.png',{type:'image/png'});pick(png);await waitFor(()=>expect(upload).toHaveBeenCalledExactlyOnceWith(png));await waitFor(()=>expect(screen.getByRole('button',{name:'Enviar favicon'})).toBeEnabled());
  pick(new File(['ico bytes'],'favicon.ico'));await waitFor(()=>expect(upload).toHaveBeenCalledTimes(2));expect(upload.mock.calls[1]?.[0].type).toBe('image/x-icon');expect(upload.mock.calls[1]?.[0].name).toBe('favicon.ico');
 });
 it('rejects unsupported or oversized files before any upload',()=>{
  render(<FaviconField url={null} storeName="Loja" onUpload={upload} onRemove={remove}/>);pick(new File(['pdf'],'document.pdf',{type:'application/pdf'}));expect(screen.getByRole('alert')).toHaveTextContent('Use PNG, JPG, WEBP ou ICO.');
  pick(new File([new Uint8Array(2*1024*1024+1)],'large.png',{type:'image/png'}));expect(screen.getByRole('alert')).toHaveTextContent('no máximo 2 MB');expect(upload).not.toHaveBeenCalled();
 });
 it('exposes replacement/removal and blocks concurrent uploads',async()=>{
  let finish:()=>void=()=>{};upload.mockReturnValue(new Promise<void>(resolve=>{finish=resolve}));render(<FaviconField url="/existing.png" storeName="Loja" onUpload={upload} onRemove={remove}/>);expect(screen.getByAltText('Favicon escolhido')).toHaveAttribute('src','/existing.png');fireEvent.click(screen.getByRole('button',{name:'Remover favicon'}));expect(remove).toHaveBeenCalledOnce();
  pick(new File(['png'],'favicon.png',{type:'image/png'}));expect(screen.getByRole('button',{name:'Enviando…'})).toBeDisabled();expect(screen.getByRole('button',{name:'Remover favicon'})).toBeDisabled();finish();await waitFor(()=>expect(screen.getByRole('button',{name:'Substituir favicon'})).toBeEnabled());
 });
});
