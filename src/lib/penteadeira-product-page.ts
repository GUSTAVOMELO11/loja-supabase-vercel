import type { Product } from './product-types';
import type { ProductCustomPage, ProductPages } from './product-custom-page';

export const PENTEADEIRA_TARGET = {
  storeId: 'eda7fb2e-72c7-483c-93a0-8bb7ecf9c4f8',
  productId: 'c2cd8831-b604-4441-b553-4dd40835a628',
  slug: 'penteadeira-camarim-completa-com-espelho-e-gaveta',
} as const;
export const PENTEADEIRA_STARTER_ID = 'praxis-penteadeira-detalhes-v1';
type PageProduct = Pick<Product, 'id' | 'slug' | 'media'>;

/** Conteúdo revisado na prévia independente. Cada bloco continua no rascunho/publicação existentes. */
const APPROVED_PAGE: ProductCustomPage = {
  "mode": "custom",
  "starter_id": "praxis-penteadeira-detalhes-v1",
  "bg": "#fff3f6",
  "block_gap": 20,
  "sections": [
    {
      "id": "penteadeira-apresentacao",
      "type": "image_text",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Seu momento, seu espaço",
      "title": "Seu cantinho de beleza,",
      "title_highlight": "com tudo no lugar.",
      "text": "Reúna maquiagens e acessórios em um espaço só seu. Com espelho no tampo, gaveta com divisórias e banqueta estofada, ela organiza seus momentos de beleza e também funciona como mesa para estudar ou trabalhar.",
      "layout": "left",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 32,
        "text_size": 14,
        "align": "left",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 24,
        "image_alt": "Penteadeira branca com o espelho no tampo aberto e banqueta com assento rosa",
        "note": "Espelho e banqueta inclusos no conjunto",
        "note_icon": "circle-check"
      },
      "image": "/product-details/penteadeira/penteadeira-4.webp",
      "card_bg": "#fff3f6",
      "card_border": "#f1dce3",
      "subtitle": "Penteadeira escrivaninha com espelho, gaveta organizadora e banqueta branca.",
      "item_title_size": 16
    },
    {
      "id": "penteadeira-beneficios",
      "type": "benefits",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Praticidade em cada detalhe",
      "title": "Tudo o que seu",
      "title_highlight": "cantinho precisa.",
      "layout": "cards",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#fff3f6",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 22,
        "text_size": 14,
        "align": "center",
        "radius": 20,
        "block_radius": 26,
        "padding": 0,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "items": [
        {
          "id": "penteadeira-beneficio-0",
          "icon": "scan-face",
          "title": "Espelho no tampo",
          "text": "Abra para se arrumar. Feche para usar a mesa."
        },
        {
          "id": "penteadeira-beneficio-1",
          "icon": "layout-grid",
          "title": "Cada coisa em seu lugar",
          "text": "Divisórias para maquiagens, joias e acessórios."
        },
        {
          "id": "penteadeira-beneficio-2",
          "icon": "armchair",
          "title": "Banqueta inclusa",
          "text": "Assento estofado para completar seu cantinho."
        },
        {
          "id": "penteadeira-beneficio-3",
          "icon": "ruler",
          "title": "Formato compacto",
          "text": "78 cm de largura e 40 cm de profundidade."
        }
      ],
      "columns": 4,
      "mobile_columns": 2,
      "gap": 14,
      "grid_cards": {
        "bg": "#ffffff",
        "border_color": "#f1dce3",
        "border_width": 1,
        "radius": 20,
        "icon_bg_on": true,
        "icon_bg": "#fff3f6",
        "icon_color": "#e91c36",
        "icon_size": 24,
        "icon_box": 44,
        "icon_radius": 30,
        "icon_stroke": 1.6,
        "title_color": "#242027",
        "title_size": 15,
        "title_weight": 700,
        "title_align": "left",
        "text_color": "#5d5661",
        "text_size": 14,
        "text_weight": 400,
        "text_align": "left",
        "align": "left",
        "gap": 12,
        "padding": 16,
        "icon_gap": 12,
        "text_gap": 10,
        "min_height": 0
      }
    },
    {
      "id": "penteadeira-duas-formas-de-usar",
      "type": "image_text",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Um móvel, diferentes momentos",
      "title": "Seu cantinho de beleza",
      "title_highlight": "também pode ser sua mesa.",
      "text": "Abra o tampo para usar o espelho na hora da maquiagem. Ao fechar, aproveite a superfície para apoiar o notebook, estudar ou organizar suas tarefas.",
      "layout": "left",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 28,
        "text_size": 14,
        "align": "left",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 22,
        "media": [
          {
            "id": "penteadeira-duas-formas-de-usar-foto-0",
            "url": "/product-details/penteadeira/penteadeira-2.webp",
            "title": "Tampo fechado\npara usar como mesa",
            "text": "Penteadeira com tampo fechado, usada como mesa no quarto"
          },
          {
            "id": "penteadeira-duas-formas-de-usar-foto-1",
            "url": "/product-details/penteadeira/penteadeira-1.webp",
            "title": "Tampo aberto\npara se arrumar",
            "text": "A mesma penteadeira no quarto com o tampo aberto e espelho à mostra"
          }
        ],
        "note": "Um único móvel acompanha diferentes momentos do seu dia."
      },
      "card_bg": "#fff3f6",
      "card_border": "#f1dce3",
      "item_title_size": 16
    },
    {
      "id": "penteadeira-organizacao",
      "type": "image_text",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Organização que facilita",
      "title": "Menos tempo procurando,",
      "title_highlight": "mais tempo para você.",
      "text": "Batons, esmaltes, joias e pequenos acessórios encontram seu lugar nas divisórias da gaveta. Tudo separado e fácil de visualizar para deixar a hora de se arrumar mais prática.",
      "layout": "right",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 28,
        "text_size": 14,
        "align": "left",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 22,
        "image_alt": "Gaveta com divisórias separando esmaltes, joias, óculos e pequenos acessórios",
        "note": "Seus favoritos organizados e à mão."
      },
      "image": "/product-details/penteadeira/penteadeira-3.webp",
      "card_bg": "#fff3f6",
      "card_border": "#f1dce3",
      "item_title_size": 16
    },
    {
      "id": "penteadeira-banqueta",
      "type": "image_text",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Conjunto com banqueta",
      "title": "O toque de conforto que",
      "title_highlight": "completa seu cantinho.",
      "text": "A banqueta inclusa combina a base branca com um assento estofado rosa, trazendo delicadeza ao conjunto. Depois de usar, ela pode ficar acomodada sob a mesa para aproveitar melhor o espaço.",
      "layout": "left",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 28,
        "text_size": 14,
        "align": "left",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 22,
        "image_alt": "Detalhe do assento estofado rosa e da base branca da banqueta",
        "note": "A banqueta mostrada acompanha a penteadeira",
        "note_icon": "circle-check"
      },
      "image": "/product-details/penteadeira/penteadeira-5.webp",
      "card_bg": "#fff3f6",
      "card_border": "#f1dce3",
      "item_title_size": 16
    },
    {
      "id": "penteadeira-medidas",
      "type": "image_text",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Na medida do seu espaço",
      "title": "Confira o espaço e imagine",
      "title_highlight": "seu novo cantinho.",
      "text": "Confira as medidas e planeje espaço para abrir o tampo, movimentar a banqueta e usar sua penteadeira com conforto.",
      "layout": "left",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 28,
        "text_size": 14,
        "align": "left",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 22,
        "image_alt": "Medidas da mesa: 78 por 40 por 70 cm. Medidas da banqueta: 33 por 33 por 44,5 cm",
        "facts_position": "text",
        "facts": [
          {
            "id": "penteadeira-medida-0-0",
            "kicker": "Mesa (tampo fechado)",
            "title": "Largura",
            "text": "78 cm"
          },
          {
            "id": "penteadeira-medida-0-1",
            "kicker": "Mesa (tampo fechado)",
            "title": "Profundidade",
            "text": "40 cm"
          },
          {
            "id": "penteadeira-medida-0-2",
            "kicker": "Mesa (tampo fechado)",
            "title": "Altura",
            "text": "70 cm"
          },
          {
            "id": "penteadeira-medida-1-0",
            "kicker": "Banqueta",
            "title": "Largura",
            "text": "33 cm"
          },
          {
            "id": "penteadeira-medida-1-1",
            "kicker": "Banqueta",
            "title": "Profundidade",
            "text": "33 cm"
          },
          {
            "id": "penteadeira-medida-1-2",
            "kicker": "Banqueta",
            "title": "Altura",
            "text": "44,5 cm"
          }
        ]
      },
      "image": "/product-details/penteadeira/penteadeira-8.webp",
      "card_bg": "#fff3f6",
      "card_border": "#f1dce3",
      "item_title_size": 16
    },
    {
      "id": "penteadeira-materiais",
      "type": "image_text",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Conheça os detalhes",
      "title": "Acabamento branco para",
      "title_highlight": "combinar com seu quarto.",
      "text": "Produzida em MDP de 15 mm, com acabamento UV branco acetinado e gaveta com corrediças metálicas. Um visual que combina com diferentes estilos de decoração e destaca os detalhes rosados do conjunto.",
      "layout": "left",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 28,
        "text_size": 14,
        "align": "left",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 22,
        "media": [
          {
            "id": "penteadeira-materiais-foto-0",
            "url": "/product-details/penteadeira/penteadeira-6.webp",
            "title": "Espelho no tampo",
            "text": "Detalhe do espelho, das dobradiças e dos compartimentos internos da penteadeira branca"
          },
          {
            "id": "penteadeira-materiais-foto-1",
            "url": "/product-details/penteadeira/penteadeira-7.webp",
            "title": "Compartimentos internos",
            "text": "Vista aproximada das divisórias e dos compartimentos internos da penteadeira"
          }
        ],
        "facts_position": "below",
        "facts": [
          {
            "id": "penteadeira-material-0",
            "title": "Material da estrutura",
            "text": "MDP de 15 mm"
          },
          {
            "id": "penteadeira-material-1",
            "title": "Acabamento",
            "text": "UV branco acetinado"
          },
          {
            "id": "penteadeira-material-2",
            "title": "Gaveta",
            "text": "1, com divisórias"
          },
          {
            "id": "penteadeira-material-3",
            "title": "Peso suportado pelo tampo",
            "text": "Até 15 kg"
          },
          {
            "id": "penteadeira-material-4",
            "title": "Peso suportado pela gaveta",
            "text": "Até 3 kg"
          },
          {
            "id": "penteadeira-material-5",
            "title": "Peso do produto",
            "text": "17,21 kg"
          }
        ]
      },
      "card_bg": "#fff3f6",
      "card_border": "#f1dce3",
      "item_title_size": 16
    },
    {
      "id": "penteadeira-perguntas-frequentes",
      "type": "faq",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Para conhecer melhor",
      "title": "Suas dúvidas,",
      "title_highlight": "respondidas.",
      "layout": "left",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffffff",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 28,
        "text_size": 14,
        "align": "center",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      },
      "editorial": {
        "enabled": true,
        "title_mobile": 22
      },
      "items": [
        {
          "id": "penteadeira-pergunta-0",
          "title": "O espelho acompanha a penteadeira?",
          "text": "Sim. O espelho fica na parte interna do tampo e pode ser utilizado ao abri-lo."
        },
        {
          "id": "penteadeira-pergunta-1",
          "title": "A banqueta está inclusa?",
          "text": "Sim. O conjunto acompanha a banqueta com assento estofado mostrada nas imagens."
        },
        {
          "id": "penteadeira-pergunta-2",
          "title": "Também posso usar como escrivaninha?",
          "text": "Sim. Com o tampo fechado, a superfície pode ser utilizada para estudar ou trabalhar, respeitando o limite de peso."
        },
        {
          "id": "penteadeira-pergunta-3",
          "title": "O produto chega montado?",
          "text": "Não. O produto é enviado desmontado, em um volume. A montagem é feita com minifix e parafusos."
        }
      ],
      "item_title_size": 16
    },
    {
      "id": "penteadeira-encerramento",
      "type": "highlight",
      "anchor": "description_start",
      "hidden": false,
      "eyebrow": "Um espaço só seu",
      "title": "Mais organização e charme",
      "title_highlight": "para o seu quarto.",
      "text": "Espelho, espaço para seus acessórios e banqueta em um conjunto que também funciona como mesa. Um cantinho para se arrumar, organizar suas ideias e aproveitar seus momentos.",
      "layout": "text_top",
      "ratio": "1:1",
      "heading_gap": 16,
      "style": {
        "bg": "#ffe7ee",
        "title_color": "#242027",
        "text_color": "#5d5661",
        "accent_color": "#e91c36",
        "font": "display",
        "font_size_mode": "custom",
        "title_size": 24,
        "text_size": 14,
        "align": "center",
        "radius": 20,
        "block_radius": 26,
        "padding": 24,
        "spacing_top": 0,
        "spacing_bottom": 0,
        "border_width": 0
      }
    }
  ]
};

export function createPenteadeiraPage(): ProductCustomPage {
  return structuredClone(APPROVED_PAGE);
}

export function isPenteadeiraProduct(storeId: string, product: PageProduct): boolean {
  return storeId === PENTEADEIRA_TARGET.storeId && product.id === PENTEADEIRA_TARGET.productId && product.slug === PENTEADEIRA_TARGET.slug;
}

/** Importa somente uma página ausente. Edições, exclusões e o modo padrão nunca são repostos. */
export function preparePenteadeiraEditorPage(pages: ProductPages | null | undefined, storeId: string, product: PageProduct): ProductCustomPage | null {
  if (!isPenteadeiraProduct(storeId, product) || (pages && Object.hasOwn(pages, product.id))) return null;
  return createPenteadeiraPage();
}
