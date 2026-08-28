use std::path::{Path, PathBuf};
use std::sync::Mutex;

use tauri::{AppHandle, Emitter, Manager, RunEvent};

static PENDING_OPENED_PROJECTS: Mutex<Vec<String>> = Mutex::new(Vec::new());

pub fn is_4d_project_path(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| ext.eq_ignore_ascii_case("4dproject"))
}

fn normalize_path(path: PathBuf) -> String {
    path.to_string_lossy().replace('\\', "/")
}

pub fn queue_opened_project_paths(paths: impl IntoIterator<Item = PathBuf>) -> Vec<String> {
    let projects: Vec<String> = paths
        .into_iter()
        .filter(|path| is_4d_project_path(path))
        .map(normalize_path)
        .collect();

    if projects.is_empty() {
        return projects;
    }

    if let Ok(mut pending) = PENDING_OPENED_PROJECTS.lock() {
        for path in &projects {
            if !pending.iter().any(|existing| existing == path) {
                pending.push(path.clone());
            }
        }
    }

    projects
}

pub fn take_pending_opened_projects() -> Vec<String> {
    PENDING_OPENED_PROJECTS
        .lock()
        .map(|mut pending| pending.drain(..).collect())
        .unwrap_or_default()
}

pub fn collect_cli_project_paths() -> Vec<String> {
    let mut paths = Vec::new();
    for maybe_file in std::env::args().skip(1) {
        if maybe_file.starts_with('-') {
            continue;
        }

        let path = if let Ok(url) = tauri::Url::parse(&maybe_file) {
            match url.to_file_path() {
                Ok(file_path) => file_path,
                Err(()) => continue,
            }
        } else {
            PathBuf::from(maybe_file)
        };

        if is_4d_project_path(&path) {
            paths.push(path);
        }
    }
    queue_opened_project_paths(paths)
}

pub fn emit_opened_projects(app: &AppHandle, paths: &[String]) {
    if paths.is_empty() {
        return;
    }
    let _ = app.emit("ide-open-project", paths);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

pub fn handle_run_event(app: &AppHandle, event: &RunEvent) {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    if let RunEvent::Opened { urls } = event {
        let paths: Vec<PathBuf> = urls.iter().filter_map(|url| url.to_file_path().ok()).collect();
        let projects = queue_opened_project_paths(paths);
        emit_opened_projects(app, &projects);
    }

    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        let _ = (app, event);
    }
}

#[tauri::command]
pub fn take_opened_project_paths() -> Vec<String> {
    take_pending_opened_projects()
}
