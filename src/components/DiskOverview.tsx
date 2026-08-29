import { Power, Usb, HardDrive } from "lucide-react";
import type { BlockDevice } from "../types";
import { formatBytes, transportLabel } from "../lib/format";
import { fsColor } from "../lib/fstype";

interface Props {
  disk: BlockDevice;
  onEject: () => void;
  ejecting: boolean;
}

export default function DiskOverview({ disk, onEject, ejecting }: Props) {
  // Whole-disk filesystems (e.g. a USB stick written directly, no partition
  // table) have no `children` but the device itself carries the filesystem —
  // treat that space as used instead of "unallocated".
  const isWholeFs = disk.children.length === 0 && !!disk.fstype;
  const allocated = isWholeFs ? disk.size : disk.children.reduce((sum, c) => sum + c.size, 0);
  const free = Math.max(disk.size - allocated, 0);

  const segments = isWholeFs
    ? [
        {
          key: disk.path,
          width: 100,
          color: fsColor(disk.fstype),
          title: `${disk.name} · ${disk.fstype} · ${formatBytes(disk.size)}`,
        },
      ]
    : [
        ...disk.children.map((c) => ({
          key: c.path,
          width: (c.size / disk.size) * 100,
          color: fsColor(c.fstype),
          title: `${c.name} · ${c.fstype ?? "unknown"} · ${formatBytes(c.size)}`,
        })),
        ...(free > 0
          ? [
              {
                key: "__free",
                width: (free / disk.size) * 100,
                color: "transparent",
                title: `Unallocated · ${formatBytes(free)}`,
                free: true,
              },
            ]
          : []),
      ];

  return (
    <div className="card" style={{ padding: 18, marginBottom: 16 }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
        <div style={{ display: "flex", gap: 12 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 9,
              background: "var(--surface-2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "none",
            }}
          >
            {disk.tran === "usb" || disk.removable ? (
              <Usb size={17} color="var(--accent-text)" />
            ) : (
              <HardDrive size={17} color="var(--accent-text)" />
            )}
          </div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{disk.model || disk.name}</div>
            <div className="mono" style={{ fontSize: 11.5, color: "var(--text-faint)", marginTop: 2 }}>
              {disk.path} · {formatBytes(disk.size)}
              {disk.tran && ` · ${transportLabel(disk.tran)}`}
              {disk.vendor ? ` · ${disk.vendor}` : ""}
            </div>
          </div>
        </div>

        {(disk.removable || disk.tran === "usb") && (
          <button className="btn" onClick={onEject} disabled={ejecting}>
            <Power size={13} />
            {ejecting ? "Ejecting…" : "Safely eject"}
          </button>
        )}
      </div>

      <div
        style={{
          marginTop: 16,
          display: "flex",
          height: 22,
          borderRadius: 6,
          overflow: "hidden",
          border: "1px solid var(--border)",
          background: "var(--surface-2)",
        }}
        title="Disk layout, drawn to scale"
      >
        {segments.map((seg) => (
          <div
            key={seg.key}
            title={seg.title}
            style={{
              width: `${seg.width}%`,
              minWidth: seg.width > 0 ? 2 : 0,
              background: seg.color,
              backgroundImage:
                "free" in seg && seg.free
                  ? "repeating-linear-gradient(135deg, var(--border) 0, var(--border) 1px, transparent 1px, transparent 6px)"
                  : undefined,
              borderRight: "1px solid var(--bg)",
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 8 }}>
        {isWholeFs ? (
          <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: "var(--text-faint)" }}>
            <span className="dot" style={{ background: fsColor(disk.fstype) }} />
            {disk.fstype} (whole disk)
          </div>
        ) : (
          <>
            {disk.children.map((c) => (
              <div key={c.path} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: "var(--text-faint)" }}>
                <span className="dot" style={{ background: fsColor(c.fstype) }} />
                {c.name}
              </div>
            ))}
            {free > 0 && (
              <div style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10.5, color: "var(--text-faint)" }}>
                <span className="dot" style={{ background: "var(--border)" }} />
                unallocated
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
