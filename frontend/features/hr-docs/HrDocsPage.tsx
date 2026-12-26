"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  FileDown,
  FileText,
  Lock,
  Maximize2,
  Minimize2,
  Printer,
  RefreshCw,
} from "lucide-react";
import { Shell, useShellUser } from "@/components/shell";
import { PageHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { hasPermission } from "@/lib/permissions";
import type { WorkspaceRole } from "@/lib/types";

interface HrDocMeta {
  id: string;
  title: string;
  type: "handbook" | "manual" | "protocol";
}

interface HrDocsResponse {
  title: string;
  version: string;
  documents_count: number;
  html: string;
}

interface HrDocsBridge {
  getDocsList: () => HrDocMeta[];
  getState: () => {
    view: "hub" | "doc" | "assess";
    docId: string | null;
    docTitle: string;
    docType: string;
  };
  openDoc: (docId: string) => void;
  closeDoc: () => void;
  openAssessment: () => void;
  printCurrent: () => void;
  buildSingleDocPrintHtml: (docId: string) => string;
  buildAllDocsPrintHtml: () => string;
}

interface Props {
  role?: WorkspaceRole;
  withoutShell?: boolean;
}

function HrDocsContent() {
  const router = useRouter();
  const user = useShellUser();

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const printIframeRef = useRef<HTMLIFrameElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  const [html, setHtml] = useState<string>("");
  const [docsMeta, setDocsMeta] = useState<HrDocMeta[]>([]);
  const [version, setVersion] = useState<string>("1.0");
  const [docCount, setDocCount] = useState<number>(19);

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [denied, setDenied] = useState<boolean>(false);

  const [currentView, setCurrentView] = useState<"hub" | "doc" | "assess">("hub");
  const [currentDocTitle, setCurrentDocTitle] = useState<string>("");
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [exportingLabel, setExportingLabel] = useState<string>("");
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const userRole = (((user as any)?.portal_role || (user as any)?.role || "") as string).toUpperCase();
  const hasAccess = Boolean(
    user &&
      (userRole === "SUPER_ADMIN" ||
        Boolean((user as any)?.is_superuser || (user as any)?.isSuperuser || (user as any)?.isSuperadminWildcard) ||
        hasPermission(user, "HR_DOCS", "canView") ||
        Boolean((user as any)?.permissions?.HR_DOCS?.canView ?? (user as any)?.permissions?.HR_DOCS?.can_view) ||
        Boolean((user as any)?.permissions?.["*"]?.canView))
  );

  const fetchHrDocs = useCallback(async () => {
    setLoading(true);
    setError("");
    setDenied(false);
    try {
      const data = await api<HrDocsResponse>("/portal/hr-docs/");
      setHtml(data.html || "");
      setVersion(data.version || "1.0");
      setDocCount(data.documents_count || 19);
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setDenied(true);
      } else {
        setError(err instanceof Error ? err.message : "Failed to load HR Documentation archive.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    if (!hasAccess) {
      setLoading(false);
      setDenied(true);
      return;
    }
    fetchHrDocs();
  }, [user, hasAccess, fetchHrDocs]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || data.source !== "flumenx-hr-docs" || data.type !== "state") return;
      if (data.view === "hub" || data.view === "doc" || data.view === "assess") {
        setCurrentView(data.view);
      }
      setCurrentDocTitle(data.docTitle || "");
      if (Array.isArray(data.docs)) {
        setDocsMeta(data.docs);
      }
    };
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  useEffect(() => {
    if (!exportMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [exportMenuOpen]);

  useEffect(() => {
    if (!isFullscreen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, [isFullscreen]);

  const getBridge = (): HrDocsBridge | null => {
    try {
      const win = iframeRef.current?.contentWindow as (Window & { __FX_HR_DOCS__?: HrDocsBridge }) | null;
      return win?.__FX_HR_DOCS__ || null;
    } catch {
      return null;
    }
  };

  const printHtmlString = useCallback((printableHtml: string, label: string) => {
    if (!printableHtml) return;
    setExportingLabel(label);

    if (printIframeRef.current) {
      printIframeRef.current.remove();
      printIframeRef.current = null;
    }

    const hiddenFrame = document.createElement("iframe");
    hiddenFrame.setAttribute("aria-hidden", "true");
    hiddenFrame.style.position = "fixed";
    hiddenFrame.style.right = "0";
    hiddenFrame.style.bottom = "0";
    hiddenFrame.style.width = "0";
    hiddenFrame.style.height = "0";
    hiddenFrame.style.border = "0";
    hiddenFrame.style.opacity = "0";
    hiddenFrame.style.pointerEvents = "none";
    document.body.appendChild(hiddenFrame);
    printIframeRef.current = hiddenFrame;

    const frameDoc = hiddenFrame.contentDocument || hiddenFrame.contentWindow?.document;
    if (!frameDoc || !hiddenFrame.contentWindow) {
      setExportingLabel("");
      hiddenFrame.remove();
      printIframeRef.current = null;
      return;
    }

    frameDoc.open();
    frameDoc.write(printableHtml);
    frameDoc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        hiddenFrame.contentWindow?.focus();
        hiddenFrame.contentWindow?.print();
      } catch {
        // Ignore print cancellation errors
      } finally {
        setExportingLabel("");
      }
    };

    const waitFonts = (frameDoc as Document & { fonts?: { ready: Promise<unknown> } }).fonts?.ready;
    if (waitFonts && typeof waitFonts.then === "function") {
      const fallbackTimer = window.setTimeout(triggerPrint, 1200);
      waitFonts
        .then(() => {
          window.clearTimeout(fallbackTimer);
          window.setTimeout(triggerPrint, 150);
        })
        .catch(() => {
          window.clearTimeout(fallbackTimer);
          triggerPrint();
        });
    } else {
      window.setTimeout(triggerPrint, 400);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (printIframeRef.current) {
        printIframeRef.current.remove();
        printIframeRef.current = null;
      }
    };
  }, []);

  const handleExportCurrentPdf = () => {
    setExportMenuOpen(false);
    const bridge = getBridge();
    if (bridge) {
      bridge.printCurrent();
      return;
    }
    try {
      iframeRef.current?.contentWindow?.focus();
      iframeRef.current?.contentWindow?.print();
    } catch {
      setError("Could not trigger PDF print for the current view.");
    }
  };

  const handleExportAllPdf = () => {
    setExportMenuOpen(false);
    const bridge = getBridge();
    if (!bridge) {
      setError("HR documentation archive is still loading. Please try again.");
      return;
    }
    const allHtml = bridge.buildAllDocsPrintHtml();
    printHtmlString(allHtml, "Preparing Complete PDF...");
  };

  const handleExportSinglePdf = (doc: HrDocMeta) => {
    setExportMenuOpen(false);
    const bridge = getBridge();
    if (!bridge) return;
    const singleHtml = bridge.buildSingleDocPrintHtml(doc.id);
    if (!singleHtml) return;
    printHtmlString(singleHtml, `Preparing ${doc.title}...`);
  };

  const handleIframeLoad = () => {
    const bridge = getBridge();
    if (bridge) {
      setDocsMeta(bridge.getDocsList());
      const st = bridge.getState();
      setCurrentView(st.view);
      setCurrentDocTitle(st.docTitle || "");
    }
  };

  const viewBadgeText =
    currentView === "doc" && currentDocTitle
      ? `Viewing: ${currentDocTitle}`
      : currentView === "assess"
      ? "Viewing: Weekly Assessment Portal"
      : `Master Hub · ${docCount} Documents · v${version}`;

  if (user && (denied || !hasAccess)) {
    return (
      <div style={{ padding: "80px 20px", textAlign: "center", maxWidth: "480px", margin: "0 auto" }}>
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "50%",
            background: "rgba(192, 57, 43, 0.12)",
            color: "#dc2626",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            margin: "0 auto 16px",
          }}
        >
          <Lock size={26} />
        </div>
        <h2 style={{ fontSize: "20px", fontWeight: 700, color: "var(--text, #0f172a)", marginBottom: "8px" }}>
          Access Restricted
        </h2>
        <p style={{ fontSize: "13px", color: "var(--muted, #64748b)", lineHeight: "1.6", marginBottom: "20px" }}>
          HR Documentation System is restricted to administrators by default. Ask an administrator to grant your role view permission for <b>HR Documentation</b> under Settings &amp; Access → Dynamic Roles.
        </p>
        <button type="button" className="secondary-button" onClick={() => router.push("/dashboard")}>
          Return to Workspace
        </button>
      </div>
    );
  }

  const content = (
    <div
      style={
        isFullscreen
          ? {
              position: "fixed",
              inset: 0,
              zIndex: 900,
              background: "var(--bg, #0b1110)",
              display: "flex",
              flexDirection: "column",
              padding: "10px 14px",
              gap: "10px",
            }
          : {
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              maxWidth: "1600px",
              margin: "0 auto",
            }
      }
    >
      {!isFullscreen && (
        <PageHeader
          eyebrow="FLUMENX & MISC ARCHIVE"
          title="HR Documentation System"
          subtitle="Employee Handbooks, Management Escalation Manuals, Assessment Protocol & Weekly Assessment Portal."
        />
      )}

      {/* Toolbar */}
      <div
        className="panel no-print"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "12px",
          flexWrap: "wrap",
          padding: "10px 14px",
          border: "1px solid var(--border)",
          borderRadius: "10px",
          background: "var(--panel)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", minWidth: 0 }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12px",
              fontWeight: 600,
              color: "var(--text)",
            }}
          >
            <BookOpen size={15} style={{ color: "#C9A84C" }} />
            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "360px" }}>
              {viewBadgeText}
            </span>
          </span>

          {currentView !== "hub" && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => getBridge()?.closeDoc()}
              style={{ height: "30px", padding: "0 10px", fontSize: "11.5px" }}
            >
              Back to Hub
            </button>
          )}

          {exportingLabel && (
            <span style={{ fontSize: "11.5px", color: "#C9A84C", fontWeight: 600 }}>
              {exportingLabel}
            </span>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="secondary-button"
            onClick={handleExportCurrentPdf}
            disabled={!html || loading || Boolean(exportingLabel)}
            style={{ height: "34px", padding: "0 12px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "6px" }}
            title="Print or save the currently visible view as PDF"
          >
            <Printer size={14} />
            <span>Export Current PDF</span>
          </button>

          <div ref={exportMenuRef} style={{ position: "relative" }}>
            <button
              type="button"
              className="primary-button"
              onClick={() => setExportMenuOpen((v) => !v)}
              disabled={!html || loading || Boolean(exportingLabel)}
              style={{ height: "34px", padding: "0 12px", fontSize: "12px", display: "inline-flex", alignItems: "center", gap: "6px" }}
            >
              <FileDown size={14} />
              <span>Export PDF</span>
              <ChevronDown size={14} />
            </button>

            {exportMenuOpen && (
              <div
                style={{
                  position: "absolute",
                  right: 0,
                  top: "calc(100% + 6px)",
                  width: "340px",
                  maxWidth: "90vw",
                  background: "var(--panel, #ffffff)",
                  border: "1px solid var(--border, #d1d5db)",
                  borderRadius: "10px",
                  boxShadow: "0 16px 40px rgba(0,0,0,0.28)",
                  zIndex: 1000,
                  overflow: "hidden",
                }}
              >
                <div style={{ padding: "8px", borderBottom: "1px solid var(--border)" }}>
                  <button
                    type="button"
                    onClick={handleExportCurrentPdf}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "9px 10px",
                      borderRadius: "7px",
                      border: "none",
                      background: "transparent",
                      color: "var(--text)",
                      cursor: "pointer",
                      textAlign: "left",
                      fontSize: "12.5px",
                      fontWeight: 600,
                    }}
                  >
                    <Printer size={15} style={{ color: "#C9A84C", flexShrink: 0 }} />
                    <div>
                      <div>Export Current View as PDF</div>
                      <div style={{ fontSize: "11px", fontWeight: 400, color: "var(--muted)" }}>
                        {currentView === "doc" && currentDocTitle
                          ? currentDocTitle
                          : currentView === "assess"
                          ? "Weekly Assessment Portal"
                          : "Master Hub Overview"}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportAllPdf}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                      padding: "9px 10px",
                      borderRadius: "7px",
                      border: "1px solid rgba(201,168,76,0.35)",
                      background: "rgba(201,168,76,0.1)",
                      color: "var(--text)",
                      cursor: "pointer",
                      textAlign: "left",
                      fontSize: "12.5px",
                      fontWeight: 700,
                      marginTop: "6px",
                    }}
                  >
                    <FileDown size={15} style={{ color: "#C9A84C", flexShrink: 0 }} />
                    <div>
                      <div>Export Complete Archive (All {docCount} Docs)</div>
                      <div style={{ fontSize: "11px", fontWeight: 400, color: "var(--muted)" }}>
                        Cover page, table of contents &amp; all documents with page breaks
                      </div>
                    </div>
                  </button>
                </div>

                {docsMeta.length > 0 && (
                  <div style={{ maxHeight: "280px", overflowY: "auto", padding: "6px 8px 8px" }}>
                    <div
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        letterSpacing: "0.08em",
                        textTransform: "uppercase",
                        color: "var(--muted)",
                        padding: "4px 8px 6px",
                      }}
                    >
                      Export Individual Document
                    </div>
                    {docsMeta.map((doc) => {
                      const isHandbook = doc.type === "handbook";
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() => handleExportSinglePdf(doc)}
                          style={{
                            width: "100%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            padding: "7px 8px",
                            borderRadius: "6px",
                            border: "none",
                            background: "transparent",
                            color: "var(--text)",
                            cursor: "pointer",
                            textAlign: "left",
                            fontSize: "12px",
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", minWidth: 0 }}>
                            <FileText size={13} style={{ color: isHandbook ? "#1A4A32" : "#C0392B", flexShrink: 0 }} />
                            <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                              {doc.title}
                            </span>
                          </span>
                          <span
                            style={{
                              fontSize: "9.5px",
                              fontWeight: 700,
                              textTransform: "uppercase",
                              padding: "2px 6px",
                              borderRadius: "4px",
                              flexShrink: 0,
                              background: isHandbook ? "rgba(26,74,50,0.14)" : "rgba(192,57,43,0.14)",
                              color: isHandbook ? "#27AE60" : "#EF4444",
                            }}
                          >
                            {doc.type === "handbook" ? "Staff" : doc.type === "protocol" ? "Protocol" : "Manual"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="secondary-button"
            onClick={fetchHrDocs}
            disabled={loading}
            style={{ height: "34px", width: "34px", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
            title="Reload HR Documentation"
            aria-label="Reload HR Documentation"
          >
            <RefreshCw size={14} />
          </button>

          <button
            type="button"
            className="secondary-button"
            onClick={() => setIsFullscreen((v) => !v)}
            style={{ height: "34px", width: "34px", padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center" }}
            title={isFullscreen ? "Exit fullscreen (Esc)" : "Expand fullscreen"}
            aria-label={isFullscreen ? "Exit fullscreen" : "Expand fullscreen"}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>

      {/* Viewer */}
      {loading && (
        <div
          className="panel"
          style={{
            padding: "60px 24px",
            textAlign: "center",
            color: "var(--muted)",
            border: "1px solid var(--border)",
            borderRadius: "10px",
          }}
        >
          Loading HR Documentation System...
        </div>
      )}

      {!loading && error && (
        <div
          className="panel"
          style={{
            padding: "40px 24px",
            textAlign: "center",
            border: "1px solid rgba(239,68,68,0.35)",
            borderRadius: "10px",
          }}
        >
          <p style={{ color: "#EF4444", fontWeight: 600, marginBottom: "12px" }}>{error}</p>
          <button type="button" className="secondary-button" onClick={fetchHrDocs}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && html && (
        <div
          style={{
            border: "1px solid var(--border)",
            borderRadius: "10px",
            overflow: "hidden",
            background: "#F9F5EE",
            flex: isFullscreen ? 1 : undefined,
            height: isFullscreen ? undefined : "calc(100vh - 210px)",
            minHeight: isFullscreen ? undefined : "640px",
          }}
        >
          <iframe
            ref={iframeRef}
            srcDoc={html}
            onLoad={handleIframeLoad}
            title="FlumenX & Misc Archive — HR Documentation System"
            sandbox="allow-scripts allow-same-origin allow-modals allow-downloads allow-popups allow-forms"
            style={{
              width: "100%",
              height: "100%",
              border: "none",
              display: "block",
              background: "#F9F5EE",
            }}
          />
        </div>
      )}
    </div>
  );

  return content;
}

export function HrDocsPage({ role, withoutShell = false }: Props) {
  if (withoutShell) return <HrDocsContent />;
  return (
    <Shell role={role}>
      <HrDocsContent />
    </Shell>
  );
}
