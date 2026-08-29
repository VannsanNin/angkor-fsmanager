import { useState } from "react";
import { FolderOpen, Lock, Unlock, Wrench, Eraser, ChevronDown, ChevronRight } from "lucide-react";
import type { BlockDevice } from "../types";
import { formatBytes } from "../lib/format";
import { fsColor } from "../lib/fstype";
import { api } from "../lib/tauri";

interface Props {
  partition: BlockDevice;
  busy: boolean;
  onMount: () => void;
  onUnmount: () => void;
  onFormatRequest: () => void;
  onRepairRequest: () => void;
}

export default function PartitionCard({ partition, busy, onMount, onUnmount, onFormatRequest, onRepairRequest }: Props) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [attrs, setAttrs] = useState<string | null>(null);
  const [loadingAttrs, setLoadingAttrs] = useState(false);

  const isMounted = Boolean(partition.mountpoint);
  const usedPct = partition.fsused && partition.size ? Math.min((partition.fsused / partition.size) * 100, 100) : null;

  async function toggleDetails() {
    const next = !detailsOpen;
    setDetailsOpen(next);
    if (next && attrs === null) {
      setLoadingAttrs(true);
      try {
        const result = await api.getDeviceAttributes(partition.path);
        setAttrs(result);
      } catch (e) {
        setAttrs(`Could not read attributes: ${e}`);
      } finally {
        setLoadingAttrs(false);
      }
    }
  }

  return (
    <div className="card" style={{ padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span className="dot" style={{ width: 9, height: 9, background: fsColor(partition.fstype) }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 600, fontSize: 13 }}>{partition.label || partition.name}</span>
            <span className="pill pill-neutral">{partition.fstype ?? "unformatted"}</span>
            {isMounted ? (
              <span className="pill pill-ok">
                <Unlock size={10} /> mounted
              </span>
            ) : (
              <span className="pill pill-neutral">
                <Lock size={10} /> unmounted
              </span>
            )}
            {partition.readOnly && <span className="pill pill-warn">read-only</span>}
          </div>
          <div className="mono" style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 3 }}>
            {partition.path} · {formatBytes(partition.size)}
            {isMounted && partition.mountpoint ? ` · ${partition.mountpoint}` : ""}
          </div>
        </div>
      </div>

      {usedPct !== null && (
        <div style={{ marginTop: 10 }}>
          <div style={{ height: 5, borderRadius: 3, background: "var(--surface-2)", overflow: "hidden" }}>
            <div style={{ width: `${usedPct}%`, height: "100%", background: fsColor(partition.fstype) }} />
          </div>
          <div style={{ fontSize: 10.5, color: "var(--text-faint)", marginTop: 4 }}>
            {formatBytes(partition.fsused)} used of {formatBytes(partition.size)}
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 6, marginTop: 12, flexWrap: "wrap" }}>
        {isMounted ? (
          <button className="btn" onClick={onUnmount} disabled={busy}>
            <Lock size={12} /> Unmount
          </button>
        ) : (
          <button className="btn btn-accent" onClick={onMount} disabled={busy || !partition.fstype}>
            <FolderOpen size={12} /> Mount
          </button>
        )}
        <button className="btn" onClick={onRepairRequest} disabled={busy || !partition.fstype}>
          <Wrench size={12} /> Repair
        </button>
        <button className="btn btn-danger" onClick={onFormatRequest} disabled={busy}>
          <Eraser size={12} /> Format
        </button>
        <button className="btn btn-icon" onClick={toggleDetails} title="Show attributes" style={{ marginLeft: "auto" }}>
          {detailsOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        </button>
      </div>

      {detailsOpen && (
        <div
          className="mono"
          style={{
            marginTop: 10,
            padding: 10,
            background: "var(--surface-2)",
            borderRadius: "var(--radius-sm)",
            fontSize: 11,
            color: "var(--text-muted)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-all",
          }}
        >
          {loadingAttrs ? "Reading attributes…" : attrs || "No attribute data."}
        </div>
      )}
    </div>
  );
}
