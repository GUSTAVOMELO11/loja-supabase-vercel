import { describe,it,expect } from 'vitest';
import { resolvePaymentMethods } from './payment-methods';
import { withPaymentConditions } from './store-discounts';
import { paymentOptionMethods,paymentOptionRows,paymentOptionPix,referencePaymentOptions,productPaymentOptionsSchema } from './product-payment-options';
describe('product payment options preserve real conditions',()=>{
 it('uses promotional price for 5% Pix (297 → 282.15)',()=>{const pay=resolvePaymentMethods({pix:{discount_enabled:true,discount_value:5}});expect(paymentOptionPix(29700,pay).priceCents).toBe(28215);});
 it('uses the product override rather than adding store discounts',()=>{const pay=withPaymentConditions(resolvePaymentMethods({pix:{discount_enabled:true,discount_value:5}}),{discounts:{pix_global:{enabled:true,percent:10}}},{pix_discount_percent:7});expect(paymentOptionPix(10000,pay).priceCents).toBe(9300);});
 it('uses current prices for different products',()=>{const pay=resolvePaymentMethods({pix:{discount_enabled:true,discount_value:5}});expect(paymentOptionPix(11798,pay).priceCents).toBe(11208);expect(paymentOptionPix(20000,pay).priceCents).toBe(19000);});
 it('hides disabled Pix even when visual controls request it',()=>expect(paymentOptionMethods(resolvePaymentMethods({pix:{enabled:false}}),{pix_show:true})).toEqual(['card']));
 it('hides disabled card even when visual controls request it',()=>expect(paymentOptionMethods(resolvePaymentMethods({card:{enabled:false}}),{card_show:true})).toEqual(['pix']));
 it('never extends the real installment limit',()=>{const rows=paymentOptionRows(29700,resolvePaymentMethods({card:{max_installments:2,free_installments:1,rates:[0,5.41]}}),{max_installments:12});expect(rows).toHaveLength(2);expect(rows[1]).toMatchObject({n:2,totalCents:31307,installmentCents:15654});});
 it('can hide cash and reduce displayed installments without changing rates',()=>{const rows=paymentOptionRows(10000,resolvePaymentMethods({card:{max_installments:12}}),{cash_show:false,max_installments:3});expect(rows.map(p=>p.n)).toEqual([2,3]);});
 it('uses the Vivelar payment dialog for Florena before any optional visual settings are saved',()=>expect(referencePaymentOptions('55c8c869-b2dd-4320-b9c7-89640f5ff8e1')).toBe(true));
 it('keeps other stores on their original presentation without optional config',()=>{expect(referencePaymentOptions('other-store')).toBe(false);expect(referencePaymentOptions('eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8')).toBe(true);});
 it('validates visual-only settings without accepting gateway activation fields',()=>expect(productPaymentOptionsSchema.parse({card_show:true,provider:'wappi'})).toEqual({card_show:true}));
});
