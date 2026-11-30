import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Loader2, QrCode, RefreshCw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  createAdminPixTest,
  getAdminPixTestSettings,
  refreshAdminPixTest,
  saveAdminPixTestProfile,
} from "@/lib/admin-pix-tests.functions";
import { providerSpec } from "@/lib/payments/catalog";
import {
  pixTestGuidance,
  parsePixTestMoney,
  pixTestProfileSchema,
  pixTestStatusLabel,
  type PixTestAttempt,
  type PixTestProfile,
  type PixTestProvider,
  type PixTestSettings,
} from "@/lib/payments/pix-test";
import { brl, mmss } from "@/lib/format";

type Props = { storeId: string; provider: PixTestProvider; onClose: () => void };
const states = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
];
const emptyCustomer: PixTestProfile["customer"] = { name: "", email: "", document: "", phone: "" };
type TestAddress = Omit<PixTestProfile["address"], "state"> & { state: string };
const emptyAddress: TestAddress = {
  street: "",
  street_number: "",
  complement: "",
  zip_code: "",
  neighborhood: "",
  city: "",
  state: "",
  country: "BR",
};
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Não foi possível concluir a solicitação.";
const moneyText = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export function AdminPixTestDialog({ storeId, provider, onClose }: Props) {
  const load = useServerFn(getAdminPixTestSettings);
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["admin-pix-test", storeId, provider],
    queryFn: () => load({ data: { store_id: storeId, provider } }),
    staleTime: 0,
    refetchOnWindowFocus: false,
  });
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl"
        onInteractOutside={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <DialogTitle className="flex items-center gap-2">
          <QrCode size={20} />
          Testar Pix · {providerSpec(provider).name}
        </DialogTitle>
        <DialogDescription>
          Salve seus dados uma vez e gere um Pix de teste direto neste gateway.
        </DialogDescription>
        {query.isLoading ? (
          <div className="grid min-h-32 place-items-center">
            <Loader2 aria-label="Carregando dados do teste" className="animate-spin" />
          </div>
        ) : query.error || !query.data ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>Não foi possível carregar os dados de teste.</p>
            <Button variant="outline" onClick={() => void query.refetch()}>
              Tentar carregar novamente
            </Button>
          </div>
        ) : (
          <PixTestForm
            key={`${storeId}:${provider}`}
            storeId={storeId}
            provider={provider}
            settings={query.data}
            onBusy={setBusy}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PixTestForm({
  storeId,
  provider,
  settings,
  onBusy,
}: Omit<Props, "onClose"> & { settings: PixTestSettings; onBusy: (value: boolean) => void }) {
  const save = useServerFn(saveAdminPixTestProfile);
  const generate = useServerFn(createAdminPixTest);
  const refresh = useServerFn(refreshAdminPixTest);
  const [customer, setCustomer] = useState(settings.profile?.customer ?? emptyCustomer);
  const [address, setAddress] = useState<TestAddress>(settings.profile?.address ?? emptyAddress);
  const [productValue, setProductValue] = useState(
    moneyText((settings.profile?.amount_cents ?? 500) - (settings.profile?.shipping_cents ?? 0)),
  );
  const [shippingValue, setShippingValue] = useState(
    moneyText(settings.profile?.shipping_cents ?? 0),
  );
  const [savedAt, setSavedAt] = useState(settings.profile?.updated_at ?? null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"save" | "generate" | "refresh" | null>(null);
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(settings.attempts);
  const [attempt, setAttempt] = useState<PixTestAttempt | null>(settings.attempts[0] ?? null);
  const [copied, setCopied] = useState(false);
  const sending = useRef(false);
  const amountCents = parsePixTestMoney(productValue) + parsePixTestMoney(shippingValue);
  const openAttempt = attempts.find(
    (item) => item.status === "creating" || item.status === "uncertain",
  );
  const pending = attempt?.status === "creating" || attempt?.status === "uncertain";
  const production =
    providerSpec(provider).singleEnvironment || settings.environment === "production";

  function changeCustomer(key: keyof typeof customer, value: string) {
    setCustomer((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }
  function changeAddress(key: keyof typeof address, value: string) {
    setAddress((current) => ({ ...current, [key]: value }));
    setDirty(true);
  }
  function setWorking(value: typeof busy) {
    setBusy(value);
    onBusy(value !== null);
  }
  function remember(result: PixTestAttempt) {
    setAttempt(result);
    setCopied(false);
    setAttempts((current) =>
      [result, ...current.filter((item) => item.id !== result.id)].slice(0, 5),
    );
  }
  async function saveProfile() {
    if (sending.current) return;
    const parsed = pixTestProfileSchema.safeParse({
      customer,
      address,
      amount_cents: amountCents,
      shipping_cents: parsePixTestMoney(shippingValue),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Confira os dados do teste.");
      return;
    }
    sending.current = true;
    setWorking("save");
    setError("");
    try {
      const result = await save({ data: { store_id: storeId, profile: parsed.data } });
      setSavedAt(result.updated_at);
      setDirty(false);
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      sending.current = false;
      setWorking(null);
    }
  }
  async function generatePix() {
    if (sending.current || !savedAt || dirty || openAttempt) return;
    sending.current = true;
    setWorking("generate");
    setError("");
    const id = crypto.randomUUID();
    remember({
      id,
      provider,
      environment: settings.environment,
      configuration_version: settings.configuration_version,
      status: "creating",
      amount_cents: amountCents,
      shipping_cents: parsePixTestMoney(shippingValue),
      created_at: new Date().toISOString(),
      transaction_id: null,
      result: {},
    });
    try {
      remember(
        await generate({
          data: {
            store_id: storeId,
            provider,
            id,
            configuration_version: settings.configuration_version,
            profile_updated_at: savedAt,
          },
        }),
      );
    } catch (failure) {
      setError(
        `${errorText(failure)} Atualize o resultado desta tentativa antes de gerar outro Pix.`,
      );
    } finally {
      sending.current = false;
      setWorking(null);
    }
  }
  async function refreshAttempt() {
    const target = openAttempt ?? attempt;
    if (!target || sending.current) return;
    sending.current = true;
    setWorking("refresh");
    setError("");
    try {
      remember(await refresh({ data: { store_id: storeId, provider, id: target.id } }));
    } catch (failure) {
      setError(errorText(failure));
    } finally {
      sending.current = false;
      setWorking(null);
    }
  }
  const field = (
    label: string,
    value: string,
    onChange: (value: string) => void,
    options?: {
      type?: string;
      inputMode?: "numeric" | "tel" | "email" | "decimal";
      maxLength?: number;
    },
  ) => (
    <label className="block space-y-1 text-xs font-medium">
      {label}
      <input
        aria-label={label}
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={busy !== null}
        type={options?.type ?? "text"}
        inputMode={options?.inputMode}
        maxLength={options?.maxLength ?? 160}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
      />
    </label>
  );

  return (
    <div className="space-y-5">
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed">
        <p className="font-semibold">
          {production ? "Produção · cobrança real de teste" : "Ambiente configurado: teste (sandbox)"}
        </p>
        <p>
          {production
            ? "O gateway vai gerar uma cobrança no valor informado. Você não precisa pagá-la para conferir se a geração funciona."
            : "Este teste usa as credenciais salvas. Dependendo das chaves do gateway, pode criar uma cobrança real. Não é necessário pagá-la para conferir a geração."}
        </p>
      </div>
      <fieldset disabled={busy !== null} className="space-y-3">
        <legend className="mb-2 text-sm font-semibold">Dados para o teste</legend>
        <p className="text-xs text-muted-foreground">
          Use seus próprios dados ou dados de alguém que autorizou o teste. Eles ficam salvos para
          os próximos testes desta loja.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {field("Nome completo", customer.name, (value) => changeCustomer("name", value))}
          {field("E-mail", customer.email, (value) => changeCustomer("email", value), {
            type: "email",
          })}
          {field("CPF/CNPJ", customer.document, (value) => changeCustomer("document", value), {
            inputMode: "numeric",
            maxLength: 18,
          })}
          {field("Telefone com DDD", customer.phone, (value) => changeCustomer("phone", value), {
            inputMode: "tel",
            maxLength: 20,
          })}
        </div>
        <details className="rounded-md border border-border p-3" open={!settings.profile}>
          <summary className="cursor-pointer text-sm font-medium">Endereço usado no teste</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {field("CEP", address.zip_code, (value) => changeAddress("zip_code", value), {
              inputMode: "numeric",
              maxLength: 9,
            })}
            {field("Rua ou avenida", address.street, (value) => changeAddress("street", value))}
            {field(
              "Número",
              address.street_number,
              (value) => changeAddress("street_number", value),
              { maxLength: 20 },
            )}
            {field("Complemento (opcional)", address.complement, (value) =>
              changeAddress("complement", value),
            )}
            {field("Bairro", address.neighborhood, (value) => changeAddress("neighborhood", value))}
            {field("Cidade", address.city, (value) => changeAddress("city", value))}
            <label className="block space-y-1 text-xs font-medium">
              Estado
              <select
                aria-label="Estado"
                value={address.state}
                onChange={(event) => changeAddress("state", event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-normal"
              >
                <option value="">Selecione o estado</option>
                {states.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
        <div className="grid gap-3 sm:grid-cols-2">
          {field(
            "Valor do produto (R$)",
            productValue,
            (value) => {
              setProductValue(value);
              setDirty(true);
            },
            { inputMode: "decimal", maxLength: 12 },
          )}
          {field(
            "Frete (R$)",
            shippingValue,
            (value) => {
              setShippingValue(value);
              setDirty(true);
            },
            { inputMode: "decimal", maxLength: 12 },
          )}
        </div>
        <p className="text-sm">
          Total do Pix de teste:{" "}
          <strong>
            {Number.isFinite(amountCents) ? brl(amountCents / 100) : "Confira os valores"}
          </strong>
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={busy !== null}
            onClick={() => void saveProfile()}
          >
            {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            Salvar dados do teste
          </Button>
          {savedAt && !dirty && (
            <span role="status" className="flex items-center gap-1 text-xs text-emerald-700">
              <Check size={14} />
              Dados salvos
            </span>
          )}
        </div>
      </fieldset>
      {error && (
        <p
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={busy !== null || !savedAt || dirty || !!openAttempt}
          onClick={(event) => {
            if (event.detail < 2) void generatePix();
          }}
        >
          {busy === "generate" ? (
            <Loader2 size={16} className="animate-spin" />
          ) : (
            <QrCode size={16} />
          )}
          {attempt ? "Gerar outro Pix de teste" : "Gerar Pix de teste"}
        </Button>
        {(attempt || openAttempt) && (
          <Button variant="outline" disabled={busy !== null} onClick={() => void refreshAttempt()}>
            {busy === "refresh" ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <RefreshCw size={15} />
            )}
            Atualizar resultado
          </Button>
        )}
        {dirty && (
          <p className="w-full text-xs text-muted-foreground">
            Salve as alterações para usar esses dados no próximo teste.
          </p>
        )}
      </div>
      {openAttempt && attempt?.id !== openAttempt.id && (
        <p role="status" className="text-xs text-muted-foreground">
          Há uma tentativa em verificação. Atualize o resultado para consultá-la.
        </p>
      )}
      {attempt && (
        <div
          className={`space-y-3 rounded-lg border p-4 ${attempt.status === "refused" ? "border-destructive/30" : "border-border"}`}
          aria-live="polite"
        >
          <div className="flex flex-wrap justify-between gap-2">
            <h3 className="font-semibold">{pixTestStatusLabel[attempt.status]}</h3>
            <span className="text-sm font-semibold">{brl(attempt.amount_cents / 100)}</span>
          </div>
          <p className="text-sm">{pixTestGuidance(attempt)}</p>
          {attempt.result.error && (
            <p className="text-xs text-muted-foreground">{attempt.result.error}</p>
          )}
          <dl className="space-y-1 break-all text-xs text-muted-foreground">
            <div>
              <dt className="inline font-medium">Gateway: </dt>
              <dd className="inline">{providerSpec(attempt.provider).name}</dd>
            </div>
            <div>
              <dt className="inline font-medium">Referência: </dt>
              <dd className="inline">TESTE-PIX-{attempt.id}</dd>
            </div>
            {attempt.transaction_id && (
              <div>
                <dt className="inline font-medium">Transação: </dt>
                <dd className="inline">{attempt.transaction_id}</dd>
              </div>
            )}
          </dl>
          {attempt.result.diagnostic && (
            <div className="space-y-1 rounded-md bg-muted/60 p-3 text-xs">
              <p className="font-semibold">
                {attempt.result.diagnostic.http_status
                  ? `Retorno do gateway · HTTP ${attempt.result.diagnostic.http_status}`
                  : attempt.status === "refused"
                    ? "Validação antes do envio"
                    : "Diagnóstico da tentativa"}
              </p>
              <p className="whitespace-pre-wrap break-words">{attempt.result.diagnostic.message}</p>
              {attempt.result.diagnostic.fields.length > 0 && (
                <p>Campos apontados: {attempt.result.diagnostic.fields.join(", ")}</p>
              )}
            </div>
          )}
          {attempt.status === "generated" && (
            <PixTestCode
              attempt={attempt}
              copied={copied}
              onCopy={async () => {
                if (!attempt.result.copy_paste) return;
                try {
                  await navigator.clipboard.writeText(attempt.result.copy_paste);
                  setCopied(true);
                } catch {
                  setError("Não foi possível copiar. Selecione o código no campo abaixo.");
                }
              }}
            />
          )}
          {pending && (
            <p className="text-xs text-muted-foreground">
              Atualizar o resultado consulta esta mesma tentativa.
            </p>
          )}
        </div>
      )}
      {attempts.length > 0 && (
        <details className="border-t border-border pt-3">
          <summary className="cursor-pointer text-sm font-medium">
            Últimos testes neste gateway
          </summary>
          <ul className="mt-2 space-y-1">
            {attempts.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => {
                    setAttempt(item);
                    setCopied(false);
                  }}
                  className="flex w-full flex-wrap justify-between gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-muted"
                >
                  <span>
                    {new Date(item.created_at).toLocaleString("pt-BR")} ·{" "}
                    {brl(item.amount_cents / 100)}
                  </span>
                  <span>{pixTestStatusLabel[item.status]}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function PixTestCode({
  attempt,
  copied,
  onCopy,
}: {
  attempt: PixTestAttempt;
  copied: boolean;
  onCopy: () => Promise<void>;
}) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [attempt.id]);
  const expires = attempt.result.expires_at ? Date.parse(attempt.result.expires_at) : NaN;
  const remaining = Number.isFinite(expires)
    ? Math.max(0, Math.floor((expires - now) / 1000))
    : null;
  if (remaining === 0)
    return (
      <p className="text-sm text-muted-foreground">
        O prazo deste código terminou. Atualize o resultado ou gere outro Pix de teste.
      </p>
    );
  return (
    <div className="space-y-3 border-t border-border pt-3">
      {remaining !== null && (
        <p className="text-center text-sm font-semibold">Tempo restante: {mmss(remaining)}</p>
      )}
      {attempt.result.qr_code && (
        <img
          src={attempt.result.qr_code}
          width={224}
          height={224}
          alt={`QR Code do Pix de teste da ${providerSpec(attempt.provider).name}`}
          className="mx-auto rounded-md bg-white p-2"
        />
      )}
      {attempt.result.copy_paste && (
        <>
          <label className="block text-xs font-medium">
            Pix copia e cola
            <textarea
              readOnly
              value={attempt.result.copy_paste}
              aria-label="Pix copia e cola do teste"
              className="mt-1 h-20 w-full resize-none rounded-md border border-input bg-background p-2 text-xs font-normal"
            />
          </label>
          <Button variant="outline" size="sm" onClick={() => void onCopy()}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Código copiado" : "Copiar código Pix"}
          </Button>
        </>
      )}
    </div>
  );
}
