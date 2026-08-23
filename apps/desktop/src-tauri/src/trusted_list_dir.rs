use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

#[derive(serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TrustedDirEntryDto {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub size: Option<u64>,
    pub mtime: Option<i64>,
    pub ctime: Option<i64>,
    pub atime: Option<i64>,
    pub child_count: Option<u64>,
}

fn to_epoch_ms(time: SystemTime) -> Option<i64> {
    time.duration_since(UNIX_EPOCH)
        .ok()
        .and_then(|d| i64::try_from(d.as_millis()).ok())
}

fn allowed_roots(app: &tauri::AppHandle) -> Vec<PathBuf> {
    let resolver = app.path();
    let mut roots = Vec::new();
    if let Ok(p) = resolver.home_dir() {
        roots.push(p);
    }
    if let Ok(p) = resolver.desktop_dir() {
        roots.push(p);
    }
    if let Ok(p) = resolver.document_dir() {
        roots.push(p);
    }
    if let Ok(p) = resolver.download_dir() {
        roots.push(p);
    }
    roots
}

fn canonicalize_best_effort(path: &Path) -> Result<PathBuf, String> {
    fs::canonicalize(path).or_else(|_| {
        let parent = path.parent().ok_or_else(|| "invalid path".to_string())?;
        let name = path
            .file_name()
            .ok_or_else(|| "invalid path".to_string())?;
        let parent = fs::canonicalize(parent).map_err(|e| e.to_string())?;
        Ok(parent.join(name))
    })
}

fn is_under_root(path: &Path, roots: &[PathBuf]) -> bool {
    let Ok(canon) = canonicalize_best_effort(path) else {
        return false;
    };
    roots.iter().any(|root| {
        let Ok(root) = fs::canonicalize(root) else {
            return false;
        };
        canon.starts_with(&root)
    })
}

fn list_dir_blocking(path: &Path) -> Result<Vec<TrustedDirEntryDto>, String> {
    let mut out = Vec::new();
    let entries = fs::read_dir(path).map_err(|e| e.to_string())?;
    for entry in entries {
        let entry = entry.map_err(|e| e.to_string())?;
        let name = entry.file_name().to_string_lossy().into_owned();
        let child_path = entry.path();
        let meta = match entry.metadata() {
            Ok(m) => m,
            Err(_) => continue,
        };
        let is_dir = meta.is_dir();
        let child_count = if is_dir {
            fs::read_dir(&child_path)
                .ok()
                .map(|rd| rd.filter_map(|e| e.ok()).count() as u64)
        } else {
            None
        };
        out.push(TrustedDirEntryDto {
            name,
            path: child_path.to_string_lossy().into_owned(),
            is_dir,
            size: if is_dir { None } else { Some(meta.len()) },
            mtime: meta.modified().ok().and_then(to_epoch_ms),
            ctime: meta.created().ok().and_then(to_epoch_ms),
            atime: meta.accessed().ok().and_then(to_epoch_ms),
            child_count,
        });
    }
    out.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(out)
}

#[tauri::command]
pub async fn trusted_list_dir(
    app: tauri::AppHandle,
    path: String,
) -> Result<Vec<TrustedDirEntryDto>, String> {
    let roots = allowed_roots(&app);
    let requested = PathBuf::from(&path);
    if roots.is_empty() || !is_under_root(&requested, &roots) {
        return Err("path is outside the allowed filesystem".into());
    }
    tauri::async_runtime::spawn_blocking(move || list_dir_blocking(&requested))
        .await
        .map_err(|e| e.to_string())?
}
