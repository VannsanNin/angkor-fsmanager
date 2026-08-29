import { X, Check, AlertCircle, Download } from "lucide-react";
import type { FsSupportEntry } from "../types";

interface Props {
  entries: FsSupportEntry[];
  loading: boolean;
  installing: string | null;
  onInstall: (pkg: string) => void;
  onClose: () => void;
}

export default function CompatibilityPanel({ entries, loading, installing, onInstall, onClose }: Props) {
  return (
    <div
      style={{ position: "fixed", inset: 0, background: "#00000066", zIndex: 40, display: "flex", justifyContent: "flex-end" }}
      onClick={onClose}
    >
      <div
        style={{
          width: 420,
          maxWidth: "92vw",
          height: "100%",
          background: "var(--bg)",
          borderLeft: "1px solid var(--border-soft)",
          display: "flex",
          flexDirection: "column",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ padding: 18, borderBottom: "1px solid var(--border-soft)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Filesystem compatibility</div>
            <div style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>Kernel support + installed tools on this system</div>
          </div>
          <button className="btn btn-icon" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", padding: 14 }}>
          {loading && <div style={{ fontSize: 12, color: "var(--text-faint)", padding: 8 }}>Scanning system…</div>}

          {entries.map((entry) => (
            <div key={entry.id} className="card" style={{ padding: 12, marginBottom: 8 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>{entry.label}</div>
                  <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4, lineHeight: 1.5 }}>{entry.notes}</div>
                </div>
                <div style={{ display: "flex", gap: 5, flex: "none" }}>
                  <span className={entry.canRead ? "pill pill-ok" : "pill pill-neutral"}>
                    {entry.canRead ? <Check size={10} /> : null} Read
                  </span>
                  <span className={entry.canWrite ? "pill pill-ok" : "pill pill-neutral"}>
                    {entry.canWrite ? <Check size={10} /> : null} Write
                  </span>
                </div>
              </div>

              {entry.missingPackages.length > 0 && (
                <div
                  style={{
                    marginTop: 10,
                    padding: 8,
                    borderRadius: "var(--radius-sm)",
                    background: "var(--warn-dim)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 11, color: "var(--warn)" }}>
                    <AlertCircle size={13} />
                    Missing: <span className="mono">{entry.missingPackages.join(", ")}</span>
                  </div>
                  <button
                    className="btn"
                    style={{ flex: "none", fontSize: 11, padding: "4px 8px" }}
                    disabled={installing !== null}
                    onClick={() => onInstall(entry.missingPackages[0])}
                  >
                    <Download size={11} />
                    {installing === entry.missingPackages[0] ? "Installing…" : "Install"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
