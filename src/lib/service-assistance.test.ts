import { describe, expect, it } from "vitest";
import { createHomeSection, homeSectionSchema } from "./home-sections";
import { prepareStoreAssistance, publishedAssistanceSection } from "./service-assistance";
import { createCustomSection, type ProductCustomPage } from './product-custom-page';
import { createProductLocator } from './product-locator';
import type { HomeSettings } from './product-types';
import { DEFAULT_ASSISTANCE_FLOW, supplierMapHref } from "./service-locator";
import { ticketFileError, ticketPayloadSchema } from "./service-tickets";
describe("approved assistance flow", () => {
  it("upgrades only existing Praxis home sections and preserves edits, disabled choices and cleared URLs", () => {
    const s = createHomeSection("service-locator");
    const store = { id: "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8", home: { sections: [s] } };
    const prepared = prepareStoreAssistance(store);
    expect(prepared.home.sections[0]?.locator?.assistance?.enabled).toBe(true);
    expect(store.home.sections[0]?.locator?.assistance).toBeUndefined();
    prepared.home.sections[0]!.locator!.assistance = {
      ...DEFAULT_ASSISTANCE_FLOW,
      enabled: false,
      network_url: "",
    };
    expect(prepareStoreAssistance(prepared)).toBe(prepared);
    expect(prepareStoreAssistance({ ...store, id: "other" }).home.sections[0]).toBe(s);
    expect(
      homeSectionSchema.parse(JSON.parse(JSON.stringify(prepared.home.sections[0]))).locator
        ?.assistance?.network_url,
    ).toBe("");
  });
  it("validates HTTPS supplier destinations and rejects concatenated or executable URLs", () => {
    expect(supplierMapHref("https://supplier.example/map?x=1")).toBe(
      "https://supplier.example/map?x=1",
    );
    for (const s of [
      "javascript:alert(1)",
      "http://supplier.example",
      "https://user:pass@example.com",
      "https://app.example/pathhttps://other.example",
    ])
      expect(supplierMapHref(s)).toBeNull();
  });
  it("rejects unsupported attachment types and excessive files", () => {
    expect(ticketFileError("serial", { name: "x.svg", type: "image/svg+xml", size: 30 })).toMatch(
      /formato/,
    );
    expect(ticketFileError("invoice", { name: "x.mp4", type: "video/mp4", size: 30 })).toMatch(
      /formato/,
    );
    expect(
      ticketFileError("problem", { name: "x.mp4", type: "video/mp4", size: 26 * 1024 * 1024 }),
    ).toMatch(/25 MB/);
    expect(ticketPayloadSchema.safeParse({}).success).toBe(false);
  });
});

describe('product assistance shared with home', () => {
  const storeId = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
  const productId = 'ed92e59e-5e48-439f-b366-3a580cab81d1';
  function fixture() {
    const source = createHomeSection('service-locator', 'home-help');
    source.section_bg = '#f5f5f7'; source.align = 'left';
    source.locator!.button_width = 'full';
    source.locator!.assistance = {...DEFAULT_ASSISTANCE_FLOW, enabled: true, network_url: 'https://supplier.example/map'};
    const block = createCustomSection('service_locator');
    block.locator!.full_bleed = true; block.locator!.spacing_top = 11;
    const page: ProductCustomPage = {mode:'custom', sections:[createCustomSection('faq'), block]};
    return {id:storeId, home:{sections:[source], product_pages:{[productId]:page}}};
  }
  it('copies all home settings once, retaining identity, order and placement', () => {
    const original = fixture(); const source = original.home.sections[0]!;
    const before = original.home.product_pages[productId]!.sections[1]!;
    const next = prepareStoreAssistance(original);
    const block = next.home.product_pages[productId]!.sections[1]!;
    expect(block).toEqual({...before, locator:{...before.locator, home_model_version:1, section:{...source, id:before.locator!.section.id}}});
    expect(next.home.sections).toBe(original.home.sections);
    expect(next.home.product_pages[productId]!.sections.map(s=>s.id)).toEqual(original.home.product_pages[productId]!.sections.map(s=>s.id));
    block.locator!.section.title='Título próprio';
    block.locator!.section.locator!.assistance={...DEFAULT_ASSISTANCE_FLOW,enabled:false,network_url:''};
    expect(prepareStoreAssistance(next)).toBe(next);
    expect(source.title).not.toBe('Título próprio');
  });
  it('does not add deleted sections or alter other products/stores or visibility', () => {
    const original=fixture();
    original.home.product_pages[productId]!.sections[1]!.hidden=true;
    original.home.product_pages[productId]!.sections[1]!.locator!.section.enabled=false;
    const next=prepareStoreAssistance(original);
    expect(next.home.product_pages[productId]!.sections[1]!.hidden).toBe(true);
    expect(next.home.product_pages[productId]!.sections[1]!.locator!.section.enabled).toBe(false);
    expect(prepareStoreAssistance({...original,id:'other'}).home).toBe(original.home);
    const other={id:storeId,home:{...original.home,product_pages:{other:original.home.product_pages[productId]!}}};
    expect(prepareStoreAssistance(other)).toBe(other);
    original.home.product_pages[productId]!.sections=[];
    expect(prepareStoreAssistance(original)).toBe(original);
  });
  it('accepts only visible published instances and custom sections take precedence over the standard locator', () => {
    const prepared=prepareStoreAssistance(fixture());
    const block=prepared.home.product_pages[productId]!.sections[1]!;
    const home:HomeSettings={...prepared.home,product_locator:createProductLocator()};
    expect(publishedAssistanceSection(home,'home-help')).toBe(home.sections![0]);
    expect(publishedAssistanceSection({...home,section_visibility:{'home-help':false}},'home-help')).toBeNull();
    expect(publishedAssistanceSection(home,block.locator!.section.id,productId)).toBe(block.locator!.section);
    expect(publishedAssistanceSection(home,'home-help',productId)).toBeNull();
    expect(publishedAssistanceSection(home,home.product_locator!.section.id,productId)).toBeNull();
    block.hidden=true;
    expect(publishedAssistanceSection(home,block.locator!.section.id,productId)).toBeNull();
    expect(publishedAssistanceSection(home,home.product_locator!.section.id,productId)).toBe(home.product_locator!.section);
    home.product_locator!.section.enabled=false;
    expect(publishedAssistanceSection(home,home.product_locator!.section.id,productId)).toBeNull();
  });
});
