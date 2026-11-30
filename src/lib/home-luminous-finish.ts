import { DEFAULT_BENEFITS_STYLE, DEFAULT_ICON_BENEFITS } from './icon-benefits';
import type { HomeSection } from './home-sections';
import type { StoreSettings } from './product-types';

const STORE_ID = 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8';
export const VIVELLAR_BENEFITS_SECTION = '83664e2d-9729-4b5e-a391-752938e231ef';
const ITEM_IDS = [
  'eb3fcfc9-7f9b-49e4-91dc-86ce4ba6080f', '984e4726-30b0-42e7-bec7-4adbeb0f9be0',
  'b8191a92-3098-4a42-a112-eea17d1977a4', '68693264-5117-48ff-b6e2-c5c4cd845d8b',
  '40f5e8e6-a2ac-4c21-b145-81ead6fa714b', '647b2323-145b-488c-b9ee-bea0e4eac09f',
];
export const VIVELLAR_HOME_BENEFITS = [
  ['home-convenience', 'Seu lar mais prático', 'Encontre produtos que ajudam nas tarefas e deixam sua rotina mais leve.'],
  ['truck', 'Entrega acompanhada', 'Consulte o andamento da sua compra na página de rastreamento da loja.'],
  ['credit-card', 'Pagamento do seu jeito', 'Escolha Pix ou cartão de crédito e confira as condições no checkout.'],
  ['headset', 'Atendimento próximo', 'Conte com nossa equipe para tirar dúvidas sobre produtos e pedidos.'],
  ['shopping-bag', 'Escolhas para sua casa', 'Encontre opções para cozinha, lavanderia, móveis e decoração em um só lugar.'],
  ['shield-check', 'Garantia e orientação', 'Consulte as condições de garantia e os cuidados indicados para cada produto.'],
] as const;

/** Repair only the retired stock copy. Later custom text, hidden/deleted items,
 * IDs, colors and ordering survive old browser drafts and history restoration. */
function prepareBenefits(section: HomeSection): HomeSection {
  if (section.id !== VIVELLAR_BENEFITS_SECTION || section.type !== 'icon-benefits' || section.benefits_style?.vivellar_version === 1) return section;
  return {
    ...section,
    title: section.title === 'Por que escolher a Praxis?' ? 'Por que escolher a Vivellar?' : section.title,
    benefit_items: (section.benefit_items ?? []).map(item => {
      let index = ITEM_IDS.indexOf(item.id);
      if (index < 0) index = DEFAULT_ICON_BENEFITS.findIndex(([, title, description]) => title === item.title && description === item.description);
      const old = DEFAULT_ICON_BENEFITS[index], next = VIVELLAR_HOME_BENEFITS[index];
      if (!old || !next) return item;
      const title = item.title === old[1] ? next[1] : item.title;
      const description = item.description === old[2] ? next[2] : item.description;
      return { ...item, title, description, icon: item.icon === old[0] && (title !== item.title || description !== item.description) ? next[0] : item.icon };
    }),
    benefits_style: { ...DEFAULT_BENEFITS_STYLE, ...section.benefits_style, vivellar_version: 1, finish: 'luminous' },
    desktop: section.desktop.columns === 1 ? { ...section.desktop, columns: 2 } : section.desktop,
  };
}

/** Opt in only these existing Vivellar home blocks once. Does not create a
 * section, publish a draft, alter the catalog, or touch any transaction setting. */
export function prepareHomeLuminousFinish<T extends Pick<StoreSettings, 'id' | 'home'>>(store: T): T {
  if (store.id !== STORE_ID || !store.home) return store;
  const home = store.home;
  const sections = home.sections?.map(prepareBenefits);
  const changed = sections?.some((section, i) => section !== home.sections?.[i]);
  const list = home.collection_list;
  const upgradeList = list?.model === 'clean' && list.finish_version !== 1;
  if (!changed && !upgradeList) return store;
  return { ...store, home: { ...home,
    ...(changed ? { sections } : {}),
    ...(upgradeList ? { collection_list: { ...list, finish: 'luminous', finish_version: 1 } } : {}),
  } };
}
