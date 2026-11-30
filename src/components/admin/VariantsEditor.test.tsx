import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  variantImage,
  type Media,
  type VariantCombo,
  type VariantGroup,
} from "@/lib/product-types";
import { VariantsEditor } from "./VariantsEditor";

type Draft = { id: string; media: Media[]; variants: VariantGroup[]; combos: VariantCombo[] };
const photos: Media[] = [
  { type: "image", url: "/branco.webp", alt: "Penteadeira branca" },
  { type: "video", url: "/video.mp4", poster: "/capa.webp" },
  { type: "image", url: "/rosa.webp", alt: "Penteadeira rosa" },
  { type: "image", url: "/branco.webp" },
  { type: "image", url: " " },
];
const initial: Draft = {
  id: "produto-a",
  media: photos,
  variants: [
    {
      name: "cor",
      label: "Cor",
      use_image: true,
      options: [
        { value: "branco", label: "Branco", image: "/branco.webp" },
        { value: "rosa", label: "Rosa", sold_out: true, sold_out_text: "Em breve" },
      ],
    },
  ],
  combos: [
    { key: "branco", price: 138.9, stock: 5, sku: "BR-01", active: true },
    { key: "rosa", price: 148.9, stock: 8, sku: "RS-01", active: true },
  ],
};
const changes = vi.fn();
const comboChanges = vi.fn();
const save = vi.fn();
const upload = vi.fn();

