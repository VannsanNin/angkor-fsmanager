# Filesystem & Disk Manager

A desktop module for the **Ubuntu Administration Center** — mount, unmount,
format, repair, and inspect disks across the filesystem types Ubuntu can
work with, backed by `udisks2` instead of raw `mount`/`mkfs` calls.

React + TypeScript frontend, Rust backend, packaged as a native Linux app
with Tauri 2.

## Filesystem coverage

| Filesystem   | Read | Write | Backing                          |
|--------------|:----:|:-----:|-----------------------------------|
| ext4/ext3/ext2 | ✅ | ✅ | Native kernel driver              |
| NTFS         | ✅   | ✅    | Kernel `ntfs3` (5.15+) or `ntfs-3g` |
| FAT32/FAT16  | ✅   | ✅    | Native kernel driver              |
| exFAT        | ✅   | ✅    | Kernel driver (5.7+) + `exfatprogs` |
| Btrfs        | ✅   | ✅    | Native kernel driver              |
| XFS          | ✅   | ✅    | Native kernel driver              |
| F2FS         | ✅   | ✅    | Kernel driver + `f2fs-tools`      |
| ISO9660      | ✅   | —     | Native (read-only by nature)      |
| UDF          | ✅   | ⚠️    | Native + `udftools`               |
| SquashFS     | ✅   | —     | Native (read-only by nature)      |
| NFS / SMB / SSHFS | ✅ | ⚠️ | `nfs-common` / `cifs-utils` / `sshfs` |

The in-app **Compatibility checker** reads `/proc/filesystems` and probes
for the userspace tools above at runtime, so it reflects the actual state
of the machine it's running on rather than a hardcoded table — and offers
a one-click `apt install` for anything missing.

## Architecture

![Angkor USB Flash Architecture](https://i.ibb.co/ksPbKK8r/Angkor-USB-Flash-Architecture.png)

**Why `udisksctl` instead of calling `mount`/`umount` directly:** it talks
to the `udisks2` system daemon, which already understands every filesystem
in the table above, handles polkit authorization for you, and won't let
the app quietly `mount` something outside `/media/$USER/...`. Everyday
mount/unmount/eject needs no root at all.

**Why `pkexec` for format and repair:** those genuinely need root (writing
a new filesystem superblock, running `e2fsck` on an unmounted block
device). `pkexec` pops the same native GNOME/KDE authorization dialog as
any other system tool — the app never collects or stores a password
itself.

**Input handling:** every command that takes a device path validates it
against `/dev/[a-zA-Z0-9_-]+` before it's ever passed to `Command::new`.
Filesystem types for `format_device` and `repair_filesystem` are matched
against a fixed whitelist in `commands.rs`, not passed through as raw
strings — so the frontend can never smuggle arbitrary flags into `mkfs`.
Everything is invoked with an explicit argument array (never a shell
string), so there's no shell-interpolation surface to begin with.

## Requirements

Build tooling:
- Node.js 18+ and npm
- Rust (stable) via [rustup](https://rustup.rs)
- Tauri's Linux system dependencies:
  ```bash
  sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget file \
    libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
  ```

Runtime, on the machine the app manages:
- `udisks2` and `policykit-1` (present on stock Ubuntu desktop; listed as
  `.deb` dependencies so a packaged install pulls them in automatically)
- Whichever `*fsprogs`/`*-tools` packages you want write support for —
  the Compatibility checker tells you exactly which are missing and
  installs them for you

## Getting started

```bash
npm install
npm run tauri dev
```

`npm run dev` alone (no Tauri shell) also works for fast UI iteration —
`src/lib/tauri.ts` detects it's not inside a Tauri webview and serves mock
disk data instead of real `invoke()` calls, so you can style and wire up
the UI without root or a spare USB stick.

## Building a release package

```bash
npm run tauri build
```

Produces a `.deb` and an `.appimage` under `src-tauri/target/release/bundle/`.

The bundled icons in `src-tauri/icons/` are placeholders (a simple mark in
the app's own accent colors). Swap them for real artwork and regenerate
the full icon set with:

```bash
npm run tauri icon path/to/source-icon.png
```

## Project layout

```
src/                      React frontend
  components/
    Sidebar.tsx            disk list, transport badges
    DiskOverview.tsx        segmented usage bar + eject
    PartitionCard.tsx       per-partition mount/format/repair actions
    FormatDialog.tsx        filesystem picker + "type ERASE" confirmation
    ConfirmDialog.tsx       generic destructive-action confirm
    CompatibilityPanel.tsx  fs support matrix + install-missing-package
    Toast.tsx
  lib/
    tauri.ts                invoke() wrapper + browser-preview mock data
    format.ts, fstype.ts    byte formatting, fs → color/category
  types.ts                  shared types, mirrors the Rust command payloads

src-tauri/                Rust backend
  src/
    main.rs                 command registration
    disk.rs                 lsblk parsing, device-path validation
    commands.rs              udisksctl / pkexec / mkfs / fsck invocations
    fs_compat.rs             /proc/filesystems + tool-presence detection
  capabilities/default.json  Tauri v2 IPC permission grant
  tauri.conf.json
```

## Suggested next steps

- Wire `mount_device` failures for a locked/BitLocker NTFS volume into a
  clearer "needs unlocking" state instead of a raw stderr string.
- Add a live udisks2 D-Bus subscription (via `zbus`) instead of the
  manual "Rescan" button, so plugging in a USB drive updates the sidebar
  without a click.
- Surface SMART health data (`smartctl -a`) per disk alongside the usage
  bar.
- A "safe eject" pre-flight that lists which processes still hold files
  open on the mount (`lsof +f -- /media/...`) before unmounting.
