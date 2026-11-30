import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach } from 'vitest';
import { DEFAULT_ASSISTANCE_FLOW } from '@/lib/service-locator';
import { createHomeSection } from '@/lib/home-sections';
import { ServiceLocatorSection } from './ServiceLocatorSection';
import { ProductCustomSections } from './ProductCustomSections';
import { createCustomSection } from '@/lib/product-custom-page';
vi.mock('@/lib/service-tickets.functions',()=>({createServiceTicket:vi.fn()}));
import { createServiceTicket } from '@/lib/service-tickets.functions';
afterEach(cleanup);

describe('ServiceLocatorSection', () => {
  it('ao buscar mostra só a mensagem de indisponível, sem resultados inventados', () => {
    const section = createHomeSection('service-locator');
    render(<ServiceLocatorSection section={section}/>);
    fireEvent.change(screen.getByPlaceholderText('Digite sua cidade ou CEP'), {target:{value:'São Paulo'}});
    fireEvent.click(screen.getByRole('button', {name:'Buscar'}));
    expect(screen.getByRole('status').textContent).toBe(section.locator?.unavailable_message);
    expect(screen.queryByRole('link')).toBeNull();
  });
  it('esconde card e busca quando desativados e mostra contato só com destino real', () => {
    const section = createHomeSection('service-locator');
    section.locator = {...section.locator!, show_card:false, show_search:false, show_button:false, show_contact:true, contact_value:'5511912345678'};
    const {container} = render(<ServiceLocatorSection section={section}/>);
    expect(container.querySelector('.service-locator-card')).toBeNull();
    expect(container.querySelector('form')).toBeNull();
    expect(screen.getByRole('link', {name:'Falar com o suporte'}).getAttribute('href')).toBe('https://wa.me/5511912345678');
  });
  it('exige um CEP válido antes de mostrar os dois caminhos e usa o link configurado sem transmitir o CEP', () => {
    const section=createHomeSection('service-locator');section.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:true,network_url:'https://supplier.example/map'};
    render(<ServiceLocatorSection section={section} storeId="eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8"/>);
    fireEvent.click(screen.getByRole('button',{name:'Buscar'}));expect(screen.getByRole('alert')).toHaveTextContent('8 dígitos');
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'01001000'}});fireEvent.click(screen.getByRole('button',{name:'Buscar'}));
    expect(screen.getByRole('heading',{name:'Como podemos ajudar?'})).toBeVisible();expect(screen.getByRole('link',{name:'Consultar rede'})).toHaveAttribute('href','https://supplier.example/map');expect(screen.getByRole('button',{name:'Abrir chamado'})).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:'Alterar CEP'}));expect(screen.getByRole('textbox')).toHaveValue('01001-000');
  });
  it('embedded product uses the same network and ticket flow as home', async () => {
    const block=createCustomSection('service_locator');
    block.locator!.section.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:true,network_url:'https://supplier.example/map?original=1'};
    render(<ProductCustomSections sections={[block]} assistance={{storeId:'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8',productId:'ed92e59e-5e48-439f-b366-3a580cab81d1'}}/>);
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'01001000'}});
    fireEvent.click(screen.getByRole('button',{name:'Buscar'}));
    expect(screen.getByRole('link',{name:'Consultar rede'})).toHaveAttribute('href','https://supplier.example/map?original=1');
    fireEvent.click(screen.getByRole('button',{name:'Abrir chamado'}));
    const form=await screen.findByRole('form',{name:'Formulário de assistência técnica'});
    expect(form.tagName).toBe('FORM');
    expect(form.querySelector('input[name="cep"]')).toHaveValue('01001-000');
    expect(form.querySelectorAll('input[type="file"]')).toHaveLength(3);
  });
  it('inline product editor never nests forms or submits its parent while testing assistance', async () => {
    const block=createCustomSection('service_locator'), onSubmit=vi.fn((e)=>e.preventDefault());
    block.locator!.section.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:true,network_url:'https://supplier.example/map'};
    const {container}=render(<form onSubmit={onSubmit}><ProductCustomSections sections={[block]} preview assistance={{storeId:'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8',productId:'ed92e59e-5e48-439f-b366-3a580cab81d1'}}/></form>);
    fireEvent.change(screen.getByRole('textbox'),{target:{value:'01001000'}});
    fireEvent.keyDown(screen.getByRole('textbox'),{key:'Enter'});
    fireEvent.click(screen.getByRole('button',{name:'Abrir chamado'}));
    const form=await screen.findByRole('form',{name:'Formulário de assistência técnica'});
    expect(form.tagName).toBe('DIV');
    expect(container.querySelectorAll('form')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button',{name:'Enviar chamado'}));
    expect(screen.getByRole('alert')).toHaveTextContent('A prévia não envia chamados');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(createServiceTicket).not.toHaveBeenCalled();
  });
});
