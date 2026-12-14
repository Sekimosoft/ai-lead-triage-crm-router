import type { Priority } from "@/types";
export const stages = [
  "New",
  "Qualified",
  "Contacted",
  "Proposal",
  "Negotiation",
  "Won",
  "Lost",
] as const;
export const priorities: Priority[] = ["urgent", "high", "medium", "low"];
export type Stage = (typeof stages)[number];
type Stamp = { created_at: string; updated_at: string };
export type Customer = Stamp & {
  customer_id: string;
  company_name: string;
  contact_name: string;
  email: string;
  country_code: string;
};
export type Lead = Stamp & {
  lead_id: string;
  customer_id: string;
  project_type: string;
  project_summary: string;
  priority: Priority;
  status: Stage;
  estimated_value: number;
  currency: string;
  assigned_to: string;
  next_follow_up: string;
};
export type Activity = {
  activity_id: string;
  lead_id: string;
  activity_type: string;
  note: string;
  created_at: string;
};
export type Store = {
  customers: Customer[];
  leads: Lead[];
  activities: Activity[];
  revision: number;
};
export const empty = (): Store => ({
  customers: [],
  leads: [],
  activities: [],
  revision: 0,
});
export function log(
  lead_id: string,
  activity_type: string,
  note: string,
): Activity {
  return {
    lead_id,
    activity_type,
    note,
    created_at: new Date().toISOString(),
    activity_id: crypto.randomUUID(),
  };
}
export function samples() {
  const db = empty();
  const names = [
    "Finch Harbor",
    "Spruce Orbit",
    "Maple Cove",
    "Dune Foundry",
    "Aster Lantern",
    "Wren Valley",
    "Birch Echo",
  ];
  stages.forEach((status, i) => {
    const stamp = new Date().toISOString(),
      customer_id = crypto.randomUUID(),
      lead_id = crypto.randomUUID();
    db.customers.push({
      customer_id,
      company_name: names[i],
      contact_name: [
        "Alex Lane",
        "Sam Ray",
        "Jo Lee",
        "Kai Park",
        "Mia Holt",
        "Theo Gray",
        "Kit Fox",
      ][i],
      country_code: ["US", "GB", "CA", "AU", "US", "NZ", "CA"][i],
      email: "sample" + i + "@example.com",
      created_at: stamp,
      updated_at: stamp,
    });
    db.leads.push({
      customer_id,
      lead_id,
      status,
      project_type: [
        "Sales dashboard",
        "Invoice extraction",
        "CRM migration",
        "Partner portal",
        "Inventory sync",
        "Booking system",
        "Lead routing",
      ][i],
      project_summary: "Fictional project for " + names[i],
      priority: priorities[(i + 1) % 4],
      estimated_value: [4200, 8500, 12900, 6000, 9400, 7100, 4000][i],
      currency: "USD",
      assigned_to: i % 2 ? "Jordan" : "Avery",
      next_follow_up:
        i < 5
          ? new Date(Date.now() + 86400000 * (1 + i)).toISOString().slice(0, 10)
          : "",
      created_at: stamp,
      updated_at: stamp,
    });
    db.activities.push(log(lead_id, "Sample loaded", status));
  });
  return db;
}
// One atomic snapshot per origin. Reject stale writes from a second tab.
export async function storage(next?: Store): Promise<Store> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open("sekimosoft-leads", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("workspace");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  try {
    return await new Promise<Store>((resolve, reject) => {
      const tx = db.transaction("workspace", "readwrite"),
        table = tx.objectStore("workspace"),
        req = table.get("crm");
      let data: Store;
      req.onsuccess = () => {
        const prior: Store | undefined = req.result;
        if (next && prior?.revision !== next.revision) {
          tx.abort();
          return;
        }
        data = next
          ? { ...next, revision: next.revision + 1 }
          : (prior ?? samples());
        if (next || !prior) table.put(data, "crm");
      };
      tx.oncomplete = () => resolve(data);
      tx.onabort = () =>
        reject(
          new Error(
            "Storage unavailable or changed in another tab. Reload before editing.",
          ),
        );
    });
  } finally {
    db.close();
  }
}
export function amounts(rows: Lead[]) {
  const totals: Record<string, number> = {};
  for (const row of rows)
    totals[row.currency] =
      (totals[row.currency] ?? 0) + Math.round(row.estimated_value * 100);
  return Object.fromEntries(
    Object.entries(totals).map(([code, cents]) => [code, cents / 100]),
  );
}
export function metrics(rows: Lead[]) {
  const won = rows.filter((r) => r.status === "Won").length,
    lost = rows.filter((r) => r.status === "Lost").length;
  const open = rows.filter((r) => r.status !== "Won" && r.status !== "Lost");
  return {
    "Total Leads": rows.length,
    "Open Opportunities": open.length,
    "Pipeline Value": amounts(open),
    "High Priority Leads": rows.filter((r) =>
      ["high", "urgent"].includes(r.priority),
    ).length,
    "Won Deals": won,
    "Lost Deals": lost,
    "Conversion Rate": rows.length
      ? ((100 * won) / rows.length).toFixed(1) + "%"
      : "—",
  };
}
export function summary(rows: Lead[]) {
  return stages.map((status) => {
    const group = rows.filter((r) => r.status === status);
    return { status, count: group.length, values: amounts(group) };
  });
}
export function report(db: Store, rows: Lead[]) {
  const ids = new Set(rows.map((r) => r.lead_id));
  return {
    kpis: metrics(rows),
    pipeline: summary(rows),
    leads: rows.map((row) => ({
      ...db.customers.find((c) => c.customer_id === row.customer_id),
      ...row,
    })),
    activities: db.activities.filter((a) => ids.has(a.lead_id)),
  };
}
export function csv(rows: Record<string, unknown>[]) {
  const quote = (v: unknown) => {
    const s = String(v);
    return (
      '"' +
      (/^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(s) ? "'" : "") +
      s.replaceAll('"', '""') +
      '"'
    );
  };
  const keys = Object.keys(rows[0] ?? {});
  return (
    "\ufeff" +
    [keys, ...rows.map((r) => keys.map((k) => r[k]))]
      .map((line) => line.map(quote).join(","))
      .join("\r\n")
  );
}
