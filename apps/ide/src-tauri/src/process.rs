use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager, State};
use tokio::process::{Child, Command};
use tokio::time::timeout;

const DEFAULT_TIMEOUT_MS: u64 = 30_000;
const MAX_TIMEOUT_MS: u64 = 120_000;
const MAX_OUTPUT_BYTES: usize = 8 * 1024 * 1024;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunProcessOptions {
    pub program: String,
    pub args: Vec<String>,
    pub cwd: String,
    pub timeout_ms: Option<u64>,
    /// When set, absolute `program` paths under this root are allowed (extension install dir).
    pub allowed_root: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunProcessResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnProcessOptions {
    pub program: String,
    pub args: Option<Vec<String>>,
    pub cwd: String,
    pub allowed_root: Option<String>,
    pub env: Option<HashMap<String, String>>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SpawnProcessResult {
    pub session_id: String,
}

#[derive(Default)]
pub struct ProcessRegistry {
    next_id: AtomicU64,
    children: Mutex<HashMap<String, Child>>,
}

fn is_git_basename(program: &str) -> bool {
    let path = Path::new(program);
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(program)
        .to_ascii_lowercase();
    name == "git" || name == "git.exe"
}

fn path_under_root(program: &Path, root: &Path) -> bool {
    let Ok(program_canon) = program.canonicalize() else {
        return false;
    };
    let Ok(root_canon) = root.canonicalize() else {
        return false;
    };
    program_canon.starts_with(&root_canon)
}

fn resolve_program(program: &str, allowed_root: Option<&str>) -> Result<PathBuf, String> {
    if is_git_basename(program) {
        let path = PathBuf::from(program);
        if path.is_absolute() {
            if !path.exists() {
                return Err(format!("git binary not found: {program}"));
            }
            return Ok(path);
        }
        return Ok(PathBuf::from(program));
    }

    let path = PathBuf::from(program);
    if !path.is_absolute() {
        return Err(format!(
            "program not allowed: only git or an absolute path under the extension install root (got {program})"
        ));
    }
    if !path.exists() {
        return Err(format!("program not found: {program}"));
    }
    let Some(root) = allowed_root else {
        return Err(format!(
            "program not allowed: absolute paths require an extension install root (got {program})"
        ));
    };
    let root_path = PathBuf::from(root);
    if !path_under_root(&path, &root_path) {
        return Err(format!(
            "program not allowed: path escapes extension install root (got {program})"
        ));
    }
    Ok(path)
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

fn truncate_lossy(bytes: Vec<u8>) -> String {
    let sliced = if bytes.len() > MAX_OUTPUT_BYTES {
        &bytes[..MAX_OUTPUT_BYTES]
    } else {
        &bytes[..]
    };
    String::from_utf8_lossy(sliced).into_owned()
}

#[tauri::command]
pub async fn run_process(options: RunProcessOptions) -> Result<RunProcessResult, String> {
    let program = resolve_program(&options.program, options.allowed_root.as_deref())?;
    let cwd = validate_cwd(&options.cwd)?;
    let timeout_ms = options
        .timeout_ms
        .unwrap_or(DEFAULT_TIMEOUT_MS)
        .clamp(1, MAX_TIMEOUT_MS);

    let mut cmd = Command::new(&program);
    cmd.args(&options.args)
        .current_dir(&cwd)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .kill_on_drop(true);
    if is_git_basename(&options.program) {
        cmd.env("GIT_TERMINAL_PROMPT", "0");
        cmd.env("GIT_OPTIONAL_LOCKS", "0");
    }

    let child = cmd
        .spawn()
        .map_err(|e| format!("failed to spawn {}: {e}", program.display()))?;

    let output = timeout(Duration::from_millis(timeout_ms), child.wait_with_output())
        .await
        .map_err(|_| format!("process timed out after {timeout_ms}ms"))?
        .map_err(|e| format!("failed waiting for process: {e}"))?;

    Ok(RunProcessResult {
        stdout: truncate_lossy(output.stdout),
        stderr: truncate_lossy(output.stderr),
        exit_code: output.status.code().unwrap_or(-1),
    })
}

#[tauri::command]
pub async fn spawn_process(
    app: AppHandle,
    registry: State<'_, ProcessRegistry>,
    options: SpawnProcessOptions,
) -> Result<SpawnProcessResult, String> {
    let program = resolve_program(&options.program, options.allowed_root.as_deref())?;
    let cwd = validate_cwd(&options.cwd)?;
    let args = options.args.unwrap_or_default();

    let mut cmd = Command::new(&program);
    cmd.args(&args)
        .current_dir(&cwd)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .kill_on_drop(false);
    if let Some(env) = &options.env {
        for (key, value) in env {
            cmd.env(key, value);
        }
    }

    let child = cmd
        .spawn()
        .map_err(|e| format!("failed to spawn {}: {e}", program.display()))?;

    let id_num = registry.next_id.fetch_add(1, Ordering::Relaxed) + 1;
    let session_id = format!("proc-{id_num}");

    {
        let mut children = registry
            .children
            .lock()
            .map_err(|_| "process registry poisoned".to_string())?;
        children.insert(session_id.clone(), child);
    }

    let app_handle = app.clone();
    let poll_id = session_id.clone();
    tauri::async_runtime::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_millis(250)).await;
            let state = app_handle.state::<ProcessRegistry>();
            let mut children = match state.children.lock() {
                Ok(guard) => guard,
                Err(_) => return,
            };
            let Some(child) = children.get_mut(&poll_id) else {
                return;
            };
            match child.try_wait() {
                Ok(Some(status)) => {
                    children.remove(&poll_id);
                    let exit_code = status.code().unwrap_or(-1);
                    drop(children);
                    let _ = app_handle.emit(
                        "process-exit",
                        serde_json::json!({ "sessionId": poll_id, "exitCode": exit_code }),
                    );
                    return;
                }
                Ok(None) => {}
                Err(_) => {
                    children.remove(&poll_id);
                    drop(children);
                    let _ = app_handle.emit(
                        "process-exit",
                        serde_json::json!({ "sessionId": poll_id, "exitCode": -1 }),
                    );
                    return;
                }
            }
        }
    });

    Ok(SpawnProcessResult { session_id })
}

#[tauri::command]
pub async fn kill_process(
    registry: State<'_, ProcessRegistry>,
    session_id: String,
) -> Result<(), String> {
    let child = {
        let mut children = registry
            .children
            .lock()
            .map_err(|_| "process registry poisoned".to_string())?;
        children.remove(&session_id)
    };
    if let Some(mut child) = child {
        let _ = child.kill().await;
    }
    Ok(())
}

#[tauri::command]
pub async fn kill_all_processes(registry: State<'_, ProcessRegistry>) -> Result<(), String> {
    let children: Vec<_> = {
        let mut map = registry
            .children
            .lock()
            .map_err(|_| "process registry poisoned".to_string())?;
        map.drain().map(|(_, child)| child).collect()
    };
    for mut child in children {
        let _ = child.kill().await;
    }
    Ok(())
}
