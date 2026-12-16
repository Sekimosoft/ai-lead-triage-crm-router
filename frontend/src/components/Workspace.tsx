"use client";
import {useLocale} from "@/lib/locale-context";
import {useCopy} from "@/lib/workspace-ja";
import {
  useState,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import {
  storage,
  empty,
  samples,
  stages,
  priorities,
  metrics,
  summary,
  report,
  csv,
  log,
  type Store,
  type Customer,
  type Lead,
  type Stage,
} from "@/lib/crm";
import type { AnalyzeResponse } from "@/types";
import "./crm.css";

const tabs = [
  "Overview",
  "AI Lead Triage",
  "Leads",
  "Companies",
  "Pipeline",
  "Activities",
  "Reports",
] as const;
type Tab = (typeof tabs)[number];
const money = (values: Record<string, number>) =>
  Object.entries(values)
    .map(
      ([c, v]) =>
        c + " " + v.toLocaleString("en-US", { maximumFractionDigits: 2 }),
    )
    .join(" · ") || "—";
function download(name: string, content: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: name.endsWith("csv")
        ? "text/csv;charset=utf-8"
        : "application/json",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
function options(tr:(v:string)=>string,values: readonly string[]) {
  return values.map((v) => (
    <option key={v} value={v}>
      {tr(v)}
    </option>
  ));
}
function CompanyFields({
  customer,
  name,
}: {
  customer?: Customer;
  name?: string;
}) {
  const tr=useCopy();
  return (
    <>
      <label>
        {tr("Company name")} <input
          name="company_name"
          defaultValue={customer?.company_name ?? name}
          required
          maxLength={120}
          pattern=".*\S.*"
        />
      </label>
      <label>
        {tr("Contact name")} <input
          name="contact_name"
          defaultValue={customer?.contact_name}
          maxLength={100}
        />
      </label>
      <label>
        {tr("Email")} <input
          type="email"
          name="email"
          defaultValue={customer?.email}
          placeholder="name@example.com"
          maxLength={200}
        />
      </label>
      <label>
        {tr("Country / Region code")} <input
          name="country_code"
          placeholder="US"
          pattern="[A-Za-z]{2}"
          title={tr("Two letters, e.g. GB")}
          maxLength={2}
          defaultValue={customer?.country_code}
          required
        />
      </label>
    </>
  );
}
const initial = {
  search: "",
  status: "",
  priority: "",
  country: "",
  order: "Recently updated",
};
export function Workspace({
  children,
  response,
  reset,
}: {
  children: ReactNode;
  response: AnalyzeResponse | null;
  reset: () => void;
}) {
  const tr=useCopy();
  const {locale}=useLocale();
  const [db, setDb] = useState<Store>();
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("Overview");
  const [filter, setFilter] = useState(initial);
  const [selected, setSelected] = useState("");
  const [mode, setMode] = useState<"company" | "lead" | "review" | null>(null);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    storage()
      .then(setDb)
      .catch(() =>
        setError(
          "Browser storage unavailable. Enable IndexedDB to use the CRM.",
        ),
      );
  }, []);
  useEffect(() => {
    if (mode) dialog.current?.showModal();
  }, [mode]);
  const data = db ?? empty();
  const company = (id: string) =>
    data.customers.find((c) => c.customer_id === id);
  // Display only seeded content in translation. Never rewrite input, storage or exports.
  const sampleIds = new Set(data.activities.filter(a => a.activity_type === "Sample loaded").map(a => a.lead_id));
  const sampleTitles: Record<string,string> = {
    "Sales dashboard":"営業ダッシュボード","Invoice extraction":"請求書の抽出",
    "CRM migration":"CRM移行","Partner portal":"提携先ポータル","Inventory sync":"在庫同期",
    "Booking system":"予約システム","Lead routing":"見込み客の振り分け",
  };
  function titleOf(lead?:Lead) {
    if (!lead) return "";
    return locale === "ja" && sampleIds.has(lead.lead_id) && Object.prototype.hasOwnProperty.call(sampleTitles, lead.project_type)
      ? sampleTitles[lead.project_type] : lead.project_type;
  }
  function summaryOf(lead:Lead){
    const name = company(lead.customer_id)?.company_name;
    return locale === "ja" && sampleIds.has(lead.lead_id) && name && lead.project_summary === "Fictional project for " + name
      ? name + "の架空の開発案件です。" : lead.project_summary;
  }
  const current = data.leads.find((l) => l.lead_id === selected);
  const draft = mode === "review" ? response?.result : null;
  const active = tab === "Overview" ? initial : filter;
  const rows = data.leads
    .filter((l) => {
      const c = company(l.customer_id);
      return (
        (!active.status || l.status === active.status) &&
        (!active.priority || l.priority === active.priority) &&
        (!active.country || c?.country_code === active.country) &&
        [
          c?.company_name,
          c?.email,
          c?.contact_name,
          l.project_type,
          l.project_summary,
          titleOf(l), summaryOf(l),
          l.assigned_to,
        ]
          .join(" ")
          .toLowerCase()
          .includes(active.search.trim().toLowerCase())
      );
    })
    .sort((a, b) => {
      switch (active.order) {
        case "Company":
          return (company(a.customer_id)?.company_name ?? "").localeCompare(
            company(b.customer_id)?.company_name ?? "",
          );
        case "Priority":
          return (
            priorities.indexOf(a.priority) - priorities.indexOf(b.priority)
          );
        case "Next follow-up":
          return (a.next_follow_up || "9999").localeCompare(
            b.next_follow_up || "9999",
          );
        case "Value by currency":
          return (
            a.currency.localeCompare(b.currency) ||
            b.estimated_value - a.estimated_value
          );
        default:
          return b.updated_at.localeCompare(a.updated_at);
      }
    });
  function go(page: Tab, id = "") {
    setTab(page);
    setSelected(id);
    window.scrollTo(0, 0);
  }
  function open(kind: NonNullable<typeof mode>, id = "") {
    setLink(id);
    setMode(kind);
  }
  async function save(change: Partial<Store>, done?: () => void) {
    if (!db || busy) return;
    setBusy(true);
    try {
      setDb(await storage({ ...db, ...change, revision: db.revision }));
      setError("");
      setMode(null);
      done?.();
    } catch {
      setError(
        "Could not save. Reload to check storage and changes from other tabs.",
      );
    } finally {
      setBusy(false);
    }
  }
  function saveLead(
    l: Lead,
    kind: string,
    note: string,
    customers = data.customers,
  ) {
    save(
      {
        customers,
        leads: [l, ...data.leads.filter((x) => x.lead_id !== l.lead_id)],
        activities: [log(l.lead_id, kind, note), ...data.activities],
      },
      () => go("Leads", l.lead_id),
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const field = (k: string) => String(form.get(k) ?? "").trim();
    const now = new Date().toISOString();
    let customer_id = link,
      customers = data.customers;
    if (mode === "company" || !link) {
      customer_id = link || crypto.randomUUID();
      const c: Customer = {
        customer_id,
        company_name: field("company_name"),
        country_code: field("country_code").toUpperCase(),
        contact_name: field("contact_name"),
        email: field("email"),
        created_at: company(link)?.created_at ?? now,
        updated_at: now,
      };
      customers = [
        c,
        ...customers.filter((x) => x.customer_id !== customer_id),
      ];
      if (mode === "company") {
        save({ customers });
        return;
      }
    }
    const l: Lead = {
      customer_id,
      lead_id: current?.lead_id ?? crypto.randomUUID(),
      project_type: field("project_type"),
      project_summary: field("project_summary"),
      status: field("status") as Stage,
      priority: field("priority") as Lead["priority"],
      estimated_value: Number(field("estimated_value")),
      currency: field("currency").toUpperCase(),
      assigned_to: field("assigned_to"),
      next_follow_up: field("next_follow_up"),
      created_at: current?.created_at ?? now,
      updated_at: now,
    };
    saveLead(
      l,
      current ? "Lead edited" : draft ? "Triage reviewed" : "Lead created",
      current && current.status !== l.status
        ? current.status + " → " + l.status
        : l.status,
      customers,
    );
  }
  const kpis = (
    <>
      <div className="metrics">
        {Object.entries(metrics(rows)).map(([key, value]) => (
          <div key={key}>
            <small>{tr(key)}</small>
            <strong>{typeof value === "object" ? money(value) : value}</strong>
          </div>
        ))}
      </div>
      <small>
        {tr("Open value by currency · High includes urgent · Conversion = won / total leads")} </small>
    </>
  );
  const pipeline = (
    <section>
      <h3>{tr("Pipeline Summary")}</h3>
      {summary(rows).map((s) => (
        <button
          className="stage"
          key={s.status}
          onClick={() => {
            setFilter({ ...active, status: s.status });
            go("Leads");
          }}
        >
          <span>{tr(s.status)}</span>
          <span className="track">
            <i style={{ width: (100 * s.count) / (rows.length || 1) + "%" }} />
          </span>
          <b>{s.count}</b>
          <span>{money(s.values)}</span>
        </button>
      ))}
    </section>
  );
  const exports = (
    <div className="tools">
      <button
        disabled={!rows.length}
        onClick={() => download("leads.csv", csv(report(data, rows).leads))}
      >
        {tr("Export CSV (")}{rows.length})
      </button>
      <button
        onClick={() =>
          download("pipeline.json", JSON.stringify(report(data, rows), null, 2))
        }
      >
        {tr("Export JSON")} </button>
      <button
        disabled={!data.leads.length}
        onClick={() =>
          download("all-leads.csv", csv(report(data, data.leads).leads))
        }
      >
        {tr("All leads CSV (")}{data.leads.length})
      </button>
    </div>
  );
  function history(id?: string) {
    const events = data.activities.filter((a) => !id || a.lead_id === id);
    return events.length ? (
      events.map((a) => (
        <article key={a.activity_id}>
          <small>
            {new Date(a.created_at).toLocaleString(locale === "ja" ? "ja-JP" : "en-US")} · {tr(a.activity_type)}
          </small>
          <p>{["Status changed","Sample loaded","Lead edited","Lead created","Triage reviewed"].includes(a.activity_type) ? a.note.split(" → ").map(tr).join(" → ") : a.note}</p>
          {!id && (
            <button onClick={() => go("Leads", a.lead_id)}>
              {titleOf(data.leads.find((l) => l.lead_id === a.lead_id))}
            </button>
          )}
        </article>
      ))
    ) : (
      <p>{tr("No activities yet.")}</p>
    );
  }
  return (
    <div className="crm">
      <nav aria-label={tr("Workspace")}>
        {tabs.map((t) => (
          <button
            key={t}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => go(t)}
          >
            {tr(t)}
          </button>
        ))}
      </nav>
      <div className="notice">
        {tr("Mock Provider · Synthetic Data · Browser-local Storage")} <br />
        <small>
          {tr("Use fictional data only. Analysis sends inquiry text to the demo API. IndexedDB is shared within this browser profile only. No server database or cross-device sync.")} </small>
      </div>
      {error && <p role="alert">{tr(error)}</p>}
      <div hidden={tab !== "AI Lead Triage"}>
        {children}
        {response?.success && response.result && (
          <button
            className="primary"
            disabled={!db}
            onClick={() => open("review")}
          >
            {tr("Review & Create Lead")} </button>
        )}
      </div>
      {!db && !error && <p>{tr("Opening workspace…")}</p>}
      {db && tab !== "AI Lead Triage" && (
        <fieldset disabled={busy}>
          <div className="tools">
            <h2>{current ? titleOf(current) : tr(tab)}</h2>
            {!current && ["Leads", "Overview", "Pipeline"].includes(tab) && (
              <button className="primary" onClick={() => open("lead")}>
                {tr("Create Lead")} </button>
            )}
            {tab === "Companies" && (
              <button className="primary" onClick={() => open("company")}>
                {tr("Create Company")} </button>
            )}
          </div>
          {tab === "Overview" && (
            <>
              <section className="start">
                <h3>{tr("Try it in 3 steps")}</h3>
                <p>
                  {tr("1. Analyze a sample inquiry. 2. Review and save a lead. 3. Qualify it and export your pipeline.")} </p>
                <button
                  className="primary"
                  onClick={() => go("AI Lead Triage")}
                >
                  {tr("Analyze Inquiry →")} </button>
              </section>
              {kpis}
              {pipeline}
            </>
          )}
          {!current && ["Leads", "Pipeline", "Reports"].includes(tab) && (
            <>
              <div className="tools filters">
                <label>
                  {tr("Search")} <input
                    type="search"
                    value={filter.search}
                    placeholder={tr("Company, lead, owner…")}
                    onChange={(e) =>
                      setFilter({ ...filter, search: e.target.value })
                    }
                  />
                </label>
                {(["status", "priority", "country", "order"] as const).map(
                  (key, i) => (
                    <label key={key}>
                      {tr(["Status", "Priority", "Country / Region", "Sort by"][i])}
                      <select
                        value={filter[key]}
                        onChange={(e) =>
                          setFilter({ ...filter, [key]: e.target.value })
                        }
                      >
                        {key !== "order" && <option value="">{tr("All")}</option>}
                        {options(tr,
                          [
                            stages,
                            priorities,
                            Array.from(
                              new Set(
                                data.customers.map((c) => c.country_code),
                              ),
                            ).sort(),
                            [
                              initial.order,
                              "Company",
                              "Priority",
                              "Next follow-up",
                              "Value by currency",
                            ],
                          ][i],
                        )}
                      </select>
                    </label>
                  ),
                )}
                <button onClick={() => setFilter(initial)}>
                  {tr("Clear filters")} </button>
              </div>
              <p>
                {rows.length} {tr("of")} {data.leads.length} {tr("leads")} </p>
              {tab !== "Leads" && (
                <>
                  {kpis}
                  {pipeline}
                </>
              )}
              {exports}
              {!rows.length && (
                <p>{tr("No leads to show. Clear filters or create a lead.")}</p>
              )}
              {tab !== "Reports" &&
                rows.map((l) => (
                  <button
                    className="leadRow"
                    key={l.lead_id}
                    onClick={() => go("Leads", l.lead_id)}
                  >
                    <span>
                      <b>{titleOf(l)}</b>
                      <small>
                        {company(l.customer_id)?.company_name} ·{" "}
                        {company(l.customer_id)?.country_code}
                      </small>
                    </span>
                    <span>
                      {l.assigned_to || tr("Unassigned")}
                      <small>{l.next_follow_up || tr("No date")}</small>
                    </span>
                    <span>{money({ [l.currency]: l.estimated_value })}</span>
                    <span
                      className={
                        ["high", "urgent"].includes(l.priority) ? "hot" : ""
                      }
                    >
                      {tr(l.priority)}
                    </span>
                    <b>{tr(l.status)}</b>
                  </button>
                ))}
            </>
          )}
          {current && (
            <>
              <div className="tools">
                <button onClick={() => go("Leads")}>{tr("← Leads")}</button>
                <button onClick={() => open("lead", current.customer_id)}>
                  {tr("Edit Lead")} </button>
                <button
                  className="warn"
                  onClick={() => {
                    if (confirm(tr("Delete this lead and its activity history?")))
                      save(
                        {
                          leads: data.leads.filter((l) => l !== current),
                          activities: data.activities.filter(
                            (a) => a.lead_id !== selected,
                          ),
                        },
                        () => go("Leads"),
                      );
                  }}
                >
                  {tr("Delete Lead")} </button>
              </div>
              <section>
                <h3>
                  {company(current.customer_id)?.company_name} ·{" "}
                  {tr(current.status)}
                </h3>
                <p>
                  {company(current.customer_id)?.contact_name}{" "}
                  {company(current.customer_id)?.email} ·{" "}
                  {company(current.customer_id)?.country_code}
                </p>
                <p>{summaryOf(current)}</p>
                <p>
                  {money({ [current.currency]: current.estimated_value })} ·{" "}
                  {tr(current.priority)} {tr("priority ·")}{" "}
                  {current.assigned_to || tr("Unassigned")} {tr("· Follow-up")}{" "}
                  {current.next_follow_up || tr("unscheduled")}
                </p>
                <form
                  key={current.status}
                  className="tools"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const status = new FormData(e.currentTarget).get(
                      "stage",
                    ) as Stage;
                    if (status !== current.status)
                      saveLead(
                        {
                          ...current,
                          status,
                          updated_at: new Date().toISOString(),
                        },
                        "Status changed",
                        current.status + " → " + status,
                      );
                  }}
                >
                  <label>
                    {tr("Status")} <select name="stage" defaultValue={current.status}>
                      {options(tr,stages)}
                    </select>
                  </label>
                  <button>{tr("Update Status")}</button>
                </form>
              </section>
              <h3>{tr("Activity history")}</h3>
              <form
                className="tools"
                key={current.updated_at}
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget),
                    note = String(f.get("note")).trim();
                  if (note)
                    saveLead(
                      {
                        ...current,
                        next_follow_up: String(f.get("follow")),
                        updated_at: new Date().toISOString(),
                      },
                      String(f.get("kind")),
                      note,
                    );
                }}
              >
                <label>
                  {tr("Activity type")} <select name="kind">
                    {options(tr,["Note", "Call", "Meeting", "Email"])}
                  </select>
                </label>
                <label>
                  {tr("Note")} <input
                    name="note"
                    required
                    pattern=".*\S.*"
                    maxLength={1500}
                  />
                </label>
                <label>
                  {tr("Next follow-up")} <input
                    name="follow"
                    type="date"
                    defaultValue={current.next_follow_up}
                  />
                </label>
                <button>{tr("Add Activity")}</button>
              </form>
              {history(selected)}
            </>
          )}
          {tab === "Activities" && history()}
          {tab === "Companies" && (
            <>
              {!data.customers.length && <p>{tr("No companies yet.")}</p>}
              {data.customers.map((c) => {
                const linked = data.leads.filter(
                  (l) => l.customer_id === c.customer_id,
                );
                return (
                  <article key={c.customer_id}>
                    <h3>
                      {c.company_name} · {c.country_code}
                    </h3>
                    <p>
                      {c.contact_name} {c.email}
                    </p>
                    <div className="tools">
                      <button onClick={() => open("company", c.customer_id)}>
                        {tr("Edit Company")} </button>
                      <button
                        disabled={!!linked.length}
                        className="warn"
                        onClick={() => {
                          if (confirm(tr("Delete this company?")))
                            save({
                              customers: data.customers.filter((x) => x !== c),
                            });
                        }}
                      >
                        {tr("Delete Company")} </button>
                      {linked.map((l) => (
                        <button
                          key={l.lead_id}
                          onClick={() => go("Leads", l.lead_id)}
                        >
                          {titleOf(l)} →
                        </button>
                      ))}
                    </div>
                    {!!linked.length && (
                      <small>
                        {tr("Reassign or remove linked leads before deleting.")} </small>
                    )}
                  </article>
                );
              })}
            </>
          )}
          {tab === "Overview" && (
            <div className="tools">
              {[true, false].map((sample) => (
                <button
                  key={String(sample)}
                  onClick={() => {
                    if (
                      confirm(
                        tr(sample
                          ? "Replace this browser’s CRM data with fictional samples?"
                          : "Clear this browser’s CRM data and inquiry?"),
                      )
                    )
                      save(sample ? samples() : empty(), () => {
                        reset();
                        setFilter(initial);
                      });
                  }}
                >
                  {tr(sample ? "Load Sample Data" : "Reset Demo")}
                </button>
              ))}
            </div>
          )}
        </fieldset>
      )}
      {mode && (
        <dialog ref={dialog} onCancel={() => setMode(null)}>
          <form onSubmit={submit}>
            <h2>
              {tr(mode === "company"
                ? link
                  ? "Edit Company"
                  : "Create Company"
                : current
                  ? "Edit Lead"
                  : draft
                    ? "Review Lead"
                    : "Create Lead")}
            </h2>
            <p>{tr("Fictional data only. Review before saving in this browser.")}</p>
            <fieldset disabled={busy} className="entry">
              {mode !== "company" && (
                <label>
                  {tr("Company")} <select
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                  >
                    <option value="">{tr("New company")}</option>
                    {data.customers.map((c) => (
                      <option key={c.customer_id} value={c.customer_id}>
                        {c.company_name} · {c.contact_name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {(mode === "company" || !link) && (
                <CompanyFields customer={company(link)} name={draft?.company} />
              )}
              {mode !== "company" && (
                <>
                  <label>
                    {tr("Project type")} <input
                      name="project_type"
                      required
                      pattern=".*\S.*"
                      maxLength={120}
                      defaultValue={current?.project_type ?? draft?.category}
                    />
                  </label>
                  <label className="wide">
                    {tr("Project summary")} <textarea
                      name="project_summary"
                      required
                      maxLength={5000}
                      rows={3}
                      onChange={(e) =>
                        e.target.setCustomValidity(
                          e.target.value.trim() ? "" : tr("Enter a summary"),
                        )
                      }
                      defaultValue={
                        current?.project_summary ?? draft?.requestSummary
                      }
                    />
                  </label>
                  <label>
                    {tr("Priority")} <select
                      name="priority"
                      defaultValue={
                        current?.priority ?? draft?.priority ?? "medium"
                      }
                    >
                      {options(tr,priorities)}
                    </select>
                  </label>
                  <label>
                    {tr("Status")} <select
                      name="status"
                      defaultValue={current?.status ?? "New"}
                    >
                      {options(tr,stages)}
                    </select>
                  </label>
                  <label>
                    {tr("Estimated value")} <input
                      name="estimated_value"
                      type="number"
                      min="0"
                      max="999999999"
                      step="0.01"
                      required
                      defaultValue={current?.estimated_value ?? 0}
                    />
                  </label>
                  <label>
                    {tr("Currency")} <input
                      name="currency"
                      required
                      pattern="[a-zA-Z]{3}"
                      maxLength={3}
                      defaultValue={current?.currency ?? "USD"}
                    />
                  </label>
                  <label>
                    {tr("Assigned to")} <input
                      name="assigned_to"
                      maxLength={100}
                      defaultValue={current?.assigned_to}
                    />
                  </label>
                  <label>
                    {tr("Next follow-up")} <input
                      type="date"
                      name="next_follow_up"
                      defaultValue={current?.next_follow_up}
                    />
                  </label>
                </>
              )}
              <div className="wide tools">
                <button type="button" onClick={() => setMode(null)}>
                  {tr("Cancel")} </button>
                <button className="primary">
                  {tr(mode === "company"
                    ? "Save Company"
                    : current
                      ? "Save Changes"
                      : "Save Lead")}
                </button>
              </div>
              {error && <p role="alert">{tr(error)}</p>}
            </fieldset>
          </form>
        </dialog>
      )}
    </div>
  );
}
