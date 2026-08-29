use serde::{Deserialize, Serialize};
use std::fs;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FsSupportEntry {
    pub id: String,
    pub label: String,
    pub can_read: bool,
    pub can_write: bool,
    pub kernel_supported: bool,
    pub tools_installed: bool,
    /// Debian/Ubuntu package(s) that would need to be installed to unlock
    /// full support, if any are missing.
    pub missing_packages: Vec<String>,
    pub notes: String,
}

struct FsDef {
    id: &'static str,
    label: &'static str,
    kernel_modules: &'static [&'static str], // any match in /proc/filesystems counts
    write_tool: Option<&'static str>,         // mkfs.<x> or equivalent binary that proves write support
    check_tool: Option<&'static str>,         // fsck.<x> or equivalent
    packages: &'static [&'static str],
    read_only_by_nature: bool,
    notes: &'static str,
}

const DEFS: &[FsDef] = &[
    FsDef {
        id: "ext4",
        label: "ext4",
        kernel_modules: &["ext4"],
        write_tool: Some("mkfs.ext4"),
        check_tool: Some("e2fsck"),
        packages: &["e2fsprogs"],
        read_only_by_nature: false,
        notes: "Native Linux filesystem, full support out of the box.",
    },
    FsDef {
        id: "ext3",
        label: "ext3",
        kernel_modules: &["ext3", "ext4"],
        write_tool: Some("mkfs.ext3"),
        check_tool: Some("e2fsck"),
        packages: &["e2fsprogs"],
        read_only_by_nature: false,
        notes: "Native support via the ext4 driver.",
    },
    FsDef {
        id: "ext2",
        label: "ext2",
        kernel_modules: &["ext2", "ext4"],
        write_tool: Some("mkfs.ext2"),
        check_tool: Some("e2fsck"),
        packages: &["e2fsprogs"],
        read_only_by_nature: false,
        notes: "Native support via the ext4 driver.",
    },
    FsDef {
        id: "ntfs",
        label: "NTFS",
        kernel_modules: &["ntfs3", "ntfs"],
        write_tool: Some("mkfs.ntfs"),
        check_tool: Some("ntfsfix"),
        packages: &["ntfs-3g"],
        read_only_by_nature: false,
        notes: "Kernel ntfs3 driver (5.15+) or ntfs-3g in userspace, either gives full read/write.",
    },
    FsDef {
        id: "vfat",
        label: "FAT32 / FAT16",
        kernel_modules: &["vfat", "fat", "msdos"],
        write_tool: Some("mkfs.vfat"),
        check_tool: Some("fsck.vfat"),
        packages: &["dosfstools"],
        read_only_by_nature: false,
        notes: "Native Linux support.",
    },
    FsDef {
        id: "exfat",
        label: "exFAT",
        kernel_modules: &["exfat"],
        write_tool: Some("mkfs.exfat"),
        check_tool: Some("fsck.exfat"),
        packages: &["exfatprogs"],
        read_only_by_nature: false,
        notes: "Native kernel driver since Linux 5.7; exfatprogs supplies the userspace tools.",
    },
    FsDef {
        id: "btrfs",
        label: "Btrfs",
        kernel_modules: &["btrfs"],
        write_tool: Some("mkfs.btrfs"),
        check_tool: Some("btrfs"),
        packages: &["btrfs-progs"],
        read_only_by_nature: false,
        notes: "Native Linux filesystem with snapshot and subvolume support.",
    },
    FsDef {
        id: "xfs",
        label: "XFS",
        kernel_modules: &["xfs"],
        write_tool: Some("mkfs.xfs"),
        check_tool: Some("xfs_repair"),
        packages: &["xfsprogs"],
        read_only_by_nature: false,
        notes: "Native Linux filesystem, common on servers for large volumes.",
    },
    FsDef {
        id: "f2fs",
        label: "F2FS",
        kernel_modules: &["f2fs"],
        write_tool: Some("mkfs.f2fs"),
        check_tool: Some("fsck.f2fs"),
        packages: &["f2fs-tools"],
        read_only_by_nature: false,
        notes: "Flash-friendly filesystem; needs a 5.x+ kernel and f2fs-tools.",
    },
    FsDef {
        id: "iso9660",
        label: "ISO9660",
        kernel_modules: &["iso9660"],
        write_tool: None,
        check_tool: None,
        packages: &["genisoimage"],
        read_only_by_nature: true,
        notes: "CD/DVD/ISO image format — read-only by nature. genisoimage can author new images.",
    },
    FsDef {
        id: "udf",
        label: "UDF",
        kernel_modules: &["udf"],
        write_tool: Some("mkudffs"),
        check_tool: None,
        packages: &["udftools"],
        read_only_by_nature: false,
        notes: "Optical/removable media format; write support depends on the media and udftools.",
    },
    FsDef {
        id: "squashfs",
        label: "SquashFS",
        kernel_modules: &["squashfs"],
        write_tool: None,
        check_tool: None,
        packages: &["squashfs-tools"],
        read_only_by_nature: true,
        notes: "Used by Snap packages and live systems — read-only. squashfs-tools can build images offline.",
    },
    FsDef {
        id: "nfs",
        label: "NFS",
        kernel_modules: &["nfs", "nfs4"],
        write_tool: None,
        check_tool: None,
        packages: &["nfs-common"],
        read_only_by_nature: false,
        notes: "Network filesystem; read/write depends on the export's permissions on the server.",
    },
    FsDef {
        id: "cifs",
        label: "SMB / CIFS",
        kernel_modules: &["cifs"],
        write_tool: None,
        check_tool: None,
        packages: &["cifs-utils"],
        read_only_by_nature: false,
        notes: "Windows network shares; read/write depends on the share's ACL.",
    },
    FsDef {
        id: "sshfs",
        label: "SSHFS",
        kernel_modules: &["fuse"],
        write_tool: None,
        check_tool: None,
        packages: &["sshfs"],
        read_only_by_nature: false,
        notes: "FUSE-based remote filesystem over SSH; read/write depends on remote permissions.",
    },
];

