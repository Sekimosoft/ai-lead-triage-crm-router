"use client";

import { useState } from "react";
import { InquiryForm } from "@/components/InquiryForm";
import { TriageResultPanel } from "@/components/TriageResultPanel";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLocale } from "@/lib/locale-context";
import { getMessages } from "@/lib/i18n";
import type { AnalyzeResponse } from "@/types";
import { colors, layout } from "@/lib/theme";

export function HomePage() {
  const { locale } = useLocale();
  const t = getMessages(locale);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  return (
    <main style={layout.page}>
      <div style={layout.container}>
        <header style={{ marginBottom: "2rem" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "1rem",
              flexWrap: "wrap",
              marginBottom: "0.5rem",
            }}
          >
            <p
              style={{
                color: colors.accent,
                fontWeight: 600,
                margin: 0,
                fontSize: "0.875rem",
              }}
            >
              {t.brand}
            </p>
            <LanguageToggle />
          </div>
          <h1 style={{ margin: "0 0 0.75rem", fontSize: "clamp(1.75rem, 4vw, 2.25rem)" }}>
            {t.title}
          </h1>
          <p style={{ color: colors.muted, margin: 0, maxWidth: 640, lineHeight: 1.6 }}>
            {t.description}
          </p>
        </header>
        {locale === "en" && (
          <aside className="demoGuide" aria-label="Sample instructions">
            <strong>Mock provider · Rule-based sample, no AI inference or CRM delivery in this exercise.</strong>
            <p>Try it in 3 steps · No sign-up required</p>
            <ol><li>Load the fictional inquiry.</li><li>Select Analyze inquiry.</li><li>Review priority, draft and JSON. Skip webhook delivery.</li></ol>
            <div role="status">{loading ? "Working… The sample service may take a minute to start." : error ? "If the service is starting, wait a moment and retry." : "Use fictional data only."}</div>
          </aside>
        )}

        <div style={{ display: "grid", gap: "1.5rem", minWidth: 0, maxWidth: "100%" }}>
          <section style={layout.card}>
            <h2 style={{ margin: "0 0 1rem", fontSize: "1.125rem" }}>{t.sectionPasteInquiry}</h2>
            <fieldset disabled={loading} style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}>
            <InquiryForm
              onResult={setResponse}
              onError={setError}
              onLoading={setLoading}
            />
            </fieldset>
            {loading && (
              <p style={{ color: colors.muted, marginTop: "1rem", marginBottom: 0 }}>
                {t.analyzing}
              </p>
            )}
            {error && (
              <p style={{ color: colors.danger, marginTop: "1rem", marginBottom: 0 }}>{error}</p>
            )}
          </section>

          {response && (
            <section style={layout.card}>
              <TriageResultPanel response={response} />
            </section>
          )}
        </div>

        {locale === "en" && (
          <nav className="demoLinks" aria-label="Project resources">
            <span>Technology Stack · Next.js, TypeScript, Python, FastAPI</span>
            <a href="https://github.com/Sekimosoft/ai-lead-triage-crm-router">GitHub</a>
            <a href="https://sekimosoft.com/">Back to Sekimosoft</a>
            <a href="https://sekimosoft.com/contact/project">Discuss Your Project</a>
          </nav>
        )}
        <footer style={{ marginTop: "2.5rem", color: colors.muted, fontSize: "0.875rem" }}>
          {t.footer}
        </footer>
      </div>
    </main>
  );
}
