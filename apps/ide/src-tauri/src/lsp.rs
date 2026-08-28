use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter};

pub struct LspSessionHandle {
    pub port: u16,
    pub child: Mutex<Option<Child>>,
    stream: Arc<Mutex<std::net::TcpStream>>,
}

pub fn start_lsp_session(
    app: AppHandle,
    session_id: String,
    project_file_path: String,
    tool4d_path: Option<String>,
) -> Result<(u16, Arc<LspSessionHandle>), String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("bind lsp port: {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();

    let tool4d = tool4d_path.unwrap_or_else(discover_tool4d_default);
    if tool4d.is_empty() {
        return Err("tool4d not found".into());
    }

    let child = Command::new(&tool4d)
        .arg(format!("--project={project_file_path}"))
        .arg(format!("--lsp={port}"))
        .arg("--skip-onstartup")
        .arg("--dataless")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("spawn tool4d: {e}"))?;

    let stream = accept_with_timeout(listener, Duration::from_secs(20))?;
    let stream = Arc::new(Mutex::new(stream));

    let reader_stream = Arc::clone(&stream);
    let app_for_reader = app.clone();
    let session_for_reader = session_id.clone();
    thread::spawn(move || {
        loop {
            let message = {
                let mut guard = match reader_stream.lock() {
                    Ok(g) => g,
                    Err(_) => break,
                };
                match read_lsp_frame(&mut *guard) {
                    Ok(Some(message)) => message,
                    Ok(None) => break,
                    Err(_) => break,
                }
            };
            let _ = app_for_reader.emit(
                "lsp-message",
                serde_json::json!({ "sessionId": session_for_reader, "message": message }),
            );
        }
    });

    let handle = Arc::new(LspSessionHandle {
        port,
        child: Mutex::new(Some(child)),
        stream,
    });

    Ok((port, handle))
}

pub fn stop_lsp_session(handle: Arc<LspSessionHandle>) {
    if let Ok(mut child) = handle.child.lock() {
        if let Some(mut process) = child.take() {
            let _ = process.kill();
        }
    }
}

pub fn send_lsp_message(handle: &LspSessionHandle, message: String) -> Result<(), String> {
    let mut guard = handle.stream.lock().map_err(|e| e.to_string())?;
    write_lsp_frame(&mut *guard, &message).map_err(|e| e.to_string())
}

fn accept_with_timeout(listener: TcpListener, timeout: Duration) -> Result<std::net::TcpStream, String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let start = std::time::Instant::now();
    loop {
        match listener.accept() {
            Ok((stream, _)) => return Ok(stream),
            Err(e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                if start.elapsed() > timeout {
                    return Err("tool4d did not connect to LSP port in time".into());
                }
                thread::sleep(Duration::from_millis(50));
            }
            Err(e) => return Err(format!("accept lsp connection: {e}")),
        }
    }
}

fn write_lsp_frame(writer: &mut std::net::TcpStream, message: &str) -> std::io::Result<()> {
    let header = format!("Content-Length: {}\r\n\r\n", message.len());
    writer.write_all(header.as_bytes())?;
    writer.write_all(message.as_bytes())?;
    writer.flush()
}

fn read_lsp_frame(reader: &mut std::net::TcpStream) -> Result<Option<String>, String> {
    let mut header = Vec::new();
    let mut byte = [0u8; 1];
    loop {
        reader.read_exact(&mut byte).map_err(|e| e.to_string())?;
        header.push(byte[0]);
        if header.len() >= 4 && header.ends_with(b"\r\n\r\n") {
            break;
        }
        if header.len() > 4096 {
            return Err("lsp header too large".into());
        }
    }
    let header_str = String::from_utf8_lossy(&header);
    let content_length = header_str
        .lines()
        .find_map(|line| line.strip_prefix("Content-Length:").map(|v| v.trim()))
        .ok_or_else(|| "missing Content-Length".to_string())?
        .parse::<usize>()
        .map_err(|e| format!("invalid Content-Length: {e}"))?;

    let mut body = vec![0u8; content_length];
    reader.read_exact(&mut body).map_err(|e| e.to_string())?;
    Ok(Some(String::from_utf8_lossy(&body).to_string()))
}

fn discover_tool4d_default() -> String {
    if let Ok(path) = std::env::var("TOOL4D_BIN") {
        if !path.is_empty() {
            return path;
        }
    }
    for candidate in ["/Applications/4D.app/Contents/MacOS/tool4d"] {
        if std::path::Path::new(candidate).exists() {
            return candidate.to_string();
        }
    }
    String::new()
}
