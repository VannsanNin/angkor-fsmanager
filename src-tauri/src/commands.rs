use crate::disk::{self, BlockDevice};
use crate::fs_compat::{self, FsSupportEntry};
use std::process::Command;

/// Filesystems we allow `format_device` to create. Keeping this as an
/// explicit whitelist (rather than trusting whatever string the UI sends)
/// means a compromised or buggy frontend can never turn into an arbitrary
/// `mkfs.<anything>` call.
const FORMATTABLE: &[(&str, &str)] = &[
    ("ext4", "mkfs.ext4"),
    ("ext3", "mkfs.ext3"),
    ("ext2", "mkfs.ext2"),
    ("ntfs", "mkfs.ntfs"),
    ("vfat", "mkfs.vfat"),
    ("exfat", "mkfs.exfat"),
    ("btrfs", "mkfs.btrfs"),
    ("xfs", "mkfs.xfs"),
    ("f2fs", "mkfs.f2fs"),
];

const REPAIRABLE: &[(&str, &str)] = &[
    ("ext4", "e2fsck"),
    ("ext3", "e2fsck"),
    ("ext2", "e2fsck"),
    ("ntfs", "ntfsfix"),
    ("vfat", "fsck.vfat"),
    ("exfat", "fsck.exfat"),
    ("xfs", "xfs_repair"),
    ("btrfs", "btrfs"),
    ("f2fs", "fsck.f2fs"),
];

fn run(cmd: &str, args: &[&str]) -> Result<String, String> {
    let output = Command::new(cmd)
        .args(args)
        .output()
        .map_err(|e| format!("failed to run {cmd}: {e}"))?;

    if output.status.success() {
        Ok(String::from_utf8_lossy(&output.stdout).trim().to_string())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr);
        let stdout = String::from_utf8_lossy(&output.stdout);
        Err(if !stderr.trim().is_empty() {
            stderr.trim().to_string()
        } else {
            stdout.trim().to_string()
        })
    }
}

/// List every disk and its partitions.
#[tauri::command]
pub fn list_disks() -> Result<Vec<BlockDevice>, String> {
    disk::list_block_devices()
}

/// Mount a device via `udisksctl`, which talks to the udisks2 daemon over
/// D-Bus and handles polkit authorization itself — no root/pkexec needed
/// for a normal removable-media mount. Returns the resulting mount point.
#[tauri::command]
pub fn mount_device(device: String) -> Result<String, String> {
    disk::validate_device_path(&device)?;
    let out = run("udisksctl", &["mount", "-b", &device])?;
    // udisksctl prints e.g. "Mounted /dev/sdb1 at /media/user/LABEL"
    Ok(out
        .split(" at ")
        .nth(1)
        .unwrap_or(&out)
        .trim_end_matches('.')
        .to_string())
}

#[tauri::command]
pub fn unmount_device(device: String) -> Result<(), String> {
    disk::validate_device_path(&device)?;
    run("udisksctl", &["unmount", "-b", &device])?;
    Ok(())
}

/// Power off (spin down / safely remove) a whole disk, e.g. before
/// unplugging a USB drive.
#[tauri::command]
pub fn eject_device(device: String) -> Result<(), String> {
    disk::validate_device_path(&device)?;
    run("udisksctl", &["power-off", "-b", &device])?;
    Ok(())
}

