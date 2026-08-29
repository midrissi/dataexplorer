use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::Duration;
use tokio::process::Command;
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
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RunProcessResult {
    pub stdout: String,
    pub stderr: String,
    pub exit_code: i32,
}

fn program_allowed(program: &str) -> bool {
    let path = Path::new(program);
    let name = path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or(program)
        .to_ascii_lowercase();
    name == "git" || name == "git.exe"
}

fn resolve_program(program: &str) -> Result<PathBuf, String> {
    if !program_allowed(program) {
        return Err(format!(
            "program not allowed: only git may be executed (got {program})"
        ));
    }
    let path = PathBuf::from(program);
    if path.is_absolute() {
        if !path.exists() {
            return Err(format!("git binary not found: {program}"));
        }
        return Ok(path);
    }
    // PATH lookup — rely on OS to find `git`.
    Ok(PathBuf::from(program))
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
    let program = resolve_program(&options.program)?;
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
    // Avoid inheriting interactive prompts.
    cmd.env("GIT_TERMINAL_PROMPT", "0");
    cmd.env("GIT_OPTIONAL_LOCKS", "0");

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
