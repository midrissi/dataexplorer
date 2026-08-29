//! Directory watchers for unpacked extension auto-reload.

use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use notify::{EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FsChangePayload {
    pub path: String,
    #[serde(rename = "type")]
    pub change_type: String,
}

pub struct WatchRegistry {
    inner: Mutex<WatchInner>,
}

struct WatchInner {
    next_id: u64,
    watchers: HashMap<u64, RecommendedWatcher>,
}

impl Default for WatchRegistry {
    fn default() -> Self {
        Self {
            inner: Mutex::new(WatchInner {
                next_id: 1,
                watchers: HashMap::new(),
            }),
        }
    }
}

fn change_type(kind: &EventKind) -> &'static str {
    match kind {
        EventKind::Create(_) => "created",
        EventKind::Remove(_) => "deleted",
        EventKind::Modify(_) => "changed",
        _ => "changed",
    }
}

#[tauri::command]
pub fn watch_path(
    app: AppHandle,
    path: String,
    registry: State<'_, WatchRegistry>,
) -> Result<u64, String> {
    let watch_root = PathBuf::from(&path);
    if !watch_root.exists() {
        return Err(format!("Path not found: {path}"));
    }

    let app_for_cb = app.clone();
    let root_for_filter = watch_root.clone();
    let mut watcher = notify::recommended_watcher(move |res: Result<notify::Event, notify::Error>| {
        let Ok(event) = res else { return };
        let kind = change_type(&event.kind);
        for p in event.paths {
            let normalized = p.to_string_lossy().replace('\\', "/");
            let root = root_for_filter.to_string_lossy().replace('\\', "/");
            if !normalized.starts_with(&root) && p != root_for_filter {
                continue;
            }
            let _ = app_for_cb.emit(
                "ide-fs-change",
                FsChangePayload {
                    path: normalized,
                    change_type: kind.to_string(),
                },
            );
        }
    })
    .map_err(|e| format!("watch create: {e}"))?;

    watcher
        .watch(Path::new(&path), RecursiveMode::Recursive)
        .map_err(|e| format!("watch {path}: {e}"))?;

    let mut inner = registry.inner.lock().map_err(|_| "watch registry lock")?;
    let id = inner.next_id;
    inner.next_id += 1;
    inner.watchers.insert(id, watcher);
    Ok(id)
}

#[tauri::command]
pub fn unwatch_path(watch_id: u64, registry: State<'_, WatchRegistry>) -> Result<(), String> {
    let mut inner = registry.inner.lock().map_err(|_| "watch registry lock")?;
    inner.watchers.remove(&watch_id);
    Ok(())
}