fn proc_filesystems() -> String {
    fs::read_to_string("/proc/filesystems").unwrap_or_default()
}

fn tool_exists(bin: &str) -> bool {
    which::which(bin).is_ok()
}

/// Build the full compatibility matrix by cross-referencing
/// `/proc/filesystems` (kernel support) against installed userspace
/// tools (`which mkfs.xfs`, etc). This is what the "Compatibility
/// Checker" panel in the UI renders.
pub fn check_all() -> Vec<FsSupportEntry> {
    let procfs = proc_filesystems();

    DEFS.iter()
        .map(|def| {
            let kernel_supported = def
                .kernel_modules
                .iter()
                .any(|m| procfs.lines().any(|line| line.trim_end() == *m || line.ends_with(m)));

            let write_tool_present = def.write_tool.map(tool_exists).unwrap_or(false);
            let check_tool_present = def.check_tool.map(tool_exists).unwrap_or(true);
            let tools_installed = if def.read_only_by_nature {
                true
            } else {
                write_tool_present && check_tool_present
            };

            let can_read = kernel_supported;
            let can_write = if def.read_only_by_nature {
                false
            } else {
                kernel_supported && write_tool_present
            };

            let mut missing_packages = Vec::new();
            if !tools_installed {
                for p in def.packages {
                    missing_packages.push(p.to_string());
                }
            }

            FsSupportEntry {
                id: def.id.to_string(),
                label: def.label.to_string(),
                can_read,
                can_write,
                kernel_supported,
                tools_installed,
                missing_packages,
                notes: def.notes.to_string(),
            }
        })
        .collect()
}

/// Whitelisted packages this app is allowed to ask `apt` to install.
/// Never pass a user- or frontend-supplied string straight to a shell —
/// this list is the only thing `install_support_package` will accept.
pub fn is_installable_package(name: &str) -> bool {
    DEFS.iter().any(|d| d.packages.contains(&name))
}
