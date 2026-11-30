import { describe, expect, it } from 'vitest';
import { createHomeSection, homeSectionSchema, orderedHomeIds, removeHomeSection } from './home-sections';
import { customerInitials, resolveTestimonials, reviewKey, DEFAULT_TESTIMONIALS, type ReviewSource, type TestimonialItem } from './testimonials';

const manual = (over: Partial<TestimonialItem> = {}): TestimonialItem => ({ id: 'm1', source: 'manual', hidden: false, name: 'Mariana Silva', text: 'Gostei muito.', rating: 4, show_initials: true, ...over });
const review = { name: 'Ricardo Almeida', date: '2025-01-02', text: 'Prática e econômica.', rating: 3 };
const sources: ReviewSource[] = [{ id: 'p1', reviews: [{ key: reviewKey(review), name: review.name, rating: review.rating, text: review.text, avatar: 'https://cdn/x.jpg' }] }];

describe('Depoimentos (Avaliações)', () => {
  it('nasce com o título pedido e sem nenhum depoimento inventado', () => {
    const s = createHomeSection('testimonials');
    expect(s.title).toBe('O que dizem nossos clientes');
    expect(s.testimonials?.items).toEqual([]);
    expect(resolveTestimonials(s.testimonials!, [])).toEqual([]);
  });
  it('usa a nota real de cada depoimento, sem forçar 5 estrelas', () => {
    const items = resolveTestimonials({ ...DEFAULT_TESTIMONIALS, items: [manual(), { id: 'r1', source: 'review', hidden: false, product_id: 'p1', review_key: reviewKey(review), show_initials: true }] }, sources);
    expect(items.map(i => i.rating)).toEqual([4, 3]);
  });
  it('depoimento manual sem nota escolhida não aparece', () => {
    expect(resolveTestimonials({ ...DEFAULT_TESTIMONIALS, items: [manual({ rating: undefined })] }, [])).toEqual([]);
  });
  it('avaliação referenciada que foi editada ou removida no produto deixa de aparecer', () => {
    const ref: TestimonialItem = { id: 'r1', source: 'review', hidden: false, product_id: 'p1', review_key: reviewKey({ ...review, text: 'texto antigo' }), show_initials: true };
    expect(resolveTestimonials({ ...DEFAULT_TESTIMONIALS, items: [ref] }, sources)).toEqual([]);
  });
  it('ocultar um depoimento o tira da loja sem apagá-lo da seção', () => {
    const config = { ...DEFAULT_TESTIMONIALS, items: [manual({ hidden: true })] };
    expect(resolveTestimonials(config, [])).toEqual([]);
    expect(homeSectionSchema.parse({ ...createHomeSection('testimonials'), testimonials: config }).testimonials?.items).toHaveLength(1);
  });
  it('mostra iniciais no formato M.S e só usa a foto da avaliação quando autorizada', () => {
    expect(customerInitials('Mariana Silva')).toBe('M.S');
    expect(customerInitials('lúcia de souza ferreira')).toBe('L.F');
    const ref: TestimonialItem = { id: 'r1', source: 'review', hidden: false, product_id: 'p1', review_key: reviewKey(review), show_initials: true };
    expect(resolveTestimonials({ ...DEFAULT_TESTIMONIALS, items: [ref] }, sources)[0]?.photo).toBeNull();
    expect(resolveTestimonials({ ...DEFAULT_TESTIMONIALS, items: [{ ...ref, use_review_photo: true }] }, sources)[0]?.photo).toBe('https://cdn/x.jpg');
    expect(resolveTestimonials({ ...DEFAULT_TESTIMONIALS, show_initials: false, items: [manual()] }, [])[0]?.initials).toBeNull();
  });
  it('excluir a seção remove só ela da Página inicial', () => {
    const s = createHomeSection('testimonials', 'dep'), other = createHomeSection('info-badges', 'badges');
    const after = removeHomeSection({ sections: [other, s] }, 'dep');
    expect(after.sections?.map(x => x.id)).toEqual(['badges']);
    expect(orderedHomeIds({ sections: [other, s] })).toContain('dep');
  });
});
