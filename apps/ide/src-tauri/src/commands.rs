use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use tauri_plugin_dialog::DialogExt;

use crate::lsp::{is_lsp_session_alive, send_lsp_message, start_lsp_session, stop_lsp_session};
use crate::state::{AppState, LspSessionEntry};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LspStartOptions {
    pub project_file_path: String,
    pub tool4d_path: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionResponse {
    pub session_id: String,
    pub port: u16,
    pub reused: bool,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
#[allow(dead_code)]
pub struct DebugLaunchConfig {
    pub r#type: String,
    pub request: String,
    pub name: String,
    pub project: Option<String>,
    pub program: Option<String>,
    pub exec: Option<String>,
    pub port: Option<u16>,
    pub exec_args: Option<Vec<String>>,
}

#[tauri::command]
pub fn get_home_dir() -> Option<String> {
    #[cfg(windows)]
    {
        std::env::var("USERPROFILE").ok()
    }
    #[cfg(not(windows))]
    {
        std::env::var("HOME").ok()
    }
}

#[tauri::command]
pub async fn pick_project_file(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let picked = app
        .dialog()
        .file()
        .add_filter("4D Project", &["4DProject"])
        .blocking_pick_file();
    Ok(picked.map(|p| {
        let fallback = p.to_string();
        p.into_path()
            .map(|path| path.to_string_lossy().into_owned())
            .unwrap_or(fallback)
    }))
}

#[tauri::command]
pub async fn pick_directory(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let picked = app
        .dialog()
        .file()
        .set_title("Select extension folder")
        .blocking_pick_folder();
    Ok(picked.map(|p| {
        let fallback = p.to_string();
        p.into_path()
            .map(|path| path.to_string_lossy().into_owned())
            .unwrap_or(fallback)
    }))
}

/// Load an unpacked extension folder from disk (manifest + dist/extension.js).
/// Does not invoke the pack CLI — rebuild with `4dext build` in the folder when sources change.
#[tauri::command]
pub async fn prepare_unpacked_extension(path: String) -> Result<String, String> {
    let folder = Path::new(&path);
    crate::unpacked_extension::load_unpacked_extension_json(folder)
}

#[tauri::command]
pub async fn pick_tool4d_file(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let picked = {
        #[cfg(target_os = "macos")]
        {
            // `.app` bundles are packages: a folder picker greys them out as "Application".
            // Pick as a file with an `.app` filter so Finder lets the user select them.
            app.dialog()
                .file()
                .set_title("Select tool4d.app")
                .add_filter("Application", &["app"])
                .blocking_pick_file()
        }
        #[cfg(not(target_os = "macos"))]
        {
            app.dialog()
                .file()
                .set_title("Select tool4d")
                .blocking_pick_file()
        }
    };
    Ok(picked.map(|p| {
        let fallback = p.to_string();
        p.into_path()
            .map(|path| path.to_string_lossy().into_owned())
            .unwrap_or(fallback)
    }))
}

#[tauri::command]
pub fn validate_tool4d_path(path: String) -> Result<bool, String> {
    Ok(crate::tool4d::is_valid_tool4d_path(&path))
}

#[tauri::command]
pub fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(&path).map_err(|e| format!("read {path}: {e}"))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReadFileBytesResult {
    pub data: Vec<u8>,
    pub total_size: u64,
}

#[tauri::command]
pub fn read_file_bytes(path: String, max_bytes: Option<u64>) -> Result<ReadFileBytesResult, String> {
    use std::io::Read;
    let mut file = fs::File::open(&path).map_err(|e| format!("read {path}: {e}"))?;
    let total_size = file
        .metadata()
        .map_err(|e| format!("stat {path}: {e}"))?
        .len();
    let limit = match max_bytes {
        Some(max) => (max as u64).min(total_size) as usize,
        None => total_size as usize,
    };
    let mut data = vec![0u8; limit];
    let mut offset = 0;
    while offset < limit {
        match file.read(&mut data[offset..]) {
            Ok(0) => break,
            Ok(n) => offset += n,
            Err(e) => return Err(format!("read {path}: {e}")),
        }
    }
    data.truncate(offset);
    Ok(ReadFileBytesResult { data, total_size })
}

#[tauri::command]
pub fn write_text_file(path: String, content: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, content).map_err(|e| format!("write {path}: {e}"))
}

#[tauri::command]
pub fn write_file_bytes(path: String, data: Vec<u8>) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, data).map_err(|e| format!("write {path}: {e}"))?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let meta = fs::metadata(&path).map_err(|e| format!("stat {path}: {e}"))?;
        let mut perms = meta.permissions();
        perms.set_mode(0o755);
        fs::set_permissions(&path, perms).map_err(|e| format!("chmod {path}: {e}"))?;
    }
    Ok(())
}

