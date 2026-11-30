import { describe, expect, it } from "vitest";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import TextAlign from "@tiptap/extension-text-align";
import {
  createPage,
  isRichLinkHref,
  pageBlock,
  storePageSchema,
  validateRichNode,
} from "./store-pages";

describe("policy editor serialization", () => {
  it("keeps previously accepted empty link marks readable without rendering an empty URL", () => {
    const rich = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Texto preservado", marks: [{ type: "link", attrs: { href: "" } }] }] }] };
    const page = { ...createPage(), blocks: [{ ...pageBlock("text"), text: "Texto preservado", rich }] };
    expect(storePageSchema.parse(page).blocks[0]?.rich).toEqual(rich);
    expect(isRichLinkHref("")).toBe(false);
  });
  it("continues to reject executable links and unknown rich nodes", () => {
    for (const href of [
      "javascript:alert(1)",
      "data:text/html,<script>alert(1)</script>",
      "//other.example",
      "java\nscript:alert(1)",
    ]) {
      expect(isRichLinkHref(href)).toBe(false);
      expect(
        validateRichNode({
          type: "text",
          text: "Link",
          marks: [{ type: "link", attrs: { href } }],
        }),
      ).toBe(false);
    }
    expect(validateRichNode({ type: "script", text: "alert(1)" })).toBe(false);
  });
  it.each([
    '<p>Atendimento: <a href="mailto:suporte@vivellar.com">suporte@vivellar.com</a></p>',
    '<p>WhatsApp: <a href="tel:+5594984424259">(94) 98442-4259</a></p>',
    "<p><u>Política de Reembolso</u> e <code>Pix</code></p><pre><code>Referência do pedido</code></pre>",
  ])("accepts the actual formatted document emitted by the editor: %s", (content) => {
    const editor = new Editor({
      extensions: [
        StarterKit.configure({ link: { openOnClick: false } }),
        TextAlign.configure({ types: ["heading", "paragraph"] }),
      ],
      content,
    });
    try {
      const rich = editor.getJSON();
      const page = {
        ...createPage("Política de Reembolso"),
        blocks: [{ ...pageBlock("text"), text: editor.getText(), rich }],
      };
      const parsed = storePageSchema.parse(JSON.parse(JSON.stringify(page)));
      expect(parsed.blocks[0]?.rich).toEqual(rich);
      expect(parsed.blocks[0]?.text).toBe(editor.getText());
    } finally {
      editor.destroy();
    }
  });
});
