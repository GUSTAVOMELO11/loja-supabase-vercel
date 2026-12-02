import {describe,it,expect,vi} from 'vitest';
import {render} from '@testing-library/react';
import {StoreTypography} from './StoreTypography';
import {TYPOGRAPHY_ROLES} from '@/lib/store-fonts';
import {CHECKOUT_REFERENCE_STYLE} from '@/lib/checkout-reference';
vi.mock('../../assets/fonts/poppins/poppins.css?url',()=>({default:'/assets/poppins-test.css'}));

describe('storefront fonts with independent checkout typography',()=>{
 const checkout={style:{shared:CHECKOUT_REFERENCE_STYLE}};
 it('keeps complete custom Poppins roles local when checkout uses Inter',()=>{
  const typography={source:'custom' as const,...Object.fromEntries(TYPOGRAPHY_ROLES.map(role=>[role,{font:'poppins'}]))};
  const {container}=render(<StoreTypography typography={typography} checkout={checkout}/>);
  const links=container.querySelectorAll('link[rel="stylesheet"]');
  expect(links).toHaveLength(1);expect(links[0]).toHaveAttribute('href','/assets/poppins-test.css');
  expect(document.head.querySelectorAll('link[rel="preconnect"]')).toHaveLength(0);
 });
 it('retains the checkout font when a custom role still inherits its font',()=>{
  const {container}=render(<StoreTypography typography={{source:'custom',heading:{font:'poppins'}}} checkout={checkout}/>);
  const href=container.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
  expect(href).toContain('family=Inter');expect(href).toContain('family=Poppins');
  expect(document.head.querySelectorAll('link[rel="preconnect"]')).toHaveLength(2);
 });
});
