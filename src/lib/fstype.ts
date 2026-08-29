export type FsCategory = "linux" | "windows" | "flash" | "optical" | "network" | "unknown";

const CATEGORY_BY_FSTYPE: Record<string, FsCategory> = {
  ext4: "linux",
  ext3: "linux",
  ext2: "linux",
  btrfs: "linux",
  xfs: "linux",
  ntfs: "windows",
  vfat: "windows",
  fat32: "windows",
  fat16: "windows",
  exfat: "flash",
  f2fs: "flash",
  iso9660: "optical",
  udf: "optical",
  squashfs: "optical",
  nfs: "network",
  nfs4: "network",
  cifs: "network",
  smb: "network",
  fuse: "network",
};

export function fsCategory(fstype: string | null): FsCategory {
  if (!fstype) return "unknown";
  return CATEGORY_BY_FSTYPE[fstype.toLowerCase()] ?? "unknown";
}

export const CATEGORY_COLOR: Record<FsCategory, string> = {
  linux: "#8fa2ff",
  windows: "#f0b74e",
  flash: "#4fd48c",
  optical: "#c792ea",
  network: "#f2685f",
  unknown: "#3a4051",
};

export function fsColor(fstype: string | null): string {
  return CATEGORY_COLOR[fsCategory(fstype)];
}
