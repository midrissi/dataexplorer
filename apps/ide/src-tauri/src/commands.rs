use std::fs;
use std::path::Path;

use serde::{Deserialize, Serialize};
use tauri_plugin_dialog::DialogExt;

use crate::lsp::{send_lsp_message, start_lsp_session, stop_lsp_session};
use crate::state::AppState;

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
pub async fn pick_tool4d_file(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let picked = {
        #[cfg(target_os = "macos")]
        {
            app.dialog()
                .file()
                .set_title("Select tool4d.app")
                .blocking_pick_folder()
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

#[tauri::command]
pub fn write_text_file(path: String, content: String) -> Result<(), String> {
    if let Some(parent) = Path::new(&path).parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(&path, content).map_err(|e| format!("write {path}: {e}"))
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

#[tauri::command]
pub fn lsp_start(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    options: LspStartOptions,
) -> Result<SessionResponse, String> {
    let session_id = uuid_like();
    let (port, handle) = start_lsp_session(
        app,
        session_id.clone(),
        options.project_file_path,
        options.tool4d_path,
    )?;
    state
        .lsp_sessions
        .lock()
        .map_err(|e| e.to_string())?
        .insert(session_id.clone(), handle);
    Ok(SessionResponse { session_id, port })
}

#[tauri::command]
pub fn lsp_stop(state: tauri::State<'_, AppState>, session_id: String) -> Result<(), String> {
    if let Some(handle) = state.lsp_sessions.lock().map_err(|e| e.to_string())?.remove(&session_id) {
        stop_lsp_session(handle);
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
    let handle = sessions
        .get(&session_id)
        .ok_or_else(|| format!("unknown lsp session {session_id}"))?;
    send_lsp_message(handle, message)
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
    Ok(SessionResponse { session_id, port })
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

#[tauri::command]
pub fn ai_chat(messages: Vec<serde_json::Value>) -> Result<String, String> {
    let last = messages
        .last()
        .and_then(|m| m.get("content"))
        .and_then(|c| c.as_str())
        .unwrap_or("");
    Ok(format!(
        "AI harness stub — connect @4djs/assistant LLM config to enable real responses.\n\nYou asked: {last}"
    ))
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
