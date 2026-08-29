// Prevents an additional console window on Windows in release builds.
// (Irrelevant on Linux, but harmless to keep for cross-platform builds.)
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod disk;
mod fs_compat;

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            commands::list_disks,
            commands::mount_device,
            commands::unmount_device,
            commands::eject_device,
            commands::format_device,
            commands::repair_filesystem,
            commands::check_filesystem_support,
            commands::install_support_package,
            commands::get_device_attributes,
        ])
        .run(tauri::generate_context!())
        .expect("error while running the Filesystem & Disk Manager");
}
