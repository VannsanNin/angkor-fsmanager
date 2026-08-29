import { useCallback, useEffect, useState } from "react";
import { HardDrive } from "lucide-react";
import Sidebar from "./components/Sidebar";
import DiskOverview from "./components/DiskOverview";
import PartitionCard from "./components/PartitionCard";
import FormatDialog from "./components/FormatDialog";
import ConfirmDialog from "./components/ConfirmDialog";
import CompatibilityPanel from "./components/CompatibilityPanel";
import Toast from "./components/Toast";
import type { BlockDevice, FsSupportEntry } from "./types";
import { api } from "./lib/tauri";

type ToastState = { kind: "success" | "error"; message: string } | null;

export default function App() {
  const [disks, setDisks] = useState<BlockDevice[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyDevice, setBusyDevice] = useState<string | null>(null);
  const [ejectingDevice, setEjectingDevice] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState>(null);

  const [formatTarget, setFormatTarget] = useState<BlockDevice | null>(null);
  const [repairTarget, setRepairTarget] = useState<BlockDevice | null>(null);

  const [compatOpen, setCompatOpen] = useState(false);
  const [compatEntries, setCompatEntries] = useState<FsSupportEntry[]>([]);
  const [compatLoading, setCompatLoading] = useState(false);
  const [installing, setInstalling] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listDisks();
      setDisks(list);
      setSelected((prev) =>
        prev && list.some((d) => d.path === prev)
          ? prev
          : (list.find((d) => d.type !== "loop") ?? list[0])?.path ?? null
      );
    } catch (e) {
      setToast({ kind: "error", message: `Could not list devices: ${e}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Hotplug: poll silently every 4s so a USB stick that's plugged (or
  // unplugged) shows up without a manual rescan. Unlike `refresh`, this
  // never flashes the loading spinner or clobbers the current selection.
  useEffect(() => {
    const t = setInterval(async () => {
      try {
        const list = await api.listDisks();
        setDisks(list);
        setSelected((prev) =>
          prev && list.some((d) => d.path === prev)
            ? prev
            : (list.find((d) => d.type !== "loop") ?? list[0])?.path ?? null
        );
      } catch {
        /* transient failure — try again next tick */
      }
    }, 4000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  const selectedDisk = disks.find((d) => d.path === selected) ?? null;

  async function handleMount(partition: BlockDevice) {
    setBusyDevice(partition.path);
    try {
      const mountPoint = await api.mountDevice(partition.path);
      setToast({ kind: "success", message: `Mounted ${partition.name} at ${mountPoint}` });
      await refresh();
    } catch (e) {
      setToast({ kind: "error", message: `Mount failed: ${e}` });
    } finally {
      setBusyDevice(null);
    }
  }

  async function handleUnmount(partition: BlockDevice) {
    setBusyDevice(partition.path);
    try {
      await api.unmountDevice(partition.path);
      setToast({ kind: "success", message: `Unmounted ${partition.name}` });
      await refresh();
    } catch (e) {
      setToast({ kind: "error", message: `Unmount failed: ${e}` });
    } finally {
      setBusyDevice(null);
    }
  }

  async function handleEject(disk: BlockDevice) {
    setEjectingDevice(disk.path);
    try {
      await api.ejectDevice(disk.path);
      setToast({ kind: "success", message: `${disk.model || disk.name} is safe to unplug` });
      await refresh();
    } catch (e) {
      setToast({ kind: "error", message: `Eject failed: ${e}` });
    } finally {
      setEjectingDevice(null);
    }
  }

  async function handleFormatConfirm(fstype: string, label: string) {
    if (!formatTarget) return;
    setBusyDevice(formatTarget.path);
    try {
      await api.formatDevice(formatTarget.path, fstype, label);
      setToast({ kind: "success", message: `Formatted ${formatTarget.name} as ${fstype}` });
      setFormatTarget(null);
      await refresh();
    } catch (e) {
      setToast({ kind: "error", message: `Format failed: ${e}` });
    } finally {
      setBusyDevice(null);
    }
  }

  async function handleRepairConfirm() {
    if (!repairTarget || !repairTarget.fstype) return;
    setBusyDevice(repairTarget.path);
    try {
      const output = await api.repairFilesystem(repairTarget.path, repairTarget.fstype);
      setToast({ kind: "success", message: output ? `Repair finished: ${output.slice(0, 140)}` : `Repair finished for ${repairTarget.name}` });
      setRepairTarget(null);
      await refresh();
    } catch (e) {
      setToast({ kind: "error", message: `Repair failed: ${e}` });
    } finally {
      setBusyDevice(null);
    }
  }

  async function openCompat() {
    setCompatOpen(true);
    setCompatLoading(true);
    try {
      const entries = await api.checkFilesystemSupport();
      setCompatEntries(entries);
    } catch (e) {
      setToast({ kind: "error", message: `Could not check compatibility: ${e}` });
    } finally {
      setCompatLoading(false);
    }
  }

  async function handleInstall(pkg: string) {
    setInstalling(pkg);
    try {
      await api.installSupportPackage(pkg);
      setToast({ kind: "success", message: `Installed ${pkg}` });
      const entries = await api.checkFilesystemSupport();
      setCompatEntries(entries);
    } catch (e) {
      setToast({ kind: "error", message: `Install failed: ${e}` });
    } finally {
      setInstalling(null);
    }
  }

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <Sidebar
        disks={disks}
        selected={selected}
        onSelect={setSelected}
        onRefresh={refresh}
        onOpenCompat={openCompat}
        loading={loading}
      />

      <main style={{ flex: 1, overflowY: "auto", padding: 20 }}>
        {!selectedDisk ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "100%", color: "var(--text-faint)" }}>
            <HardDrive size={28} style={{ marginBottom: 10 }} />
            <div style={{ fontSize: 13 }}>{loading ? "Scanning devices…" : "No device selected"}</div>
          </div>
        ) : (
          <>
            <DiskOverview disk={selectedDisk} onEject={() => handleEject(selectedDisk)} ejecting={ejectingDevice === selectedDisk.path} />

            <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-faint)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 8 }}>
              Partitions
            </div>

            {selectedDisk.children.length === 0 ? (
              selectedDisk.type !== "loop" && (selectedDisk.fstype || selectedDisk.mountpoint || selectedDisk.removable) ? (
                <>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-faint)", textTransform: "uppercase", letterSpacing: "0.04em", marginBottom: 8 }}>
                    Whole-disk filesystem
                  </div>
                  <PartitionCard
                    partition={selectedDisk}
                    busy={busyDevice === selectedDisk.path}
                    onMount={() => handleMount(selectedDisk)}
                    onUnmount={() => handleUnmount(selectedDisk)}
                    onFormatRequest={() => setFormatTarget(selectedDisk)}
                    onRepairRequest={() => setRepairTarget(selectedDisk)}
                  />
                </>
              ) : (
                <div className="card" style={{ padding: 20, fontSize: 12.5, color: "var(--text-faint)", textAlign: "center" }}>
                  No partitions on this device.
                </div>
              )
            ) : (
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 12 }}>
                {selectedDisk.children.map((partition) => (
                  <PartitionCard
                    key={partition.path}
                    partition={partition}
                    busy={busyDevice === partition.path}
                    onMount={() => handleMount(partition)}
                    onUnmount={() => handleUnmount(partition)}
                    onFormatRequest={() => setFormatTarget(partition)}
                    onRepairRequest={() => setRepairTarget(partition)}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      {formatTarget && (
        <FormatDialog
          partition={formatTarget}
          busy={busyDevice === formatTarget.path}
          onConfirm={handleFormatConfirm}
          onCancel={() => setFormatTarget(null)}
        />
      )}

      {repairTarget && (
        <ConfirmDialog
          title={`Repair ${repairTarget.name}?`}
          description={`Runs the ${repairTarget.fstype} check/repair tool on ${repairTarget.path}. The partition will be unmounted first. This is generally safe but always keep a backup before repairing a filesystem.`}
          confirmLabel="Run repair"
          busy={busyDevice === repairTarget.path}
          onConfirm={handleRepairConfirm}
          onCancel={() => setRepairTarget(null)}
        />
      )}

      {compatOpen && (
        <CompatibilityPanel
          entries={compatEntries}
          loading={compatLoading}
          installing={installing}
          onInstall={handleInstall}
          onClose={() => setCompatOpen(false)}
        />
      )}

      {toast && <Toast kind={toast.kind} message={toast.message} onDismiss={() => setToast(null)} />}
    </div>
  );
}