function Harness({ draft: start = initial }: { draft?: Draft }) {
  const [draft, setDraft] = useState(start);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(draft);
      }}
    >
      <button
        type="button"
        onClick={() =>
          setDraft({
            ...draft,
            media: [
              ...draft.media,
              { type: "image", url: "/nova.webp", alt: "Foto recém-adicionada" },
            ],
          })
        }
      >
        Adicionar foto em Mídia
      </button>
      <button
        type="button"
        onClick={() =>
          setDraft({
            ...initial,
            id: "produto-b",
            media: [{ type: "image", url: "/outro-produto.webp" }],
            variants: [{ name: "cor", label: "Cor", options: [{ value: "rosa", label: "Rosa" }] }],
          })
        }
      >
        Trocar produto
      </button>
      <VariantsEditor
        key={draft.id}
        media={draft.media}
        groups={draft.variants}
        combos={draft.combos}
        price={138.9}
        previousPrice={230}
        onGroups={(next) => {
          changes(next);
          setDraft({ ...draft, variants: next });
        }}
        onCombos={(next) => {
          comboChanges(next);
          setDraft({ ...draft, combos: next });
        }}
        uploadOne={upload}
        uploading={false}
      />
      <button type="submit">Salvar produto</button>
      <output data-testid="draft">{JSON.stringify(draft)}</output>
    </form>
  );
}
function read(): Draft {
  return JSON.parse(screen.getByTestId("draft").textContent!);
}
function open(label = "Cor: Rosa") {
  fireEvent.click(screen.getByRole("button", { name: `Escolher imagem: ${label}` }));
  return screen.getByRole("dialog", { name: "Imagem da variante" });
}
function close() {
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("selecting a variant image from product media", () => {
  it("reuses the selected URL in just that option without uploading, changing prices or duplicating product media", () => {
    render(<Harness />);
    const dialog = open();
    expect(within(dialog).getAllByRole("button", { name: /Usar imagem/ })).toHaveLength(2);
    expect(within(dialog).queryByRole("img", { name: /capa/ })).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Usar imagem 2" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    const draft = read();
    expect(draft.variants[0]!.options[0]).toEqual(initial.variants[0]!.options[0]);
    expect(draft.variants[0]!.options[1]).toEqual({
      ...initial.variants[0]!.options[1],
      image: "/rosa.webp",
    });
    expect(draft.media).toEqual(initial.media);
    expect(draft.combos).toEqual(initial.combos);
    expect(upload).not.toHaveBeenCalled();
    expect(comboChanges).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Salvar produto" }));
    expect(save).toHaveBeenCalledWith(draft);
    expect(
      variantImage(
        { variants: draft.variants, variant_combos: draft.combos, media: draft.media },
        { cor: "rosa" },
      ),
    ).toBe("/rosa.webp");
  });

  it("shows unsaved photos from Media, replaces an existing image and unlinks it without removing the gallery photo", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Adicionar foto em Mídia" }));
    let dialog = open("Cor: Branco");
    expect(within(dialog).getByRole("button", { name: "Usar imagem 1" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(dialog).getByRole("img", { name: "Foto recém-adicionada" })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Usar imagem 3" }));
    expect(read().variants[0]!.options[0]!.image).toBe("/nova.webp");
    dialog = open("Cor: Branco");
    expect(within(dialog).getByRole("button", { name: "Usar imagem 3" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    close();
    fireEvent.click(screen.getByRole("button", { name: "Remover imagem: Cor: Branco" }));
    expect(read().variants[0]!.options[0]!.image).toBeNull();
    expect(read().media.at(-1)?.url).toBe("/nova.webp");
    expect(upload).not.toHaveBeenCalled();
  });

  it("keeps uploading a new file available when this product has no media", async () => {
    upload.mockImplementation(async (_file, apply) => apply("/enviada.webp"));
    render(<Harness draft={{ ...initial, media: [] }} />);
    const dialog = open();
    expect(
      within(dialog).getByText(/Este produto ainda não tem fotos em Mídia/),
    ).toBeInTheDocument();
    const file = new File(["photo"], "nova.webp", { type: "image/webp" });
    fireEvent.change(within(dialog).getByLabelText("Enviar nova imagem: Cor: Rosa"), {
      target: { files: [file] },
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(upload).toHaveBeenCalledWith(file, expect.any(Function));
    expect(read().variants[0]!.options[1]!.image).toBe("/enviada.webp");
    expect(save).not.toHaveBeenCalled();
  });

  it("does not restore stale option labels or erase newer Media edits after a delayed upload", async () => {
    let apply!: (url: string) => void;
    let done!: () => void;
    upload.mockImplementation(async (_file, callback) => {
      apply = callback;
      await new Promise<void>((resolve) => {
        done = resolve;
      });
    });
    render(<Harness />);
    const dialog = open();
    fireEvent.change(within(dialog).getByLabelText("Enviar nova imagem: Cor: Rosa"), {
      target: { files: [new File(["photo"], "nova.webp", { type: "image/webp" })] },
    });
    close();
    fireEvent.change(screen.getByDisplayValue("Rosa"), { target: { value: "Rosa claro" } });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar foto em Mídia" }));
    await act(async () => {
      apply("/upload-concluido.webp");
      done();
    });
    expect(read().variants[0]!.options[1]).toMatchObject({
      label: "Rosa claro",
      image: "/upload-concluido.webp",
      sold_out: true,
    });
    expect(read().media.at(-1)?.url).toBe("/nova.webp");
  });

  it("shows only the next product’s media and ignores a previous product’s delayed upload", async () => {
    let apply!: (url: string) => void;
    let done!: () => void;
    upload.mockImplementation(async (_file, callback) => {
      apply = callback;
      await new Promise<void>((resolve) => {
        done = resolve;
      });
    });
    render(<Harness />);
    const dialog = open();
    fireEvent.change(within(dialog).getByLabelText("Enviar nova imagem: Cor: Rosa"), {
      target: { files: [new File(["photo"], "nova.webp", { type: "image/webp" })] },
    });
    close();
    fireEvent.click(screen.getByRole("button", { name: "Trocar produto" }));
    await act(async () => {
      apply("/foto-do-produto-anterior.webp");
      done();
    });
    expect(read().id).toBe("produto-b");
    expect(read().variants[0]!.options[0]!.image).toBeUndefined();
    const next = open();
    expect(within(next).getAllByRole("button", { name: /Usar imagem/ })).toHaveLength(1);
    expect(within(next).getByRole("img")).toHaveAttribute("src", "/outro-produto.webp");
    expect(changes).not.toHaveBeenCalled();
  });

  it("keeps the current photo when upload fails or the chooser is dismissed", async () => {
    upload.mockRejectedValue(new Error("Falha no envio"));
    render(<Harness />);
    const dialog = open("Cor: Branco");
    fireEvent.change(within(dialog).getByLabelText("Enviar nova imagem: Cor: Branco"), {
      target: { files: [new File(["photo"], "nova.webp", { type: "image/webp" })] },
    });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Não foi possível enviar");
    close();
    expect(read().variants[0]!.options[0]!.image).toBe("/branco.webp");
    expect(changes).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });
});
