import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "@/lib/sanitize-html";

describe("sanitizeHtml", () => {
  it("mantém formatação básica", () => {
    expect(sanitizeHtml("<p>Olá <strong>mundo</strong></p>")).toBe("<p>Olá <strong>mundo</strong></p>");
  });
  it('preserves the chosen heading level and its explicit size marker without accepting arbitrary attributes', () => {
    const html = '<h1 data-rich-heading="true">Título 1</h1><h2 data-rich-heading="true">Título 2</h2><h3 data-rich-heading="true">Título 3</h3>';
    expect(sanitizeHtml(sanitizeHtml(html))).toBe(html);
    expect(sanitizeHtml('<h2 data-rich-heading="bad" style="color:red" onclick="alert(1)">Título</h2>')).toBe('<h2>Título</h2>');
    expect(sanitizeHtml('<p data-rich-heading="true">Texto</p>')).toBe('<p>Texto</p>');
  });
  it("remove scripts e o conteúdo deles", () => {
    expect(sanitizeHtml('<p>a</p><script>alert("x")</script><p>b</p>')).toBe("<p>a</p><p>b</p>");
  });
  it("remove atributos de evento", () => {
    expect(sanitizeHtml('<img src="https://x.com/a.png" onerror="alert(1)">')).toBe('<img src="https://x.com/a.png">');
  });
  it("bloqueia links javascript:", () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">x</a>')).toBe('<a rel="noopener noreferrer">x</a>');
  });
  it("permite iframe só de YouTube/Vimeo", () => {
    expect(sanitizeHtml('<iframe src="https://www.youtube.com/embed/abc"></iframe>')).toContain("youtube.com/embed/abc");
    expect(sanitizeHtml('<iframe src="https://evil.com/x"></iframe>')).toBe("<iframe></iframe>");
  });
  it("escapa texto solto e mantém tags desconhecidas só como texto", () => {
    expect(sanitizeHtml("1 < 2 e <marquee>oi</marquee>")).toBe("1 &lt; 2 e oi");
  });
  it("preserva alinhamento válido", () => {
    expect(sanitizeHtml('<p align="center">t</p>')).toBe('<p align="center">t</p>');
  });
  it('preserves resized and centered media while discarding arbitrary CSS', () => {
    const html = '<video src="/api/public/media/uploads/video.mp4" style="width: 320px; max-width: 100%; height: auto; position: fixed; background: url(https://evil.test/x)" data-rich-align="center" controls></video>';
    const safe = sanitizeHtml(html);
    expect(safe).toContain('style="width: 320px; max-width: 100%; height: auto;"');
    expect(safe).toContain('data-rich-align="center"');
    expect(safe).not.toMatch(/position|background|evil/);
    expect(sanitizeHtml(safe)).toBe(safe);
    expect(sanitizeHtml('<h2 align="center" data-rich-heading="true">Título</h2>')).toBe('<h2 align="center" data-rich-heading="true">Título</h2>');
    expect(sanitizeHtml('<img src="/photo.webp" style="width:999999px;max-width:100%" data-rich-align="bad">')).toBe('<img src="/photo.webp" style="max-width:100%;">');
  });
  it('retains only bounded numeric video ratios through repeated saves', () => {
    const html = '<video src="/video.mp4" style="aspect-ratio: 480 / 848; width: 320px; max-width: 100%; height: auto;"></video>';
    expect(sanitizeHtml(sanitizeHtml(html))).toBe(html);
    expect(sanitizeHtml('<video style="aspect-ratio: 16 / 0; aspect-ratio: 999999 / 1; aspect-ratio: var(--ratio);"></video>')).toBe('<video></video>');
    expect(sanitizeHtml('<img src="/photo.webp" style="aspect-ratio: 1 / 1">')).not.toContain('style');
  });
  it('preserva espaços e entidades do editor em salvamentos e renderizações repetidos', () => {
    const html = '<p>Antes&nbsp; &amp; depois</p><p><br></p><p>&lt;script&gt;</p>';
    expect(sanitizeHtml(sanitizeHtml(html))).toBe(html);
    expect(sanitizeHtml('<p>A & B</p>')).toBe('<p>A &amp; B</p>');
  });
  it('preserva o carregamento adiado do vídeo sem permitir scripts ou novos hosts de iframe', () => {
    const html = '<iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" loading="lazy" onload="alert(1)"></iframe><video src="https://example.com/video.mp4" controls playsinline preload="none"></video>';
    expect(sanitizeHtml(html)).toContain('loading="lazy"');
    expect(sanitizeHtml(html)).toContain('preload="none"');
    expect(sanitizeHtml(html)).not.toContain('onload');
    expect(sanitizeHtml('<iframe src="https://example.com/evil" loading="lazy"></iframe>')).not.toContain('src=');
  });
});
