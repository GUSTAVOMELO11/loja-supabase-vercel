import { describe, expect, it } from 'vitest';
import { buildRows, CSV_TEMPLATE, reviewsCsv } from './reviews-csv';
import type { Review } from './product-types';

const review: Review = { name: 'Ana, "Souza"', text: 'Ótimo!\nSegunda linha; com vírgula, e "aspas".', date: '24/11/2026', rating: 4.9, confirmed: false, pinned: true, hidden: true, variant: 'Branco · 110 V', city: 'Goiânia', state: 'GO', order_city: 'São Paulo', order_state: 'SP', avatar: 'https://example.com/avatar.jpg', photos: Array.from({length:8},(_,i)=>`https://example.com/foto-${i}.webp`), videos: Array.from({length:4},(_,i)=>`https://example.com/video-${i}.mp4`) };
describe('review CSV export and import', () => {
 it('round trips multiline text, decimal rating, all media, flags, variant and location', () => {
  const parsed=buildRows(reviewsCsv([review]),[]);
  expect(parsed.fatal).toBeNull(); expect(parsed.rows[0]?.errors).toEqual([]);
  const {videos, ...expected}=review;expect(parsed.rows[0]?.review).toMatchObject({...expected,photos:[],avatar:null});
  expect(parsed.rows[0]?.photos.map(x=>x.value)).toEqual(review.photos);
  expect(parsed.rows[0]?.videos).toEqual(review.videos);
  expect(parsed.rows[0]?.avatar?.value).toBe(review.avatar);
 });
 it('exports permanent absolute media addresses and retains order across split files', () => {
  const first={...review,photos:['/api/public/media/12345678-abcd-1234-1234-123456789abc.webp']};
  const row=buildRows(reviewsCsv([first],'https://www.vivellar.com',500),[]).rows[0];
  expect(row?.errors).toEqual([]);expect(row?.order).toBe(501);expect(row?.photos[0]?.value).toBe('https://www.vivellar.com/api/public/media/12345678-abcd-1234-1234-123456789abc.webp');
 });
 it('preserves older CSV templates, default unconfirmed, duplicate detection and invalid rows',()=>{
  expect(buildRows(CSV_TEMPLATE,[]).rows.every(row=>!row.errors.length)).toBe(true);
  expect(buildRows('nome,nota,texto\nAna,5,Comentário',[]).rows[0]?.review.confirmed).toBe(false);
  expect(buildRows(reviewsCsv([review]),[review]).rows[0]?.duplicate).toBe(true);
  expect(buildRows('nome,nota,texto,compra_confirmada\nAna,9,Comentário,talvez',[]).rows[0]?.errors.length).toBeGreaterThan(0);
 });
});
