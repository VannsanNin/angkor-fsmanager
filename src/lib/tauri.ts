import type { BlockDevice, FsSupportEntry } from "../types";

// Detect whether we're actually running inside the Tauri webview. When the
// UI is opened in a plain browser (e.g. `npm run dev` without `tauri dev`,
// for quick UI iteration) we fall back to mock data instead of crashing.
const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  if (!inTauri) {
    return mockInvoke(cmd, args) as Promise<T>;
  }
  const { invoke: tauriInvoke } = await import("@tauri-apps/api/core");
  return tauriInvoke<T>(cmd, args);
}

export const api = {
  listDisks: () => invoke<BlockDevice[]>("list_disks"),
  mountDevice: (device: string) => invoke<string>("mount_device", { device }),
  unmountDevice: (device: string) => invoke<void>("unmount_device", { device }),
  ejectDevice: (device: string) => invoke<void>("eject_device", { device }),
  formatDevice: (device: string, fstype: string, label: string) =>
    invoke<void>("format_device", { device, fstype, label }),
  repairFilesystem: (device: string, fstype: string) =>
    invoke<string>("repair_filesystem", { device, fstype }),
  checkFilesystemSupport: () => invoke<FsSupportEntry[]>("check_filesystem_support"),
  installSupportPackage: (pkg: string) => invoke<string>("install_support_package", { package: pkg }),
  getDeviceAttributes: (device: string) => invoke<string>("get_device_attributes", { device }),
};

// --- Mock backend, used only outside the Tauri shell ------------------

const mockDisks: BlockDevice[] = [
  {
    name: "nvme0n1",
    path: "/dev/nvme0n1",
    type: "disk",
    size: 512_110_190_592,
    fstype: null,
    label: null,
    uuid: null,
    mountpoint: null,
    mountpoints: [],
    removable: false,
    hotplug: false,
    readOnly: false,
    model: "Samsung SSD 980",
    vendor: null,
    tran: "nvme",
    fsused: null,
    fsavail: null,
    children: [
      {
        name: "nvme0n1p1",
        path: "/dev/nvme0n1p1",
        type: "part",
        size: 536_870_912,
        fstype: "vfat",
        label: "EFI",
        uuid: "AC12-3F09",
        mountpoint: "/boot/efi",
        mountpoints: ["/boot/efi"],
        removable: false,
        hotplug: false,
        readOnly: false,
        model: null,
        vendor: null,
        tran: null,
        fsused: 41_943_040,
        fsavail: 494_927_872,
        children: [],
      },
      {
        name: "nvme0n1p2",
        path: "/dev/nvme0n1p2",
        type: "part",
        size: 511_069_306_880,
        fstype: "ext4",
        label: "root",
        uuid: "8f2c9e5a-19a1-4e2a-9d3b-2c6f0b1a7e44",
        mountpoint: "/",
        mountpoints: ["/"],
        removable: false,
        hotplug: false,
        readOnly: false,
        model: null,
        vendor: null,
        tran: null,
        fsused: 128_849_018_880,
        fsavail: 356_223_303_680,
        children: [],
      },
    ],
  },
  {
    name: "sdb",
    path: "/dev/sdb",
    type: "disk",
    size: 64_023_257_088,
    fstype: null,
    label: null,
    uuid: null,
    mountpoint: null,
    mountpoints: [],
    removable: true,
    hotplug: true,
    readOnly: false,
    model: "Cruzer Blade",
    vendor: "SanDisk",
    tran: "usb",
    fsused: null,
    fsavail: null,
    children: [
      {
        name: "sdb1",
        path: "/dev/sdb1",
        type: "part",
        size: 64_005_500_928,
        fstype: "ntfs",
        label: "TRANSFER",
        uuid: "3E4C8A9B",
        mountpoint: null,
        mountpoints: [],
        removable: true,
        hotplug: true,
        readOnly: false,
        model: null,
        vendor: null,
        tran: null,
        fsused: null,
        fsavail: null,
        children: [],
      },
    ],
  },
];

const mockFsSupport: FsSupportEntry[] = [
  { id: "ext4", label: "ext4", canRead: true, canWrite: true, kernelSupported: true, toolsInstalled: true, missingPackages: [], notes: "Native Linux filesystem, full support out of the box." },
  { id: "ntfs", label: "NTFS", canRead: true, canWrite: true, kernelSupported: true, toolsInstalled: false, missingPackages: ["ntfs-3g"], notes: "Kernel ntfs3 driver (5.15+) or ntfs-3g in userspace, either gives full read/write." },
  { id: "exfat", label: "exFAT", canRead: false, canWrite: false, kernelSupported: false, toolsInstalled: false, missingPackages: ["exfatprogs"], notes: "Native kernel driver since Linux 5.7; exfatprogs supplies the userspace tools." },
  { id: "btrfs", label: "Btrfs", canRead: true, canWrite: true, kernelSupported: true, toolsInstalled: true, missingPackages: [], notes: "Native Linux filesystem with snapshot and subvolume support." },
  { id: "f2fs", label: "F2FS", canRead: true, canWrite: false, kernelSupported: true, toolsInstalled: false, missingPackages: ["f2fs-tools"], notes: "Flash-friendly filesystem; needs a 5.x+ kernel and f2fs-tools." },
];

function mockInvoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> {
  console.info(`[mock] ${cmd}`, args ?? {});
  switch (cmd) {
    case "list_disks":
      return Promise.resolve(mockDisks);
    case "check_filesystem_support":
      return Promise.resolve(mockFsSupport);
    case "mount_device":
      return Promise.resolve(`/media/user/${(args?.device as string)?.split("/").pop()}`);
    case "get_device_attributes":
      return Promise.resolve(`${args?.device}: UUID="mock-uuid" TYPE="ntfs"`);
    default:
      return Promise.resolve(undefined);
  }
}
