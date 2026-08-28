use std::path::{Path, PathBuf};
use std::process::Command;

/// Resolve a tool4d path to the actual executable.
/// Accepts a direct binary path or a macOS `.app` bundle directory.
pub fn resolve_tool4d_executable(path: &str) -> Option<PathBuf> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return None;
    }

    let path = Path::new(trimmed);
    if path.is_file() {
        return Some(path.to_path_buf());
    }

    if !path.is_dir() {
        return None;
    }

    let default = path.join("Contents/MacOS/tool4d");
    if default.is_file() {
        return Some(default);
    }

    if let Some(stem) = path.file_stem() {
        let named = path.join("Contents/MacOS").join(stem);
        if named.is_file() {
            return Some(named);
        }
    }

    let direct = path.join("tool4d");
    if direct.is_file() {
        return Some(direct);
    }

    None
}

pub fn read_tool4d_version(path: &str) -> Option<String> {
    let output = Command::new(path).arg("--version").output().ok()?;
    if !output.status.success() {
        return None;
    }
    Some(String::from_utf8_lossy(&output.stdout).trim().to_string())
}

pub fn is_valid_tool4d_path(path: &str) -> bool {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return true;
    }
    resolve_tool4d_executable(trimmed)
        .and_then(|resolved| read_tool4d_version(resolved.to_str()?))
        .is_some()
}

pub fn resolve_configured_tool4d(configured: Option<String>) -> Result<String, String> {
    if let Some(path) = configured {
        let trimmed = path.trim();
        if !trimmed.is_empty() {
            let resolved = resolve_tool4d_executable(trimmed)
                .ok_or_else(|| format!("invalid tool4d path: {trimmed}"))?;
            return Ok(resolved.to_string_lossy().into_owned());
        }
    }
    discover_tool4d_default()
}

pub fn discover_tool4d_default() -> Result<String, String> {
    if let Ok(path) = std::env::var("TOOL4D_BIN") {
        if let Some(resolved) = resolve_tool4d_executable(&path) {
            return Ok(resolved.to_string_lossy().into_owned());
        }
    }

    for candidate in candidate_tool4d_paths() {
        if let Some(resolved) = resolve_tool4d_executable(&candidate) {
            if read_tool4d_version(resolved.to_str().unwrap_or_default()).is_some() {
                return Ok(resolved.to_string_lossy().into_owned());
            }
        }
    }

    Err("tool4d not found".into())
}

pub fn find_tool4d() -> Option<String> {
    discover_tool4d_default().ok()
}

fn candidate_tool4d_paths() -> Vec<String> {
    vec![
        "tool4d".into(),
        "/Applications/4D.app".into(),
        "/Applications/4D Server.app".into(),
        "/Applications/4D.app/Contents/MacOS/tool4d".into(),
        "/Applications/4D Server.app/Contents/MacOS/tool4d".into(),
    ]
}