/// Format a device with one of the whitelisted filesystems. This is
/// destructive and requires root, so it goes through `pkexec`, which
/// shows the user a native polkit authorization prompt — the app itself
/// never asks for or handles a password.
#[tauri::command]
pub fn format_device(device: String, fstype: String, label: String) -> Result<(), String> {
    disk::validate_device_path(&device)?;

    let mkfs_bin = FORMATTABLE
        .iter()
        .find(|(id, _)| *id == fstype)
        .map(|(_, bin)| *bin)
        .ok_or_else(|| format!("unsupported or non-whitelisted filesystem: {fstype}"))?;

    if !label.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-') {
        return Err("label may only contain letters, numbers, - and _".into());
    }

    // Best-effort unmount first — but do NOT swallow a failure silently:
    // mkfs tools refuse to write to a mounted filesystem, and mkfs.ext4 in
    // particular exits 0 while doing nothing, which would produce a false
    // "Formatted" success to the user. If we can't unmount and the device
    // is still mounted, stop and say so.
    if run("udisksctl", &["unmount", "-b", &device]).is_err()
        && run("findmnt", &["-n", "-o", "TARGET", &device]).is_ok()
    {
        return Err(format!(
            "{device} is still mounted and could not be unmounted (a file may be open on it); close it and try again"
        ));
    }

    let label_flag: &str = match fstype.as_str() {
        "ntfs" | "vfat" | "exfat" => "-n",
        "ext4" | "ext3" | "ext2" | "btrfs" | "xfs" | "f2fs" => "-L",
        _ => "-L",
    };

    // Force flags: without them some mkfs variants refuse to overwrite an
    // existing filesystem of the same type (e2fsprogs asks for -F, mkfs.fat
    // for -I). The device was unmounted above, so this is safe.
    let force_flag: Option<&str> = match fstype.as_str() {
        "ext4" | "ext3" | "ext2" => Some("-F"),
        "vfat" => Some("-I"),
        _ => None,
    };

    let mut args: Vec<&str> = Vec::new();
    if let Some(flag) = force_flag {
        args.push(flag);
    }
    args.push(mkfs_bin);
    if !label.is_empty() {
        args.push(label_flag);
        args.push(&label);
    }
    args.push(&device);

    let mut pkexec_args = vec!["pkexec"];
    pkexec_args.extend(args.iter());

    run(pkexec_args[0], &pkexec_args[1..])?;

    // The kernel/udev still holds the OLD filesystem type in its cache
    // (which is what lsblk-as-a-user and udisks read), so a fresh format is
    // invisible and an immediate re-mount fails with "wrong fs type". Force
    // a root re-probe so the app's next scan (and any subsequent mount) sees
    // the new filesystem right away.
    if let Some(dev_name) = device.rsplit('/').next().filter(|n| !n.is_empty()) {
        let _ = run(
            "pkexec",
            &[
                "udevadm",
                "trigger",
                "--subsystem-match=block",
                "--action=change",
                "--sysname-match",
                dev_name,
            ],
        );
        let _ = run("pkexec", &["udevadm", "settle"]);
    }
    Ok(())
}

/// Run the filesystem-appropriate check/repair tool. Also goes through
/// `pkexec` since a filesystem check needs to read the raw block device.
#[tauri::command]
pub fn repair_filesystem(device: String, fstype: String) -> Result<String, String> {
    disk::validate_device_path(&device)?;

    let tool = REPAIRABLE
        .iter()
        .find(|(id, _)| *id == fstype)
        .map(|(_, bin)| *bin)
        .ok_or_else(|| format!("no repair tool available for filesystem: {fstype}"))?;

    let _ = run("udisksctl", &["unmount", "-b", &device]);

    let args: Vec<&str> = match tool {
        "e2fsck" => vec!["e2fsck", "-fy", &device],
        "ntfsfix" => vec!["ntfsfix", &device],
        "fsck.vfat" => vec!["fsck.vfat", "-ay", &device],
        "fsck.exfat" => vec!["fsck.exfat", &device],
        "xfs_repair" => vec!["xfs_repair", &device],
        "btrfs" => vec!["btrfs", "check", "--repair", &device],
        "fsck.f2fs" => vec!["fsck.f2fs", "-f", &device],
        _ => return Err("unrecognized repair tool".into()),
    };

    let mut pkexec_args = vec!["pkexec"];
    pkexec_args.extend(args.iter());
    run(pkexec_args[0], &pkexec_args[1..])
}

/// Cross-reference /proc/filesystems and installed userspace tools to
/// build the compatibility matrix shown in the UI.
#[tauri::command]
pub fn check_filesystem_support() -> Vec<FsSupportEntry> {
    fs_compat::check_all()
}

/// Install a missing filesystem support package via apt, gated to the
/// package whitelist derived from the compatibility matrix.
#[tauri::command]
pub fn install_support_package(package: String) -> Result<String, String> {
    if !fs_compat::is_installable_package(&package) {
        return Err(format!("'{package}' is not an installable package"));
    }
    run("pkexec", &["apt-get", "install", "-y", &package])
}

/// Raw `blkid` output for a single device — used for the "advanced
/// details" expandable section in the UI. `blkid` must probe the raw block
/// device, which is root-only access, so it goes through `pkexec` (the
/// same polkit prompt as format/repair) instead of running as the
/// unprivileged app user and failing with "Permission denied".
#[tauri::command]
pub fn get_device_attributes(device: String) -> Result<String, String> {
    disk::validate_device_path(&device)?;
    run("pkexec", &["blkid", &device])
}
