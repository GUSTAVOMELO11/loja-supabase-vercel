import { describe, expect, it } from "vitest";
import { z } from "zod";
import { variantAvailabilityFields } from "./variant-availability";
import { comboKeyFor, variantImage, optionSelectable, variantPricing, type Product } from "./product-types";

function fixture(): Product {
  return {
    price: 117.90, previous_price: 290, stock: 10,
    variants: [
      { name: "cor", label: "Cor", use_image: true, options: [
        { label: "Branco", value: "branco" },
        { label: "Preto", value: "preto", sold_out: true, sold_out_text: "SEM ESTOQUE" },
      ] },
      { name: "voltagem", label: "Voltagem", options: [
        { label: "110V", value: "110" }, { label: "220V", value: "220" },
      ] },
    ],
    variant_combos: ["branco|110", "branco|220", "preto|110", "preto|220"].map(key => ({ key, stock: 5, price: 118 })),
  } as Product;
}

describe("variant availability", () => {
  it('impede compra de Branco + 220V quando a combinação não existe', () => {
    const p = {...fixture(),variant_combos:[{key:'branco|110',stock:2,price:118}]};
    expect(variantPricing(p,{cor:'branco',voltagem:'220'}).available).toBe(false);
    expect(optionSelectable(p,{cor:'branco',voltagem:'110'},'voltagem','220')).toBe(false);
  });
  it('preserva 220V ao mudar para Preto e mantém a chave SKU preço e estoque reais', () => {
    const p=fixture();p.variants[0]?.options.forEach(o=>{o.sold_out=false;});
    p.variant_combos=[{key:'branco|220',stock:2,price:118,sku:'B220'},{key:'preto|220',stock:3,price:139,sku:'P220'}];
    const before={cor:'branco',voltagem:'220'};
    expect(optionSelectable(p,before,'cor','preto')).toBe(true);
    const next={...before,cor:'preto'};
    expect(comboKeyFor(p.variants,next)).toBe('preto|220');
    expect(variantPricing(p,next)).toMatchObject({price:139,stock:3,sku:'P220',available:true});
    expect(before.voltagem).toBe(next.voltagem);
  });
  it('permite limpar um atributo para alcançar outra combinação sem trocar silenciosamente os demais',()=>{
    const p=fixture();p.variants[0]?.options.forEach(o=>{o.sold_out=false;});p.variant_combos=[{key:'branco|110',stock:2},{key:'preto|220',stock:3}];
    expect(optionSelectable(p,{cor:'branco',voltagem:'110'},'cor','preto')).toBe(false);
    expect(optionSelectable(p,{cor:'branco',voltagem:''},'cor','preto')).toBe(true);
    expect(variantPricing(p,{cor:'preto',voltagem:''}).available).toBe(false);
  });
  it('estoque herdado zero também torna a opção indisponível',()=>{
    const p={...fixture(),stock:0,variant_combos:[{key:'branco|110',stock:null}]};
    expect(optionSelectable(p,{},'cor','branco')).toBe(false);
    expect(variantPricing(p,{cor:'branco',voltagem:'110'}).available).toBe(false);
  });
  it('usa imagem real da combinação antes da cor e não troca a cor ao escolher voltagem',()=>{
    const p=fixture();p.media=[{type:'image',url:'/principal.jpg'}];p.variants[0]?.options.forEach(o=>{o.image=`/${o.value}.jpg`;});
    expect(variantImage(p,{cor:'branco',voltagem:'110'})).toBe('/branco.jpg');
    expect(variantImage(p,{cor:'preto',voltagem:'110'})).toBe('/preto.jpg');
    expect(variantImage(p,{cor:'preto',voltagem:'220'})).toBe('/preto.jpg');
    const combo=p.variant_combos.find(c=>c.key==='preto|220');if(combo)combo.image='/preto220.jpg';
    expect(variantImage(p,{cor:'preto',voltagem:'220'})).toBe('/preto220.jpg');
    expect(variantImage(p,{cor:'cinza',voltagem:'220'})).toBe('/principal.jpg');
  });
  it("blocks sold-out options before other groups are chosen", () => {
    expect(optionSelectable(fixture(), {}, "cor", "preto")).toBe(false);
  });
  it("blocks purchase for every voltage of a sold-out color", () => {
    for (const voltagem of ["110", "220"]) {
      expect(variantPricing(fixture(), { cor: "preto", voltagem }).available).toBe(false);
    }
  });
  it("restores availability without changing the price or stock", () => {
    const product = fixture();
    const before = variantPricing(product, { cor: "preto", voltagem: "110" });
    product.variants[0]?.options.forEach(option => { option.sold_out = false; });
    const after = variantPricing(product, { cor: "preto", voltagem: "110" });
    expect(after).toMatchObject({ available: true, price: 118, stock: 5 });
    expect(after.price).toBe(before.price);
  });
  it("leaves other options and products available", () => {
    const first = fixture();
    const second = fixture();
    second.variants[0]?.options.forEach(option => { option.sold_out = false; });
    expect(variantPricing(first, { cor: "branco", voltagem: "110" }).available).toBe(true);
    expect(variantPricing(second, { cor: "preto", voltagem: "110" }).available).toBe(true);
    expect(variantPricing(first, { cor: "preto", voltagem: "110" }).available).toBe(false);
  });
  it("blocks sold-out options even without combination overrides", () => {
    const product = { ...fixture(), variant_combos: [] };
    expect(optionSelectable(product, {}, "cor", "preto")).toBe(false);
    expect(variantPricing(product, { cor: "preto", voltagem: "220" }).available).toBe(false);
  });
  it("rejects unknown options instead of falling back to a purchasable base price", () => {
    expect(variantPricing(fixture(), { cor: "inexistente", voltagem: "220" }).available).toBe(false);
  });
  it("persists the availability fields through save validation", () => {
    const fields = z.object(variantAvailabilityFields);
    expect(fields.parse({ sold_out: true, sold_out_text: "SEM ESTOQUE" })).toEqual({ sold_out: true, sold_out_text: "SEM ESTOQUE" });
    expect(fields.parse({ sold_out: false, sold_out_text: "SEM ESTOQUE" })).toEqual({ sold_out: false, sold_out_text: "SEM ESTOQUE" });
  });
});