#[tauri::command]
pub fn path_exists(path: String) -> Result<bool, String> {
    Ok(Path::new(&path).exists())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DirEntry {
    pub name: String,
    pub kind: String,
}

#[tauri::command]
pub fn list_dir(path: String) -> Result<Vec<DirEntry>, String> {
    let read_dir = fs::read_dir(&path).map_err(|e| format!("list {path}: {e}"))?;
    let mut entries = Vec::new();
    for entry in read_dir {
        let entry = entry.map_err(|e| e.to_string())?;
        let file_type = entry.file_type().map_err(|e| e.to_string())?;
        entries.push(DirEntry {
            name: entry.file_name().to_string_lossy().to_string(),
            kind: if file_type.is_dir() {
                "directory".into()
            } else {
                "file".into()
            },
        });
    }
    entries.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    Ok(entries)
}

#[tauri::command]
pub fn mkdir_path(path: String, recursive: bool) -> Result<(), String> {
    if recursive {
        fs::create_dir_all(&path).map_err(|e| format!("mkdir {path}: {e}"))
    } else {
        fs::create_dir(&path).map_err(|e| format!("mkdir {path}: {e}"))
    }
}

#[tauri::command]
pub fn remove_path(path: String, recursive: bool) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Ok(());
    }
    if p.is_dir() {
        if recursive {
            fs::remove_dir_all(p).map_err(|e| format!("remove {path}: {e}"))
        } else {
            fs::remove_dir(p).map_err(|e| format!("remove {path}: {e}"))
        }
    } else {
        fs::remove_file(p).map_err(|e| format!("remove {path}: {e}"))
    }
}

#[tauri::command]
pub fn rename_path(from: String, to: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&to).parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::rename(&from, &to).map_err(|e| format!("rename {from} → {to}: {e}"))
}

#[tauri::command]
pub fn copy_path(from: String, to: String) -> Result<(), String> {
    let src = Path::new(&from);
    let dst = Path::new(&to);
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    if src.is_dir() {
        copy_dir_recursive(src, dst)
    } else {
        fs::copy(src, dst)
            .map(|_| ())
            .map_err(|e| format!("copy {from} → {to}: {e}"))
    }
}

fn copy_dir_recursive(src: &Path, dst: &Path) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| format!("copy mkdir {}: {e}", dst.display()))?;
    for entry in fs::read_dir(src).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let file_type = entry.file_type().map_err(|e| e.to_string())?;
        let target = dst.join(entry.file_name());
        if file_type.is_dir() {
            copy_dir_recursive(&entry.path(), &target)?;
        } else {
            fs::copy(entry.path(), &target)
                .map_err(|e| format!("copy {}: {e}", entry.path().display()))?;
        }
    }
    Ok(())
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Tool4dDiscovery {
    pub path: Option<String>,
    pub version: Option<String>,
}

