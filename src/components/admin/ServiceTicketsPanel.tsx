import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronLeft, ChevronRight, Download, Loader2, RefreshCw } from "lucide-react";
import {
  getServiceAttachment,
  getServiceTicket,
  getServiceTickets,
  updateServiceTicket,
} from "@/lib/service-tickets.functions";
import { ATTACHMENT_LABELS, TICKET_STATUSES, WARRANTY_LABELS } from "@/lib/service-tickets";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
const date = (v: string) => new Date(v).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" });
function Status({ value }: { value: keyof typeof TICKET_STATUSES }) {
  return (
    <span className="inline-flex rounded-full border border-border px-2 py-1 text-xs font-semibold">
      {TICKET_STATUSES[value]}
    </span>
  );
}
export function ServiceTicketsPanel({ storeId }: { storeId: string }) {
  const [page, setPage] = useState(0),
    [selected, setSelected] = useState(""),
    [busy, setBusy] = useState(false),
    [actionError, setActionError] = useState("");
  const cache = useQueryClient();
  const list = useServerFn(getServiceTickets),
    detail = useServerFn(getServiceTicket),
    change = useServerFn(updateServiceTicket),
    download = useServerFn(getServiceAttachment);
  const { data, error, isFetching, refetch } = useQuery({
    queryKey: ["service-tickets", storeId, page],
    queryFn: () => list({ data: { store_id: storeId, page } }),
  });
  const ticket = useQuery({
    queryKey: ["service-ticket", storeId, selected],
    enabled: !!selected,
    queryFn: () => detail({ data: { store_id: storeId, id: selected } }),
  });
  async function setStatus(status: keyof typeof TICKET_STATUSES) {
    if (!selected || busy) return;
    setBusy(true);
    setActionError("");
    try {
      await change({ data: { store_id: storeId, id: selected, status } });
      await Promise.all([
        cache.invalidateQueries({ queryKey: ["service-tickets", storeId] }),
        cache.invalidateQueries({ queryKey: ["service-ticket", storeId, selected] }),
      ]);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally {
      setBusy(false);
    }
  }
  async function attachment(kind: "invoice" | "serial" | "problem") {
    if (!selected || busy) return;
    setBusy(true);
    setActionError("");
    try {
      const result = await download({ data: { store_id: storeId, id: selected, kind } });
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Não foi possível abrir o anexo.");
    } finally {
      setBusy(false);
    }
  }
  const current = ticket.data;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Assistência técnica</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Chamados recebidos pela loja selecionada. Os dados e anexos são privados.
          </p>
        </div>
        <Button variant="outline" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw size={16} />
          Atualizar
        </Button>
      </div>
      {error && (
        <p role="alert" className="rounded-lg border border-destructive p-4 text-sm">
          {error.message}
        </p>
      )}
      {isFetching && !data && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Loader2 size={18} className="animate-spin" />
          Carregando chamados…
        </p>
      )}
      {data && (
        <>
          {!data.items.length ? (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
              Nenhum chamado recebido nesta página.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-border bg-card">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-border">
                  <tr>
                    {["Protocolo e data", "Cliente", "Assunto", "Situação", ""].map((label, i) => (
                      <th key={i} className="p-4 font-semibold">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((row) => (
                    <tr key={row.id} className="border-b border-border last:border-0">
                      <td className="p-4">
                        <strong className="text-xs">{row.protocol}</strong>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {date(row.created_at)}
                        </span>
                      </td>
                      <td className="p-4">{row.name}</td>
                      <td className="max-w-56 break-words p-4">{row.subject}</td>
                      <td className="p-4">
                        <Status value={row.status} />
                      </td>
                      <td className="p-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelected(row.id);
                            setActionError("");
                          }}
                        >
                          Analisar
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="flex items-center justify-end gap-3">
            <Button
              size="sm"
              variant="outline"
              disabled={page === 0 || isFetching}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft size={16} />
              Anterior
            </Button>
            <span className="text-xs">Página {page + 1}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={!data.has_more || isFetching}
              onClick={() => setPage((p) => p + 1)}
            >
              Próxima
              <ChevronRight size={16} />
            </Button>
          </div>
        </>
      )}
      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected("");
            setActionError("");
          }
        }}
      >
        <DialogContent className="admin-premium max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Chamado {current?.protocol ?? ""}</DialogTitle>
          </DialogHeader>
          {ticket.isFetching && !current && <p role="status">Carregando…</p>}
          {ticket.error && <p role="alert">{ticket.error.message}</p>}
          {current && (
            <div className="space-y-5 text-sm">
              <p className="text-xs text-muted-foreground">
                Recebido em {date(current.created_at)}
              </p>
              <label className="grid gap-2">
                <span className="font-semibold">Situação do chamado</span>
                <Select
                  value={current.status}
                  onValueChange={(v) => void setStatus(v as keyof typeof TICKET_STATUSES)}
                  disabled={busy}
                >
                  <SelectTrigger aria-label="Situação do chamado">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="admin-premium">
                    {Object.entries(TICKET_STATUSES).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <dl className="grid gap-4 sm:grid-cols-2">
                {[
                  ["Nome", current.payload.name],
                  ["CPF", current.payload.cpf],
                  ["E-mail", current.payload.email],
                  ["Telefone", current.payload.phone],
                  ["CEP", current.payload.cep],
                  ["Endereço", current.payload.address],
                  ["Cidade / Estado", `${current.payload.city} / ${current.payload.state}`],
                  ["Data da compra", current.payload.purchase_date.split("-").reverse().join("/")],
                  ["Linha", current.payload.product_line],
                  ["Garantia", WARRANTY_LABELS[current.payload.warranty]],
                  ["Assunto", current.payload.subject],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 break-words font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="border-t border-border pt-4">
                <h3 className="font-semibold">Mensagem</h3>
                <p className="mt-2 whitespace-pre-wrap break-words">{current.payload.message}</p>
              </div>
              <div className="space-y-3 border-t border-border pt-4">
                <h3 className="font-semibold">Anexos</h3>
                {current.attachments.map((file) => (
                  <div
                    key={file.kind}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{ATTACHMENT_LABELS[file.kind]}</p>
                      <p className="mt-1 break-words text-xs text-muted-foreground">
                        {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void attachment(file.kind)}
                    >
                      <Download size={15} />
                      Abrir
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {actionError && (
            <p role="alert" className="text-sm text-destructive">
              {actionError}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
