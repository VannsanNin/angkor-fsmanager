import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { BlockDevice } from "../types";
import { formatBytes } from "../lib/format";

const FILESYSTEMS = [
  { id: "ext4", label: "ext4", hint: "Best default for Linux-only use" },
  { id: "ntfs", label: "NTFS", hint: "Widest Windows compatibility" },
  { id: "exfat", label: "exFAT", hint: "Cross-platform, no 4GB file limit" },
  { id: "vfat", label: "FAT32", hint: "Widest device compatibility, 4GB file limit" },
  { id: "btrfs", label: "Btrfs", hint: "Snapshots, checksums, subvolumes" },
  { id: "xfs", label: "XFS", hint: "Large volumes, high throughput" },
  { id: "f2fs", label: "F2FS", hint: "Optimized for flash storage" },
];

interface Props {
  partition: BlockDevice;
  busy: boolean;
  onConfirm: (fstype: string, label: string) => void;
  onCancel: () => void;
}

export default function FormatDialog({ partition, busy, onConfirm, onCancel }: Props) {
  const [fstype, setFstype] = useState(partition.fstype && FILESYSTEMS.some((f) => f.id === partition.fstype) ? partition.fstype : "ext4");
  const [label, setLabel] = useState(partition.label ?? "");
  const [confirmText, setConfirmText] = useState("");

  const canConfirm = confirmText.trim().toUpperCase() === "ERASE" && !busy;

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "#00000080", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}
      onClick={onCancel}
    >
      <div className="card" style={{ width: 420, padding: 20 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14 }}>
          <AlertTriangle size={18} color="var(--danger)" style={{ marginTop: 1, flex: "none" }} />
          <div>
            <div style={{ fontWeight: 700, fontSize: 14 }}>Format {partition.name}</div>
            <div className="mono" style={{ fontSize: 11, color: "var(--text-faint)", marginTop: 2 }}>
              {partition.path} · {formatBytes(partition.size)}
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 14, lineHeight: 1.5 }}>
          This permanently erases all data on this partition. This cannot be undone.
        </div>

        <label style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)" }}>Filesystem</label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 6, marginBottom: 14 }}>
          {FILESYSTEMS.map((fs) => (
            <button
              key={fs.id}
              onClick={() => setFstype(fs.id)}
              className="btn"
              style={{
                justifyContent: "flex-start",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 2,
                padding: "8px 10px",
                background: fstype === fs.id ? "var(--accent-dim)" : "var(--surface-2)",
                borderColor: fstype === fs.id ? "#8fa2ff66" : "var(--border)",
              }}
            >
              <span style={{ fontWeight: 700, fontSize: 12 }}>{fs.label}</span>
              <span style={{ fontSize: 10, color: "var(--text-faint)", whiteSpace: "normal", textAlign: "left" }}>{fs.hint}</span>
            </button>
          ))}
        </div>

        <label style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)" }}>Volume label (optional)</label>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ""))}
          placeholder="e.g. BACKUP"
          className="mono"
          style={{
            width: "100%",
            marginTop: 6,
            marginBottom: 14,
            padding: "8px 10px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border)",
            background: "var(--surface-2)",
            color: "var(--text)",
            fontSize: 12.5,
          }}
        />

        <label style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)" }}>
          Type <span className="mono" style={{ color: "var(--danger)" }}>ERASE</span> to confirm
        </label>
        <input
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          placeholder="ERASE"
          className="mono"
          style={{
            width: "100%",
            marginTop: 6,
            padding: "8px 10px",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border)",
            background: "var(--surface-2)",
            color: "var(--text)",
            fontSize: 12.5,
          }}
        />

        <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 18 }}>
          <button className="btn" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button className="btn btn-danger" onClick={() => onConfirm(fstype, label)} disabled={!canConfirm}>
            {busy ? "Formatting…" : "Erase & format"}
          </button>
        </div>
      </div>
    </div>
  );
}
