use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::thread;

use portable_pty::{native_pty_system, CommandBuilder, MasterPty, PtySize};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};

struct PtySession {
    master: Box<dyn MasterPty + Send>,
    writer: Box<dyn Write + Send>,
    child: Box<dyn portable_pty::Child + Send + Sync>,
    title: String,
    cwd: String,
    shell: String,
    pid: Option<u32>,
}

#[derive(Default)]
pub struct PtyRegistry {
    sessions: Arc<Mutex<HashMap<String, PtySession>>>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PtySpawnOptions {
    pub cwd: String,
    pub shell: Option<String>,
    pub args: Option<Vec<String>>,
    pub cols: Option<u16>,
    pub rows: Option<u16>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PtySessionInfo {
    pub session_id: String,
    pub pid: Option<u32>,
    pub title: String,
    pub cwd: String,
    pub shell: String,
}

fn validate_cwd(cwd: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(cwd);
    if !path.is_absolute() {
        return Err("cwd must be an absolute path".into());
    }
    if !path.is_dir() {
        return Err(format!("cwd is not a directory: {cwd}"));
    }
    Ok(path)
}

fn default_shell() -> String {
    #[cfg(windows)]
    {
        std::env::var("ComSpec").unwrap_or_else(|_| "powershell.exe".into())
    }
    #[cfg(not(windows))]
    {
        std::env::var("SHELL").unwrap_or_else(|_| "/bin/sh".into())
    }
}

fn resolve_shell(shell: Option<&str>) -> Result<PathBuf, String> {
    let raw = shell.map(str::trim).filter(|s| !s.is_empty()).unwrap_or("");
    let program = if raw.is_empty() {
        default_shell()
    } else {
        raw.to_string()
    };
    let path = PathBuf::from(&program);
    if path.is_absolute() {
        if !path.exists() {
            return Err(format!("shell not found: {program}"));
        }
        return Ok(path);
    }
    Ok(path)
}

fn shell_basename(path: &Path) -> String {
    path.file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("shell")
        .to_string()
}

fn default_shell_args(shell: &Path, explicit: &Option<Vec<String>>) -> Vec<String> {
    if let Some(args) = explicit {
        return args.clone();
    }
    #[cfg(windows)]
    {
        let _ = shell;
        Vec::new()
    }
    #[cfg(not(windows))]
    {
        let name = shell_basename(shell).to_ascii_lowercase();
        if matches!(
            name.as_str(),
            "zsh" | "bash" | "sh" | "fish" | "dash" | "ksh"
        ) {
            vec!["-l".into()]
        } else {
            Vec::new()
        }
    }
}

fn cwd_basename(cwd: &Path) -> String {
    cwd.file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("terminal")
        .to_string()
}

fn utf8_chunks(pending: &mut Vec<u8>, bytes: &[u8]) -> String {
    pending.extend_from_slice(bytes);
    match std::str::from_utf8(pending) {
        Ok(s) => {
            let out = s.to_string();
            pending.clear();
            out
        }
        Err(err) => {
            let valid = err.valid_up_to();
            let out = String::from_utf8_lossy(&pending[..valid]).into_owned();
            let rest = pending[valid..].to_vec();
            if let Some(error_len) = err.error_len() {
                // Invalid sequence — skip it and keep the remainder.
                *pending = rest.get(error_len..).unwrap_or(&[]).to_vec();
            } else {
                // Incomplete multi-byte sequence at the end — wait for more bytes.
                *pending = rest;
            }
            out
        }
    }
}

fn spawn_reader_thread(
    app: AppHandle,
    session_id: String,
    mut reader: Box<dyn Read + Send>,
    sessions: Arc<Mutex<HashMap<String, PtySession>>>,
) {
    thread::spawn(move || {
        let mut buf = [0u8; 8192];
        let mut leftover = Vec::new();
        loop {
            match reader.read(&mut buf) {
                Ok(0) => break,
                Ok(n) => {
                    let text = utf8_chunks(&mut leftover, &buf[..n]);
                    if !text.is_empty() {
                        let _ = app.emit(
                            "pty-data",
                            serde_json::json!({ "sessionId": session_id, "data": text }),
                        );
                    }
                }
                Err(_) => break,
            }
        }
        if !leftover.is_empty() {
            let text = String::from_utf8_lossy(&leftover).into_owned();
            let _ = app.emit(
                "pty-data",
                serde_json::json!({ "sessionId": session_id, "data": text }),
            );
        }

        let exit_code = {
            let mut map = sessions.lock().unwrap_or_else(|e| e.into_inner());
            if let Some(mut session) = map.remove(&session_id) {
                match session.child.wait() {
                    Ok(status) => status.exit_code() as i32,
                    Err(_) => -1,
                }
            } else {
                -1
            }
        };
        let _ = app.emit(
            "pty-exit",
            serde_json::json!({ "sessionId": session_id, "exitCode": exit_code }),
        );
    });
}

#[tauri::command]
pub fn pty_spawn(
    app: AppHandle,
    registry: State<'_, PtyRegistry>,
    options: PtySpawnOptions,
) -> Result<PtySpawnResult, String> {
    let cwd = validate_cwd(&options.cwd)?;
    let shell = resolve_shell(options.shell.as_deref())?;
    let args = default_shell_args(&shell, &options.args);
    let cols = options.cols.unwrap_or(80).max(2);
    let rows = options.rows.unwrap_or(24).max(1);

    let pty_system = native_pty_system();
    let pair = pty_system
        .openpty(PtySize {
            rows,
            cols,
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("open pty: {e}"))?;

    let mut cmd = CommandBuilder::new(shell.as_os_str());
    for arg in &args {
        cmd.arg(arg);
    }
    cmd.cwd(cwd.as_os_str());

    let child = pair
        .slave
        .spawn_command(cmd)
        .map_err(|e| format!("spawn shell {}: {e}", shell.display()))?;

    drop(pair.slave);

    let reader = pair
        .master
        .try_clone_reader()
        .map_err(|e| format!("clone pty reader: {e}"))?;
    let writer = pair
        .master
        .take_writer()
        .map_err(|e| format!("take pty writer: {e}"))?;

    let pid = child.process_id();
    let session_id = uuid::Uuid::new_v4().to_string();
    let title = format!("{} - {}", shell_basename(&shell), cwd_basename(&cwd));

    {
        let mut sessions = registry.sessions.lock().unwrap_or_else(|e| e.into_inner());
        sessions.insert(
            session_id.clone(),
            PtySession {
                master: pair.master,
                writer,
                child,
                title: title.clone(),
                cwd: cwd.display().to_string(),
                shell: shell.display().to_string(),
                pid,
            },
        );
    }

    spawn_reader_thread(app, session_id.clone(), reader, Arc::clone(&registry.sessions));

    Ok(PtySpawnResult {
        session_id,
        pid,
        title,
        shell: shell.display().to_string(),
    })
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PtySpawnResult {
    pub session_id: String,
    pub pid: Option<u32>,
    pub title: String,
    pub shell: String,
}

#[tauri::command]
pub fn pty_write(
    registry: State<'_, PtyRegistry>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    let mut sessions = registry.sessions.lock().unwrap_or_else(|e| e.into_inner());
    let session = sessions
        .get_mut(&session_id)
        .ok_or_else(|| format!("pty session not found: {session_id}"))?;
    session
        .writer
        .write_all(data.as_bytes())
        .map_err(|e| format!("pty write: {e}"))?;
    session.writer.flush().map_err(|e| format!("pty flush: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn pty_resize(
    registry: State<'_, PtyRegistry>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    let sessions = registry.sessions.lock().unwrap_or_else(|e| e.into_inner());
    let session = sessions
        .get(&session_id)
        .ok_or_else(|| format!("pty session not found: {session_id}"))?;
    session
        .master
        .resize(PtySize {
            rows: rows.max(1),
            cols: cols.max(2),
            pixel_width: 0,
            pixel_height: 0,
        })
        .map_err(|e| format!("pty resize: {e}"))?;
    Ok(())
}

#[tauri::command]
pub fn pty_list(registry: State<'_, PtyRegistry>) -> Result<Vec<PtySessionInfo>, String> {
    let sessions = registry.sessions.lock().unwrap_or_else(|e| e.into_inner());
    let mut out: Vec<PtySessionInfo> = sessions
        .iter()
        .map(|(id, session)| PtySessionInfo {
            session_id: id.clone(),
            pid: session.pid,
            title: session.title.clone(),
            cwd: session.cwd.clone(),
            shell: session.shell.clone(),
        })
        .collect();
    out.sort_by(|a, b| a.session_id.cmp(&b.session_id));
    Ok(out)
}

#[tauri::command]
pub fn pty_kill(registry: State<'_, PtyRegistry>, session_id: String) -> Result<(), String> {
    let mut sessions = registry.sessions.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(mut session) = sessions.remove(&session_id) {
        let _ = session.child.kill();
        let _ = session.child.wait();
    }
    Ok(())
}

#[tauri::command]
pub fn pty_kill_all(registry: State<'_, PtyRegistry>) -> Result<(), String> {
    let mut sessions = registry.sessions.lock().unwrap_or_else(|e| e.into_inner());
    for (_id, mut session) in sessions.drain() {
        let _ = session.child.kill();
        let _ = session.child.wait();
    }
    Ok(())
}
