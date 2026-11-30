import { useState } from 'react';
import { fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Review } from '@/lib/product-types';
const mocks=vi.hoisted(()=>({download:vi.fn(),upload:vi.fn(),change:vi.fn()}));
vi.mock('../ReviewsCsvImport',()=>({ReviewsCsvImport:()=> <p>Importador CSV existente</p>}));
vi.mock('@/lib/media-upload',()=>({IMAGE_ACCEPT:'image/png,image/jpeg,image/webp',VIDEO_ACCEPT:'video/mp4'}));
vi.mock('@/lib/review-image-upload',()=>({optimizeReviewImage:async(file:File)=>file}));
vi.mock('@/lib/reviews-csv',async importOriginal=>({...await importOriginal<object>(),downloadText:mocks.download}));
import { ProductReviewsEditor } from './ProductReviewsEditor';
const fixture=(count=148):Review[]=>Array.from({length:count},(_,i)=>({name:`Cliente ${i+1}`,text:i===20?'Amei a câmera!':'Comentário original',rating:5,date:'',confirmed:false,photos:Array.from({length:5},(_,k)=>`https://example.com/${i}-${k}.jpg`)}));
let current:Review[]=[];
function Host({initial=fixture()}: {initial?:Review[]}){const[reviews,setReviews]=useState(initial);current=reviews;return <ProductReviewsEditor reviews={reviews} productName="Mini Petit" upload={mocks.upload} onChange={update=>{mocks.change();setReviews(update)}}/>}
beforeEach(()=>{vi.clearAllMocks();Element.prototype.scrollIntoView=vi.fn();vi.spyOn(window,'confirm').mockReturnValue(true);mocks.upload.mockResolvedValue('https://example.com/new.webp');});
const edit=(index:number)=>fireEvent.click(within(screen.getAllByRole('article')[index]!).getByRole('button',{name:/Editar avaliação/}));
describe('catalog review management',()=>{
 it('mounts only the current page and opens media only for the edited review',()=>{
  render(<Host/>);expect(screen.getAllByRole('article')).toHaveLength(10);expect(screen.queryAllByRole('textbox')).toHaveLength(0);expect(screen.queryAllByRole('img')).toHaveLength(0);expect(mocks.change).not.toHaveBeenCalled();
  edit(0);expect(screen.getByLabelText('Nome da avaliação 1')).toHaveValue('Cliente 1');expect(screen.getAllByRole('img')).toHaveLength(5);
  fireEvent.click(screen.getByRole('button',{name:'Próxima página de avaliações'}));expect(screen.getAllByRole('article')).toHaveLength(10);expect(screen.queryAllByRole('img')).toHaveLength(0);
 });
 it('confirms every review across pages only on explicit request; selected-only actions preserve others',()=>{
  render(<Host/>);fireEvent.click(screen.getByRole('button',{name:'Marcar todas como compra confirmada'}));expect(current.every(r=>r.confirmed)).toBe(true);
  fireEvent.click(screen.getByRole('checkbox',{name:'Selecionar avaliação 1'}));fireEvent.click(screen.getByRole('button',{name:'Remover confirmação'}));expect(current[0]?.confirmed).toBe(false);expect(current.slice(1).every(r=>r.confirmed)).toBe(true);
 });
 it('keeps selection attached to the same review after editing and reordering, then deletes only that review',()=>{
  render(<Host initial={fixture(3)}/>);fireEvent.click(screen.getByRole('checkbox',{name:'Selecionar avaliação 1'}));edit(0);
  fireEvent.change(screen.getByLabelText('Nome da avaliação 1'),{target:{value:'Ana editada'}});fireEvent.click(screen.getByRole('button',{name:'Mover avaliação 1 para baixo'}));
  expect(screen.getByRole('checkbox',{name:'Selecionar avaliação 2'})).toBeChecked();fireEvent.click(screen.getByRole('button',{name:'Excluir selecionadas (1)'}));expect(current.map(r=>r.name)).toEqual(['Cliente 2','Cliente 3']);
 });
 it('searches accents and filters without changing stored reviews, and exports only selected data',()=>{
  render(<Host/>);fireEvent.change(screen.getByRole('searchbox',{name:'Buscar avaliações'}),{target:{value:'CAMERA'}});expect(screen.getAllByRole('article')).toHaveLength(1);expect(mocks.change).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('checkbox',{name:'Selecionar avaliação 21'}));fireEvent.click(screen.getByRole('button',{name:'Exportar selecionadas'}));expect(mocks.download).toHaveBeenCalledOnce();expect(mocks.download.mock.calls[0]?.[1]).toContain('Cliente 21');expect(mocks.download.mock.calls[0]?.[1]).not.toContain('Cliente 20');
 });
 it('cancels deletion without changing data and adds new reviews without inventing purchase confirmation',()=>{
  vi.mocked(window.confirm).mockReturnValue(false);render(<Host initial={fixture(2)}/>);fireEvent.click(screen.getByRole('button',{name:'Selecionar todas'}));fireEvent.click(screen.getByRole('button',{name:'Excluir selecionadas (2)'}));expect(current).toHaveLength(2);
  fireEvent.click(screen.getByRole('button',{name:'Adicionar avaliação'}));expect(current).toHaveLength(3);expect(current[2]?.confirmed).toBe(false);expect(screen.getByLabelText('Comentário da avaliação 3')).toBeInTheDocument();
 });
 it('does not append a delayed upload after the product editor unmounts',async()=>{
  let finish:(value:string)=>void=()=>{};mocks.upload.mockReturnValue(new Promise(resolve=>{finish=resolve}));const view=render(<Host initial={fixture(1)}/>);edit(0);fireEvent.change(screen.getByLabelText('Adicionar fotos à avaliação 1'),{target:{files:[new File(['image'],'test.png',{type:'image/png'})]}});await waitFor(()=>expect(mocks.upload).toHaveBeenCalledOnce());view.unmount();finish('https://example.com/upload.webp');await Promise.resolve();expect(mocks.change).not.toHaveBeenCalled();
 });
});