#[tauri::command]
pub fn discover_tool4d() -> Result<Tool4dDiscovery, String> {
    let path = crate::tool4d::find_tool4d();
    let version = path.as_ref().and_then(|p| crate::tool4d::read_tool4d_version(p));
    Ok(Tool4dDiscovery { path, version })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LspSessionInfo {
    pub session_id: String,
    pub project_file_path: String,
    pub port: u16,
    pub alive: bool,
}

fn normalize_project_path(path: &str) -> String {
    path.replace('\\', "/")
}

fn prune_dead_lsp_sessions(state: &AppState) {
    let Ok(mut sessions) = state.lsp_sessions.lock() else {
        return;
    };
    let dead: Vec<String> = sessions
        .iter()
        .filter(|(_, entry)| !is_lsp_session_alive(&entry.handle))
        .map(|(id, _)| id.clone())
        .collect();
    for id in dead {
        sessions.remove(&id);
    }
}

#[tauri::command]
pub fn lsp_list_sessions(state: tauri::State<'_, AppState>) -> Result<Vec<LspSessionInfo>, String> {
    prune_dead_lsp_sessions(&state);
    let sessions = state.lsp_sessions.lock().map_err(|e| e.to_string())?;
    Ok(sessions
        .iter()
        .map(|(session_id, entry)| LspSessionInfo {
            session_id: session_id.clone(),
            project_file_path: entry.project_file_path.clone(),
            port: entry.port,
            alive: is_lsp_session_alive(&entry.handle),
        })
        .collect())
}

#[tauri::command]
pub fn lsp_stop_all(state: tauri::State<'_, AppState>) -> Result<(), String> {
    let mut sessions = state.lsp_sessions.lock().map_err(|e| e.to_string())?;
    for (_, entry) in sessions.drain() {
        stop_lsp_session(entry.handle);
    }
    Ok(())
}

#[tauri::command]
pub fn lsp_start(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    options: LspStartOptions,
) -> Result<SessionResponse, String> {
    prune_dead_lsp_sessions(&state);
    let project_key = normalize_project_path(&options.project_file_path);

    {
        let sessions = state.lsp_sessions.lock().map_err(|e| e.to_string())?;
        for (session_id, entry) in sessions.iter() {
            if normalize_project_path(&entry.project_file_path) == project_key
                && is_lsp_session_alive(&entry.handle)
            {
                return Ok(SessionResponse {
                    session_id: session_id.clone(),
                    port: entry.port,
                    reused: true,
                });
            }
        }
    }

    let session_id = uuid_like();
    let (port, handle) = start_lsp_session(
        app,
        session_id.clone(),
        options.project_file_path.clone(),
        options.tool4d_path,
    )?;
    state
        .lsp_sessions
        .lock()
        .map_err(|e| e.to_string())?
        .insert(
            session_id.clone(),
            LspSessionEntry {
                handle,
                project_file_path: options.project_file_path,
                port,
            },
        );
    Ok(SessionResponse {
        session_id,
        port,
        reused: false,
    })
}

#[tauri::command]
pub fn lsp_stop(state: tauri::State<'_, AppState>, session_id: String) -> Result<(), String> {
    if let Some(entry) = state
        .lsp_sessions
        .lock()
        .map_err(|e| e.to_string())?
        .remove(&session_id)
    {
        stop_lsp_session(entry.handle);
    }
    Ok(())
}

#[tauri::command]
pub fn lsp_send(
    state: tauri::State<'_, AppState>,
    session_id: String,
    message: String,
) -> Result<(), String> {
    let sessions = state.lsp_sessions.lock().map_err(|e| e.to_string())?;
    let entry = sessions
        .get(&session_id)
        .ok_or_else(|| format!("unknown lsp session {session_id}"))?;
    send_lsp_message(&entry.handle, message)
}

#[tauri::command]
pub fn dap_start(
    state: tauri::State<'_, AppState>,
    config: DebugLaunchConfig,
) -> Result<SessionResponse, String> {
    let session_id = uuid_like();
    let port = config.port.unwrap_or(19815);
    state
        .dap_sessions
        .lock()
        .map_err(|e| e.to_string())?
        .insert(session_id.clone(), format!("{}:{}", config.request, port));
    Ok(SessionResponse {
        session_id,
        port,
        reused: false,
    })
}

#[tauri::command]
pub fn dap_stop(state: tauri::State<'_, AppState>, session_id: String) -> Result<(), String> {
    state
        .dap_sessions
        .lock()
        .map_err(|e| e.to_string())?
        .remove(&session_id);
    Ok(())
}

#[tauri::command]
pub fn dap_send(_state: tauri::State<'_, AppState>, session_id: String, message: String) -> Result<(), String> {
    let _ = (session_id, message);
    Ok(())
}

fn uuid_like() -> String {
    format!("{:x}", rand_u64())
}

fn rand_u64() -> u64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos() as u64)
        .unwrap_or(0)
}
