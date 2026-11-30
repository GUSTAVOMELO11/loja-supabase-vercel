import { useRef, useState } from "react";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { brl } from "@/lib/format";
import type { Installment } from "@/lib/payment-methods";
import "./installment-select.css";

/** Presentation only: each value is the existing plan's installment count. */
export function InstallmentSelect({ id, plan, value, onChange, disabled = false }: {
  id: string; plan: Installment[]; value: number; onChange: (value: number) => void; disabled?: boolean;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement>();
  const selected = plan.find(p => p.n === value);
  const description = (p: Installment) => `${p.n}x de ${brl(p.installmentCents / 100)}${p.free ? " sem juros" : " com juros"}`;

  return <Select.Root value={String(value)} onValueChange={v => onChange(Number(v))} disabled={disabled}
    onOpenChange={open => { if (open) setContainer(trigger.current?.closest<HTMLElement>(".nc-checkout") ?? undefined); }}>
    <Select.Trigger ref={trigger} id={id} className="nc-installment-trigger" aria-label="Parcelas">
      <Select.Value>{selected ? description(selected) : "Selecione as parcelas"}</Select.Value>
      <Select.Icon asChild><ChevronDown size={17} aria-hidden /></Select.Icon>
    </Select.Trigger>
    <Select.Portal container={container}>
      <Select.Content position="popper" align="start" sideOffset={5} collisionPadding={12} className="nc-installment-menu">
        <Select.ScrollUpButton className="nc-installment-scroll"><ChevronUp size={15} aria-hidden /></Select.ScrollUpButton>
        <Select.Viewport className="nc-installment-viewport">
          {plan.map(p => <Select.Item key={p.n} value={String(p.n)} textValue={description(p)} className="nc-installment-option">
            <Select.ItemText>
              <span className="nc-installment-amount">{p.n === 1 && p.free ? "À vista" : `${p.n}x de ${brl(p.installmentCents / 100)}`}</span>
              <span className="nc-installment-total">Total: {brl(p.totalCents / 100)}</span>
              <span className="sr-only">{p.free ? " sem juros" : " com juros"}</span>
            </Select.ItemText>
            <Select.ItemIndicator className="nc-installment-check"><Check size={13} aria-hidden /></Select.ItemIndicator>
          </Select.Item>)}
        </Select.Viewport>
        <Select.ScrollDownButton className="nc-installment-scroll"><ChevronDown size={15} aria-hidden /></Select.ScrollDownButton>
      </Select.Content>
    </Select.Portal>
  </Select.Root>;
}
