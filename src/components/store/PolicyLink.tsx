import { useRef, useState, type AnchorHTMLAttributes } from "react";
import { X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { StoreTypography } from "@/components/sn/StoreTypography";
import { policyPopupPage } from "@/lib/policy-links";
import { storePaletteVars } from "@/lib/store-palette";
import type { StoreSettings } from "@/lib/product-types";
import { StorePageContent } from "./StorePageContent";

export function PolicyLink({
  store,
  pageId,
  href,
  onClick,
  includeCustomPages = false,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  store: StoreSettings;
  pageId?: string | undefined;
  href: string;
  includeCustomPages?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLAnchorElement>(null);
  const page = policyPopupPage({ page: pageId, href, newTab: props.target === "_blank", includeCustomPages }, store);
  return (
    <>
      <a
        {...props}
        href={href}
        ref={anchor}
        aria-haspopup={page ? "dialog" : props["aria-haspopup"]}
        aria-expanded={page ? open : props["aria-expanded"]}
        onClick={(event) => {
          if (
            page &&
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault();
            setOpen(true);
          } else onClick?.(event);
        }}
      />
      {page && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent
            data-store-typography
            data-store-palette={store.home?.palette_version}
            style={storePaletteVars(store)}
            aria-describedby={undefined}
            className="flex max-h-[85dvh] w-[calc(100vw-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-xl bg-card p-0 text-foreground [&>button]:hidden"
            onEscapeKeyDown={(event) => event.stopPropagation()}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              anchor.current?.focus();
            }}
          >
            <StoreTypography
              typography={store.home?.typography}
              checkout={store.home?.new_checkout}
            />
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-5 py-4">
              <DialogTitle className="text-lg font-semibold leading-snug">
                {page.title || page.name}
              </DialogTitle>
              <DialogClose asChild>
                <button
                  type="button"
                  aria-label={page.kind === "policy" ? "Fechar política" : "Fechar página"}
                  className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <X size={20} />
                </button>
              </DialogClose>
            </div>
            <div className="min-h-0 overflow-y-auto p-2">
              <StorePageContent page={page} store={store} hideTitle />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
