import { describe, expect, it } from 'vitest';
import { buildRows, CSV_TEMPLATE, reviewsCsv } from './reviews-csv';
import type { Review } from './product-types';

const review: Review = { name: 'Ana, "Souza"', text: 'Ótimo!\nSegunda linha; com vírgula, e "aspas".', date: '24/11/2026', rating: 4.9, confirmed: false, pinned: true, hidden: true, variant: 'Branco · 110 V', city: 'Goiânia', state: 'GO', order_city: 'São Paulo', order_state: 'SP', avatar: 'https://example.com/avatar.jpg', photos: Array.from({length:8},(_,i)=>`https://example.com/foto-${i}.webp`), videos: Array.from({length:4},(_,i)=>`https://example.com/video-${i}.mp4`) };
describe('review CSV export and import', () => {
 it('accepts the uploaded review-export format and its pipe-separated photos without confirming purchases', () => {
  const csv = '\uFEFFproduct_url,rating,review_body,reviewer_name,review_date,picture_urls\r\nhttps://example.com/product,5,"Texto, com vírgula e\nsegunda linha.",Pessoa de teste,2026-11-25,https://example.com/one.webp|https://example.com/two.jpg\r\n';
  const result = buildRows(csv, []);
  expect(result.fatal).toBeNull();
  expect(result.rows).toHaveLength(1);
  const row = result.rows[0]!;
  expect(row.errors).toEqual([]);
  expect(row.review).toMatchObject({ name: 'Pessoa de teste', rating: 5, text: 'Texto, com vírgula e\nsegunda linha.', date: '2026-11-25', confirmed: false });
  expect(row.photos.map(photo => photo.value)).toEqual(['https://example.com/one.webp', 'https://example.com/two.jpg']);
  expect(row.raw['imagem_1']).toBe('https://example.com/one.webp');
  expect(row.raw['imagem_2']).toBe('https://example.com/two.jpg');
  expect(row.review).not.toHaveProperty('product_url');
 });
 it('keeps English and Portuguese validation, duplicate detection and limits consistent', () => {
  const header = 'product_url;rating;review_body;reviewer_name;review_date;picture_urls\n';
  const csv = header + 'https://example.com/product;4,9;Comentário;Pessoa de teste;2026-11-25;https://example.com/a.jpg\n';
  const row = buildRows(csv, []).rows[0]!;
  expect(row.review.rating).toBe(4.9);
  expect(buildRows(csv, [row.review]).rows[0]?.duplicate).toBe(true);
  expect(buildRows(header + 'https://example.com/product;9;Comentário;;2026-11-25;javascript:bad', []).rows[0]?.errors).toEqual(expect.arrayContaining(['Nome vazio', 'Nota inválida (use de 1 a 5)', 'Imagem 1 inválida']));
  expect(buildRows('reviewer_name,rating,review_body\n' + 'Pessoa,5,Texto\n'.repeat(501), []).fatal).toContain('Máximo de 500');
  expect(buildRows('reviewer_name,review_body\nPessoa,Texto', []).fatal).toContain('Cabeçalho inválido');
 });
 it('rejects ambiguous duplicate columns instead of overwriting a required value', () => {
  expect(buildRows('nome,reviewer_name,rating,review_body\nUma pessoa,Outra pessoa,5,Texto', []).fatal).toContain('Colunas repetidas');
 });
 it('appends listed photos to numbered photos and rejects excess or invalid media', () => {
  const valid = buildRows('nome,nota,texto,imagem_1,picture_urls\nPessoa,5,Texto,https://example.com/first.jpg,https://example.com/second.jpg|https://example.com/third.jpg', []).rows[0]!;
  expect(valid.photos.map(photo => photo.value)).toEqual(['https://example.com/first.jpg', 'https://example.com/second.jpg', 'https://example.com/third.jpg']);
  const urls = Array.from({length:21},(_,i)=>`https://example.com/${i}.jpg`).join('|');
  expect(buildRows(`reviewer_name,rating,review_body,picture_urls\nPessoa,5,Texto,${urls}`, []).rows[0]?.errors).toContain('Máximo de 20 imagens por avaliação');
 });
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
