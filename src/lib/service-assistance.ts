import type { StoreSettings } from "./product-types";
import { DEFAULT_ASSISTANCE_FLOW, DEFAULT_SERVICE_LOCATOR } from "./service-locator";
import { homeSectionVisible, type HomeSection } from './home-sections';

/** Only the approved home sections are upgraded. An explicit choice (including
 * disabling the flow or clearing the URL) always survives draft restoration. */
function prepareHomeAssistance<T extends Pick<StoreSettings, "id" | "home">>(store: T): T {
  if (
    store.id !== "eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8" ||
    !store.home?.sections?.some((s) => s.type === "service-locator" && !s.locator?.assistance)
  )
    return store;
  return {
    ...store,
    home: {
      ...store.home,
      sections: store.home.sections.map((s) =>
        s.type !== "service-locator" || s.locator?.assistance
          ? s
          : {
              ...s,
              subtitle:
                s.subtitle ===
                "Digite sua cidade ou CEP para localizar uma assistência técnica disponível."
                  ? "Digite seu CEP para acessar as opções de atendimento."
                  : s.subtitle,
              locator: {
                ...DEFAULT_SERVICE_LOCATOR,
                ...s.locator,
                search_placeholder:
                  s.locator?.search_placeholder === "Digite sua cidade ou CEP"
                    ? "Digite seu CEP"
                    : (s.locator?.search_placeholder ?? "Digite seu CEP"),
                assistance: {
                  ...DEFAULT_ASSISTANCE_FLOW,
                  enabled: true,
                  network_url:
                    "https://app10.atweb.com.br/api/common/MapaPostos?c=Vk1BTDRNMUVrNFlDNHNFSEM0TzNwenQyQzFuQ1UyR1FnRUlad09EeXV4WlNoWFJEcU9OaE1LcGQ1WjRLMkRvQlE2T25IaEw5ZS93NjhqVGNWRDZ4eUFTMEZrcWtjdE4waUFsQ0s3QjlMaXpuSUxoSkVoYUsxL1NwNmhGM3dnVXQ",
                },
              },
            },
      ),
    },
  };
}

/** Cópia inicial aprovada para a Petit; a versão preserva todas as edições seguintes. */
export function prepareStoreAssistance<T extends Pick<StoreSettings, 'id' | 'home'>>(input: T): T {
  const store = prepareHomeAssistance(input);
  const productId = 'ed92e59e-5e48-439f-b366-3a580cab81d1';
  const page = store.home?.product_pages?.[productId];
  const source = store.home?.sections?.find(s => s.type === 'service-locator' && s.enabled && homeSectionVisible(store.home!, s.id));
  if (store.id !== 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8' || !page || !source || !page.sections.some(s => s.type === 'service_locator' && s.locator && !s.locator.home_model_version)) return store;
  const sections = page.sections.map(s => s.type !== 'service_locator' || !s.locator || s.locator.home_model_version ? s : {
    ...s, locator: { ...s.locator, home_model_version: 1 as const, section: { ...structuredClone(source), id: s.locator.section.id, enabled: s.locator.section.enabled } },
  });
  return { ...store, home: { ...store.home, product_pages: { ...store.home?.product_pages, [productId]: { ...page, sections } } } };
}

/** Somente instâncias publicadas e visíveis podem receber chamados. */
export function publishedAssistanceSection(home: StoreSettings['home'], sectionId: string, productId?: string): HomeSection | null {
  if (!productId) return home?.sections?.find(s => s.id === sectionId && s.type === 'service-locator' && s.enabled && homeSectionVisible(home, s.id)) ?? null;
  const page = home?.product_pages?.[productId];
  const custom = page?.mode === 'custom' ? page.sections.filter(s => s.type === 'service_locator' && !s.hidden && s.locator?.section.enabled) : [];
  if (custom.length) return custom.find(s => s.locator!.section.id === sectionId)?.locator?.section ?? null;
  const standard = home?.product_locator;
  return standard?.added && standard.section.enabled && standard.section.id === sectionId ? standard.section : null;
}
