import {describe,it,expect,vi} from 'vitest';
import {render} from '@testing-library/react';
import {renderToStaticMarkup} from 'react-dom/server';
import {StoreTypography} from './StoreTypography';
import {TYPOGRAPHY_ROLES} from '@/lib/store-fonts';
import {CHECKOUT_REFERENCE_STYLE} from '@/lib/checkout-reference';
vi.mock('../../assets/fonts/poppins/poppins.css?url',()=>({default:'/assets/poppins-test.css'}));

describe('storefront fonts with independent checkout typography',()=>{
 const checkout={style:{shared:CHECKOUT_REFERENCE_STYLE}};
 it('preloads the existing local Poppins stylesheet from the head without adding another blocking stylesheet there',()=>{
  const typography={source:'custom' as const,...Object.fromEntries(TYPOGRAPHY_ROLES.map(role=>[role,{font:'poppins'}]))};
  const html=renderToStaticMarkup(<html><head/><body><StoreTypography typography={typography} checkout={checkout}/><main>Conteúdo da loja</main></body></html>);
  const document=new DOMParser().parseFromString(html,'text/html');
  const links=document.head.querySelectorAll('link[rel="preload"][as="style"]');
  expect(links).toHaveLength(1);expect(links[0]?.getAttribute('href')).toBe('/assets/poppins-test.css');
  expect(document.head.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(0);
  expect(document.body.querySelectorAll('link[rel="stylesheet"]')).toHaveLength(1);
  expect(document.head.querySelectorAll('link[rel="preconnect"]')).toHaveLength(0);
 });
 it('retains the checkout font when a custom role still inherits its font',()=>{
  const {container}=render(<StoreTypography typography={{source:'custom',heading:{font:'poppins'}}} checkout={checkout}/>);
  const href=container.querySelector('link[rel="stylesheet"]')?.getAttribute('href');
  expect(href).toContain('family=Inter');expect(href).toContain('family=Poppins');
  expect(container.querySelectorAll('link[rel="preload"]')).toHaveLength(0);
  expect(document.head.querySelectorAll('link[rel="preconnect"]')).toHaveLength(2);
 });
});
