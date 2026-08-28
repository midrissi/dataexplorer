use std::io::{Read, Write};
use std::net::TcpListener;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter};

pub struct LspSessionHandle {
    pub child: Mutex<Option<Child>>,
    writer: Mutex<std::net::TcpStream>,
}

pub fn start_lsp_session(
    app: AppHandle,
    session_id: String,
    project_file_path: String,
    tool4d_path: Option<String>,
) -> Result<(u16, Arc<LspSessionHandle>), String> {
    let listener = TcpListener::bind("127.0.0.1:0").map_err(|e| format!("bind lsp port: {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();

    let tool4d = crate::tool4d::resolve_configured_tool4d(tool4d_path)?;

    let mut child = Command::new(&tool4d)
        .arg(format!("--project={project_file_path}"))
        .arg(format!("--lsp={port}"))
        .arg("--skip-onstartup")
        .arg("--dataless")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|e| format!("spawn tool4d: {e}"))?;

    let stream = match accept_with_timeout(listener, Duration::from_secs(20)) {
        Ok(stream) => stream,
        Err(err) => {
            let _ = child.kill();
            let _ = child.wait();
            return Err(err);
        }
    };
    let mut reader = stream
        .try_clone()
        .map_err(|e| format!("clone lsp read stream: {e}"))?;
    reader
        .set_nonblocking(false)
        .map_err(|e| format!("set lsp reader blocking: {e}"))?;

    let app_for_reader = app.clone();
    let session_for_reader = session_id.clone();
    thread::spawn(move || {
        loop {
            match read_lsp_frame(&mut reader) {
                Ok(Some(message)) => {
                    let _ = app_for_reader.emit(
                        "lsp-message",
                        serde_json::json!({ "sessionId": session_for_reader, "message": message }),
                    );
                }
                Ok(None) => break,
                Err(_) => break,
            }
        }
    });

    let handle = Arc::new(LspSessionHandle {
        child: Mutex::new(Some(child)),
        writer: Mutex::new(stream),
    });

    Ok((port, handle))
}

pub fn stop_lsp_session(handle: Arc<LspSessionHandle>) {
    if let Ok(mut child) = handle.child.lock() {
        if let Some(mut process) = child.take() {
            let _ = process.kill();
            let _ = process.wait();
        }
    }
}

pub fn is_lsp_session_alive(handle: &LspSessionHandle) -> bool {
    let Ok(mut child) = handle.child.lock() else {
        return false;
    };
    let Some(process) = child.as_mut() else {
        return false;
    };
    match process.try_wait() {
        Ok(None) => true,
        _ => false,
    }
}

pub fn send_lsp_message(handle: &LspSessionHandle, message: String) -> Result<(), String> {
    let mut guard = handle.writer.lock().map_err(|e| e.to_string())?;
    write_lsp_frame(&mut *guard, &message).map_err(|e| e.to_string())
}

fn accept_with_timeout(listener: TcpListener, timeout: Duration) -> Result<std::net::TcpStream, String> {
    listener.set_nonblocking(true).map_err(|e| e.to_string())?;
    let start = std::time::Instant::now();
    loop {
        match listener.accept() {
            Ok((stream, _)) => {
                stream
                    .set_nonblocking(false)
                    .map_err(|e| format!("set lsp stream blocking: {e}"))?;
                return Ok(stream);
            }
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
        match reader.read_exact(&mut byte) {
            Ok(()) => header.push(byte[0]),
            Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => return Ok(None),
            Err(e) => return Err(e.to_string()),
        }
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
    match reader.read_exact(&mut body) {
        Ok(()) => Ok(Some(String::from_utf8_lossy(&body).to_string())),
        Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}
