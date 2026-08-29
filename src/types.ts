export interface BlockDevice {
  name: string;
  path: string;
  type: "disk" | "part" | "rom" | "loop" | "crypt" | string;
  size: number;
  fstype: string | null;
  label: string | null;
  uuid: string | null;
  mountpoint: string | null;
  mountpoints: string[];
  removable: boolean;
  hotplug: boolean;
  readOnly: boolean;
  model: string | null;
  vendor: string | null;
  tran: string | null; // "usb" | "sata" | "nvme" | "ata" | ...
  fsused: number | null;
  fsavail: number | null;
  children: BlockDevice[];
}

export interface FsSupportEntry {
  id: string;
  label: string;
  canRead: boolean;
  canWrite: boolean;
  kernelSupported: boolean;
  toolsInstalled: boolean;
  missingPackages: string[];
  notes: string;
}

export type ActionState =
  | { kind: "idle" }
  | { kind: "busy"; label: string }
  | { kind: "error"; message: string }
  | { kind: "success"; message: string };
