"use client";

import { PilotInvite } from "@/components/PilotInvite";
import {useCopy} from "@/lib/workspace-ja";
import { useState } from "react";
import { Workspace } from "./Workspace";
import { InquiryForm } from "@/components/InquiryForm";
import { TriageResultPanel } from "@/components/TriageResultPanel";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLocale } from "@/lib/locale-context";
import { getMessages } from "@/lib/i18n";
import type { AnalyzeResponse } from "@/types";
import { colors, layout } from "@/lib/theme";

export function HomePage() {
  const tr=useCopy();
  const { locale } = useLocale();
  const t = getMessages(locale);
  const [response, setResponse] = useState<AnalyzeResponse | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [version, setVersion] = useState(0);
  const analysis = (
    <div
      style={{ display: "grid", gap: "1.5rem", minWidth: 0, maxWidth: "100%" }}
    >
      <section style={layout.card}>
        <h2 style={{ margin: "0 0 1rem", fontSize: "1.125rem" }}>
          {t.sectionPasteInquiry}
        </h2>
        <fieldset
          disabled={loading}
          style={{ margin: 0, padding: 0, border: 0, minWidth: 0 }}
        >
          <InquiryForm
            key={version}
            onResult={setResponse}
            onError={setError}
            onLoading={setLoading}
          />
        </fieldset>
        {loading && (
          <p
            style={{ color: colors.muted, marginTop: "1rem", marginBottom: 0 }}
          >
            {t.analyzing}
          </p>
        )}
        {error && (
          <p
            style={{ color: colors.danger, marginTop: "1rem", marginBottom: 0 }}
          >
            {tr(error)}
          </p>
        )}
      </section>

      {response && (
        <section style={layout.card}>
          <TriageResultPanel response={response} />
        </section>
      )}
    </div>
  );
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
          <h1
            style={{
              margin: "0 0 0.75rem",
              fontSize: "clamp(1.75rem, 4vw, 2.25rem)",
            }}
          >
            {tr(locale === "en" ? "AI Lead Triage & CRM" : t.title)}
          </h1>
          <p
            style={{
              color: colors.muted,
              margin: 0,
              maxWidth: 640,
              lineHeight: 1.6,
            }}
          >
            {tr(locale === "en"
              ? "Review inquiries, manage opportunities and plan your next follow-up."
              : t.description)}
          </p>
        </header>
        {(
          <Workspace
            response={response}
            reset={() => {
              setResponse(null);
              setError("");
              setVersion((v) => v + 1);
            }}
          >
            {analysis}
          </Workspace>
        )}
        {(
          <nav className="demoLinks" aria-label={tr("Project resources")}>
            <span>{tr("Technology Stack · Next.js, TypeScript, Python, FastAPI")}</span>
            <a href="https://github.com/Sekimosoft/ai-lead-triage-crm-router">
              GitHub
            </a>
            <a href={locale==="ja"?"https://sekimosoft.com/ja":"https://sekimosoft.com/"}>{tr("Back to Sekimosoft")}</a>
            <a href={locale==="ja"?"https://sekimosoft.com/ja/contact/project":"https://sekimosoft.com/contact/project"}>
              {tr("Discuss Your Project")} </a>
          </nav>
        )}
        <PilotInvite />
        <footer
          style={{
            marginTop: "2.5rem",
            color: colors.muted,
            fontSize: "0.875rem",
          }}
        >
          {t.footer}
        </footer>
      </div>
    </main>
  );
}
