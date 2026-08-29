export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exp);
  return `${value.toFixed(exp === 0 ? 0 : value < 10 ? 2 : 1)} ${units[exp]}`;
}

export function transportLabel(tran: string | null): string {
  switch (tran) {
    case "usb":
      return "USB";
    case "nvme":
      return "NVMe";
    case "sata":
      return "SATA";
    case "ata":
      return "ATA";
    case "sas":
      return "SAS";
    default:
      return tran ? tran.toUpperCase() : "";
  }
}
