use serde::{Deserialize, Serialize};
use std::process::Command;

/// A single block device as reported by `lsblk`. Disks contain `children`
/// (their partitions); partitions have an empty `children` vec.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BlockDevice {
    pub name: String,
    pub path: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub size: u64,
    pub fstype: Option<String>,
    pub label: Option<String>,
    pub uuid: Option<String>,
    pub mountpoint: Option<String>,
    pub mountpoints: Vec<String>,
    pub removable: bool,
    pub hotplug: bool,
    pub read_only: bool,
    pub model: Option<String>,
    pub vendor: Option<String>,
    pub tran: Option<String>,
    pub fsused: Option<u64>,
    pub fsavail: Option<u64>,
    pub children: Vec<BlockDevice>,
}

fn as_str(v: &serde_json::Value) -> Option<String> {
    match v {
        serde_json::Value::String(s) if !s.is_empty() => Some(s.clone()),
        serde_json::Value::Number(n) => Some(n.to_string()),
        _ => None,
    }
}

fn as_u64(v: &serde_json::Value) -> u64 {
    match v {
        serde_json::Value::Number(n) => n.as_u64().unwrap_or(0),
        serde_json::Value::String(s) => s.parse::<u64>().unwrap_or(0),
        _ => 0,
    }
}

fn as_bool(v: &serde_json::Value) -> bool {
    match v {
        serde_json::Value::Bool(b) => *b,
        serde_json::Value::String(s) => s == "1" || s.eq_ignore_ascii_case("true"),
        serde_json::Value::Number(n) => n.as_i64().unwrap_or(0) != 0,
        _ => false,
    }
}

fn parse_node(v: &serde_json::Value) -> BlockDevice {
    let get = |k: &str| v.get(k).cloned().unwrap_or(serde_json::Value::Null);

    let mut mountpoints: Vec<String> = Vec::new();
    if let Some(arr) = v.get("mountpoints").and_then(|m| m.as_array()) {
        for item in arr {
            if let Some(s) = as_str(item) {
                mountpoints.push(s);
            }
        }
    }
    let single_mp = as_str(&get("mountpoint"));
    if mountpoints.is_empty() {
        if let Some(mp) = &single_mp {
            mountpoints.push(mp.clone());
        }
    }

    let children = v
        .get("children")
        .and_then(|c| c.as_array())
        .map(|arr| arr.iter().map(parse_node).collect())
        .unwrap_or_default();

    let name = as_str(&get("name")).unwrap_or_default();
    let path = as_str(&get("path")).unwrap_or_else(|| format!("/dev/{}", name));

    BlockDevice {
        name,
        path,
        kind: as_str(&get("type")).unwrap_or_else(|| "unknown".into()),
        size: as_u64(&get("size")),
        fstype: as_str(&get("fstype")),
        label: as_str(&get("label")),
        uuid: as_str(&get("uuid")),
        mountpoint: mountpoints.first().cloned(),
        mountpoints,
        removable: as_bool(&get("rm")),
        hotplug: as_bool(&get("hotplug")),
        read_only: as_bool(&get("ro")),
        model: as_str(&get("model")),
        vendor: as_str(&get("vendor")),
        tran: as_str(&get("tran")),
        fsused: v.get("fsused").map(as_u64),
        fsavail: v.get("fsavail").map(as_u64),
        children,
    }
}

/// Run `lsblk` in JSON mode with the columns we care about and return the
/// top-level devices (disks, loop devices, roms), each with their
/// partitions nested under `children`.
pub fn list_block_devices() -> Result<Vec<BlockDevice>, String> {
    let output = Command::new("lsblk")
        .args([
            "-J", // JSON output
            "-b", // sizes in bytes
            "-O", // all columns (we only read the ones we need)
        ])
        .output()
        .map_err(|e| format!("failed to run lsblk: {e}"))?;

    if !output.status.success() {
        return Err(format!(
            "lsblk exited with an error: {}",
            String::from_utf8_lossy(&output.stderr)
        ));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let json: serde_json::Value =
        serde_json::from_str(&stdout).map_err(|e| format!("failed to parse lsblk output: {e}"))?;

    let devices = json
        .get("blockdevices")
        .and_then(|d| d.as_array())
        .ok_or_else(|| "unexpected lsblk output shape".to_string())?;

    Ok(devices.iter().map(parse_node).collect())
}

/// Validate that a string looks like a real block device path, e.g.
/// `/dev/sdb1` or `/dev/nvme0n1p2`. This is the gate every command that
/// shells out with a device argument must pass through — it stops a
/// crafted device string from smuggling in flags or shell metacharacters.
pub fn validate_device_path(path: &str) -> Result<(), String> {
    if !path.starts_with("/dev/") {
        return Err("device path must start with /dev/".into());
    }
    let rest = &path[5..];
    if rest.is_empty()
        || !rest
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
    {
        return Err("device path contains invalid characters".into());
    }
    Ok(())
}
