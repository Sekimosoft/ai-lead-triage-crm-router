import { describe, it, expect } from "vitest";
import { samples, metrics, summary, csv, report } from "./crm";
describe("CRM", () => {
  it("separates currencies and excludes closed amounts", () => {
    const rows = samples().leads;
    rows[0].currency = "GBP";
    expect(metrics(rows)).toMatchObject({
      "Pipeline Value": { GBP: 4200, USD: 36800 },
      "Conversion Rate": "14.3%",
      "High Priority Leads": 3,
      "Open Opportunities": 5,
    });
    expect(summary(rows).map((x) => x.count)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
  it("handles empty values", () =>
    expect(metrics([])["Conversion Rate"]).toBe("—"));
  it("limits linked activities and totals to selection", () => {
    const db = samples(),
      r = report(db, db.leads.slice(-1));
    expect(r.activities).toHaveLength(1);
    expect(r.kpis["Lost Deals"]).toBe(1);
    expect(r.leads[0].country_code).toBe("CA");
  });
  it("quotes multiline text and guards formulas", () => {
    expect(csv([{ text: ' =1,"x"\n' }])).toContain(`"' =1,""x""\n"`);
  });
});
