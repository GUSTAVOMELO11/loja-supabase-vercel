/**
 * Sanitizador de HTML por lista de permissões, sem dependência de DOM (roda no navegador e no servidor).
 * Usado para a descrição rica do produto: remove scripts, iframes fora da lista e atributos de evento.
 */

const ALLOWED_TAGS = new Set([
  "p", "br", "hr", "strong", "b", "em", "i", "u", "s", "span", "div",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "pre", "code",
  "a", "img", "figure", "figcaption", "iframe", "video", "source",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  h1: new Set(["data-rich-heading", "align"]),
  h2: new Set(["data-rich-heading", "align"]),
  h3: new Set(["data-rich-heading", "align"]),
  h4: new Set(["align"]), h5: new Set(["align"]), h6: new Set(["align"]), blockquote: new Set(["align"]),
  a: new Set(["href", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height", "style", "data-rich-align"]),
  iframe: new Set(["src", "width", "height", "allow", "allowfullscreen", "frameborder", "title", "loading", "style", "data-rich-align"]),
  video: new Set(["src", "poster", "controls", "muted", "loop", "playsinline", "preload", "width", "style", "data-rich-align"]),
  source: new Set(["src", "type"]),
  div: new Set(["align"]),
  p: new Set(["align"]),
  span: new Set([]),
};

const EMBED_HOSTS = ["youtube.com", "www.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com", "player.vimeo.com", "vimeo.com"];

function safeUrl(value: string, { embed = false }: { embed?: boolean } = {}): string | null {
  const v = value.trim();
  if (!v) return null;
  if (v.startsWith("/")) return v;
  try {
    const url = new URL(v);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (embed && !EMBED_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))) return null;
    return v;
  } catch {
    return null;
  }
}

function escapeText(s: string): string {
  return s.replace(/&(?!(?:amp|lt|gt|quot|apos|nbsp|#\d+|#x[0-9a-f]+);)/gi, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Remove tudo que não está na lista de permissões. Mantém o texto interno de tags desconhecidas. */
export function sanitizeHtml(input: string): string {
  if (!input) return "";
  let out = "";
  let i = 0;
  const s = input;
  while (i < s.length) {
    if (s[i] !== "<") {
      const next = s.indexOf("<", i);
      out += escapeText(s.slice(i, next === -1 ? s.length : next));
      i = next === -1 ? s.length : next;
      continue;
    }
    // Comentário
    if (s.startsWith("<!--", i)) {
      const end = s.indexOf("-->", i + 4);
      i = end === -1 ? s.length : end + 3;
      continue;
    }
    // "<" solto no texto (não seguido de letra, "/" ou "!") é caractere literal
    const nextChar = s[i + 1] ?? "";
    if (!/[a-zA-Z/!]/.test(nextChar)) {
      out += "&lt;";
      i += 1;
      continue;
    }
    const gt = s.indexOf(">", i);
    if (gt === -1) break;
    const raw = s.slice(i + 1, gt);
    i = gt + 1;
    const closing = raw.startsWith("/");
    const body = closing ? raw.slice(1) : raw;
    const space = body.search(/[\s/]/);
    const tag = (space === -1 ? body : body.slice(0, space)).toLowerCase();
    if (!tag || !/^[a-z0-9]+$/.test(tag)) continue;
    // script/style e conteúdo: descartar por completo
    if (tag === "script" || tag === "style" || tag === "noscript") {
      if (!closing) {
        const closeIdx = s.toLowerCase().indexOf(`</${tag}`, i);
        i = closeIdx === -1 ? s.length : closeIdx;
      }
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) continue;
    if (closing) {
      out += `</${tag}>`;
      continue;
    }
    const selfClosing = raw.endsWith("/") || tag === "br" || tag === "hr" || tag === "img" || tag === "source";
    const attrSrc = space === -1 ? "" : body.slice(space);
    const attrs: string[] = [];
    const allowed = ALLOWED_ATTRS[tag];
    if (allowed) {
      const re = /([a-zA-Z-]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|[^\s>]+))?/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(attrSrc))) {
        const name = m[1]!.toLowerCase();
        if (!allowed.has(name)) continue;
        const value = m[3] ?? m[4] ?? (m[0].includes("=") ? m[0].split("=").slice(1).join("=").trim() : "");
        if (name === "href" || name === "src") {
          const ok = safeUrl(value, { embed: tag === "iframe" });
          if (!ok) continue;
          attrs.push(`${name}="${ok.replace(/"/g, "&quot;")}"`);
        } else if (name === "style") {
          const safe = value.split(';').map(part => part.trim().toLowerCase()).filter(part => {
            const match = /^width\s*:\s*(\d+(?:\.\d+)?)px$/.exec(part);
            const ratio = tag === 'video' && /^aspect-ratio\s*:\s*(\d+)\s*\/\s*(\d+)$/.exec(part);
            if (ratio) return [ratio[1], ratio[2]].every(n => Number(n) >= 1 && Number(n) <= 16384);
            return match ? Number(match[1]) >= 1 && Number(match[1]) <= 4096 : /^(max-width\s*:\s*100%|height\s*:\s*auto)$/.test(part);
          });
          if (safe.length) attrs.push(`style="${safe.join('; ')};"`);
        } else if (name === "data-rich-align") {
          if (["left", "center", "right"].includes(value)) attrs.push(`data-rich-align="${value}"`);
        } else if (name === "data-rich-heading") {
          if (value === "true") attrs.push('data-rich-heading="true"');
        } else if (name === "align") {
          const a = ["left", "center", "right", "justify"].includes(value) ? value : null;
          if (a) attrs.push(`align="${a}"`);
        } else {
          attrs.push(value ? `${name}="${String(value).replace(/"/g, "&quot;")}"` : name);
        }
      }
    }
    if (tag === "a") attrs.push('rel="noopener noreferrer"');
    out += `<${tag}${attrs.length ? ` ${attrs.join(" ")}` : ""}${selfClosing ? (tag === "br" || tag === "hr" ? ">" : ">") : ">"}`;
  }
  return out;
}
