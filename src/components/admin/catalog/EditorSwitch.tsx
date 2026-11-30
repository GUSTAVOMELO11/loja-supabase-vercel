import { cn } from "@/lib/utils";

/**
 * Botão liga/desliga da edição de produtos (Editor Visual > Produtos).
 * Geometria fixa: trilho 44×24, bolinha 20 px sempre dentro do trilho; só a cor e a posição da bolinha mudam.
 * Exclusivo desta tela — não substitui o Switch global usado em outros painéis.
 */
export function EditorSwitch({ checked, onCheckedChange, label, disabled = false, className }: { checked: boolean; onCheckedChange: (v: boolean) => void; label: string; disabled?: boolean; className?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        e.preventDefault();
        onCheckedChange(!checked);
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center justify-start rounded-full p-0.5 align-middle transition-colors duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50",
        checked ? "bg-success" : "bg-muted-foreground/30",
        className,
      )}
    >
      <span aria-hidden className={cn("pointer-events-none block size-5 rounded-full bg-card shadow-sm transition-transform duration-200 ease-out", checked ? "translate-x-5" : "translate-x-0")} />
    </button>
  );
}
