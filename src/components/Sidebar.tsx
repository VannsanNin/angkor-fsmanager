import { useState, type CSSProperties } from "react";
import { HardDrive, Usb, Disc3, RefreshCw, ShieldCheck, ChevronRight, ChevronDown } from "lucide-react";
import type { BlockDevice } from "../types";
import { formatBytes, transportLabel } from "../lib/format";

interface Props {
  disks: BlockDevice[];
  selected: string | null;
  onSelect: (path: string) => void;
  onRefresh: () => void;
  onOpenCompat: () => void;
  loading: boolean;
}

function diskIcon(disk: BlockDevice) {
  if (disk.type === "rom") return Disc3;
  if (disk.tran === "usb" || disk.removable) return Usb;
  return HardDrive;
}

export default function Sidebar({ disks, selected, onSelect, onRefresh, onOpenCompat, loading }: Props) {
  const [showLoops, setShowLoops] = useState(false);
  const loopDisks = disks.filter((d) => d.type === "loop");
  const realDisks = disks.filter((d) => d.type !== "loop");

  const rowStyle = (isSelected: boolean): CSSProperties => ({
    width: "100%",
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
    textAlign: "left",
    padding: "9px 10px",
    marginBottom: 3,
    borderRadius: "var(--radius-sm)",
    border: "1px solid transparent",
    background: isSelected ? "var(--surface-2)" : "transparent",
    borderColor: isSelected ? "var(--border)" : "transparent",
    cursor: "pointer",
    color: "inherit",
  });

  function renderDeviceRow(disk: BlockDevice) {
    const Icon = diskIcon(disk);
    const isSelected = disk.path === selected;
    const mountedCount = disk.children.filter((c) => c.mountpoint).length;
    return (
      <button
        key={disk.path}
        onClick={() => onSelect(disk.path)}
        style={rowStyle(isSelected)}
      >
        <Icon size={16} style={{ marginTop: 2, flex: "none", color: isSelected ? "var(--accent-text)" : "var(--text-muted)" }} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {disk.model || disk.name}
          </div>
          <div style={{ fontSize: 11, color: "var(--text-faint)", display: "flex", gap: 6, marginTop: 2 }}>
            <span className="mono">{formatBytes(disk.size)}</span>
            {disk.tran && <span>· {transportLabel(disk.tran)}</span>}
          </div>
          {mountedCount > 0 && (
            <div style={{ marginTop: 4 }}>
              <span className="pill pill-ok" style={{ fontSize: 9.5, padding: "1px 6px" }}>
                {mountedCount} mounted
              </span>
            </div>
          )}
        </div>
      </button>
    );
  }

  return (
    <aside
      style={{
        width: 240,
        flex: "none",
        borderRight: "1px solid var(--border-soft)",
        display: "flex",
        flexDirection: "column",
        background: "var(--bg)",
      }}
    >
      <div
        style={{
          padding: "16px 16px 12px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 14, letterSpacing: "-0.01em" }}>Disks</div>
          <div style={{ fontSize: 11, color: "var(--text-faint)" }}>
            {realDisks.length} device{realDisks.length === 1 ? "" : "s"}
            {loopDisks.length > 0 && ` · ${loopDisks.length} loop`}
          </div>
        </div>
        <button
          className="btn btn-icon"
          onClick={onRefresh}
          title="Rescan devices"
          aria-label="Rescan devices"
        >
          <RefreshCw size={14} className={loading ? "spin" : undefined} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "0 8px" }}>
        {realDisks.map(renderDeviceRow)}

        {loopDisks.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <button
              onClick={() => setShowLoops((v) => !v)}
              className="btn btn-icon"
              style={{ width: "100%", justifyContent: "flex-start", gap: 8, fontWeight: 700 }}
              title="Toggle loop devices"
            >
              {showLoops ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              Loop devices ({loopDisks.length})
            </button>
            {showLoops && <div style={{ marginTop: 6 }}>{loopDisks.map(renderDeviceRow)}</div>}
          </div>
        )}

        {disks.length === 0 && !loading && (
          <div style={{ padding: 16, fontSize: 12, color: "var(--text-faint)" }}>No block devices found.</div>
        )}
      </div>

      <div style={{ padding: 10, borderTop: "1px solid var(--border-soft)" }}>
        <button className="btn" style={{ width: "100%", justifyContent: "center" }} onClick={onOpenCompat}>
          <ShieldCheck size={14} />
          Compatibility checker
        </button>
      </div>
    </aside>
  );
}
