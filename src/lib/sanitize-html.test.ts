import { describe, expect, it } from "vitest";
import { sanitizeHtml } from "@/lib/sanitize-html";

describe("sanitizeHtml", () => {
  it("mantém formatação básica", () => {
    expect(sanitizeHtml("<p>Olá <strong>mundo</strong></p>")).toBe("<p>Olá <strong>mundo</strong></p>");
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
});
