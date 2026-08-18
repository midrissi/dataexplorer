use std::collections::HashMap;
use std::sync::Mutex;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::oneshot;

const LISTEN_TIMEOUT: Duration = Duration::from_secs(180);
const MAX_REQUEST_BYTES: usize = 64 * 1024;

#[derive(Default)]
pub struct CopySessionListenerState {
    stop: Mutex<Option<oneshot::Sender<()>>>,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CopySessionStartResult {
    pub port: u16,
    pub nonce: String,
    pub state: String,
    pub callback_url: String,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct CopySessionReceived {
    pub state: String,
    #[serde(default)]
    pub cookies: HashMap<String, String>,
    #[serde(default)]
    pub session_id: Option<String>,
}

fn random_hex() -> Result<String, String> {
    let mut bytes = [0u8; 16];
    getrandom::getrandom(&mut bytes).map_err(|e| e.to_string())?;
    Ok(bytes.iter().map(|b| format!("{b:02x}")).collect())
}

fn cors_headers(origin: &str) -> String {
    format!(
        "Access-Control-Allow-Origin: {origin}\r\n\
         Access-Control-Allow-Methods: POST, OPTIONS\r\n\
         Access-Control-Allow-Headers: Content-Type\r\n\
         Vary: Origin\r\n"
    )
}

async fn write_response(
    stream: &mut TcpStream,
    status: &str,
    cors_origin: Option<&str>,
    content_type: &str,
    body: &str,
) -> Result<(), String> {
    let cors = cors_origin.map(cors_headers).unwrap_or_default();
    let response = format!(
        "HTTP/1.1 {status}\r\n{cors}Content-Type: {content_type}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
        body.len()
    );
    stream
        .write_all(response.as_bytes())
        .await
        .map_err(|e| e.to_string())
}

fn header_map(raw: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for line in raw.lines().skip(1) {
        let Some((name, value)) = line.split_once(':') else { continue };
        map.insert(name.trim().to_ascii_lowercase(), value.trim().to_string());
    }
    map
}

fn find_double_crlf(buf: &[u8]) -> Option<usize> {
    buf.windows(4).position(|w| w == b"\r\n\r\n")
}

async fn read_request(stream: &mut TcpStream) -> Result<(String, String, HashMap<String, String>, Vec<u8>), String> {
    let mut buf = Vec::new();
    let mut tmp = [0u8; 2048];
    let header_end = loop {
        let n = stream.read(&mut tmp).await.map_err(|e| e.to_string())?;
        if n == 0 {
            return Err("connection closed".into());
        }
        buf.extend_from_slice(&tmp[..n]);
        if buf.len() > MAX_REQUEST_BYTES {
            return Err("request too large".into());
        }
        if let Some(pos) = find_double_crlf(&buf) {
            break pos;
        }
    };
    let header_text = String::from_utf8_lossy(&buf[..header_end]).into_owned();
    let request_line = header_text.lines().next().unwrap_or_default();
    let mut parts = request_line.split_whitespace();
    let method = parts.next().unwrap_or("").to_string();
    let path = parts.next().unwrap_or("").to_string();
    let headers = header_map(&header_text);
    let mut body = buf[header_end + 4..].to_vec();
    let content_length = headers
        .get("content-length")
        .and_then(|v| v.parse::<usize>().ok())
        .unwrap_or(0);
    if content_length > MAX_REQUEST_BYTES {
        return Err("body too large".into());
    }
    while body.len() < content_length {
        let n = stream.read(&mut tmp).await.map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        body.extend_from_slice(&tmp[..n]);
        if body.len() > MAX_REQUEST_BYTES {
            return Err("body too large".into());
        }
    }
    body.truncate(content_length);
    Ok((method, path, headers, body))
}

fn origin_allowed(headers: &HashMap<String, String>, expected_origin: &str) -> bool {
    match headers.get("origin") {
        Some(origin) => origin == expected_origin,
        None => true,
    }
}

fn parse_payload(headers: &HashMap<String, String>, body: &[u8]) -> Result<CopySessionReceived, String> {
    let content_type = headers
        .get("content-type")
        .map(|v| v.to_ascii_lowercase())
        .unwrap_or_default();
    if content_type.contains("application/json") {
        return serde_json::from_slice(body).map_err(|e| e.to_string());
    }
    let parsed: HashMap<String, String> = url::form_urlencoded::parse(body).into_owned().collect();
    let state = parsed.get("state").cloned().unwrap_or_default();
    if state.is_empty() {
        return Err("missing state".into());
    }
    let cookies = if let Some(raw) = parsed.get("cookies") {
        serde_json::from_str(raw).unwrap_or_default()
    } else {
        HashMap::new()
    };
    Ok(CopySessionReceived {
        state,
        cookies,
        session_id: parsed.get("sessionId").cloned().filter(|s| !s.is_empty()),
    })
}

enum ConnOutcome {
    Ignore,
    Received(CopySessionReceived),
}

async fn handle_connection(
    mut stream: TcpStream,
    nonce: &str,
    expected_state: &str,
    expected_origin: &str,
) -> Result<ConnOutcome, String> {
    let (method, path, headers, body) =
        tokio::time::timeout(Duration::from_secs(15), read_request(&mut stream))
            .await
            .map_err(|_| "read timeout".to_string())??;
    let cors = origin_allowed(&headers, expected_origin).then_some(expected_origin);
    let expected_path = format!("/s/{nonce}");
    if path != expected_path {
        write_response(&mut stream, "404 Not Found", cors, "text/plain", "not found").await?;
        return Ok(ConnOutcome::Ignore);
    }
    if !origin_allowed(&headers, expected_origin) {
        write_response(&mut stream, "403 Forbidden", None, "text/plain", "origin not allowed").await?;
        return Ok(ConnOutcome::Ignore);
    }
    if method == "OPTIONS" {
        write_response(&mut stream, "204 No Content", cors, "text/plain", "").await?;
        return Ok(ConnOutcome::Ignore);
    }
    if method != "POST" {
        write_response(&mut stream, "405 Method Not Allowed", cors, "text/plain", "POST only").await?;
        return Ok(ConnOutcome::Ignore);
    }
    let payload = match parse_payload(&headers, &body) {
        Ok(p) => p,
        Err(err) => {
            write_response(&mut stream, "400 Bad Request", cors, "text/plain", &err).await?;
            return Ok(ConnOutcome::Ignore);
        }
    };
    if payload.state != expected_state {
        write_response(&mut stream, "403 Forbidden", cors, "text/plain", "state mismatch").await?;
        return Ok(ConnOutcome::Ignore);
    }
    let wants_html = headers
        .get("accept")
        .map(|v| v.contains("text/html"))
        .unwrap_or(false)
        && !headers
            .get("content-type")
            .map(|v| v.contains("application/json"))
            .unwrap_or(false);
    if wants_html {
        write_response(
            &mut stream,
            "200 OK",
            cors,
            "text/html; charset=utf-8",
            "<!DOCTYPE html><html><body style='font-family:system-ui;padding:2rem'><h1>Session received</h1><p>You can close this tab and return to Data Explorer.</p></body></html>",
        )
        .await?;
    } else {
        write_response(&mut stream, "200 OK", cors, "application/json", "{\"ok\":true}").await?;
    }
    Ok(ConnOutcome::Received(payload))
}

async fn run_listener(
    listener: TcpListener,
    nonce: String,
    state: String,
    expected_origin: String,
    mut stop_rx: oneshot::Receiver<()>,
    app: AppHandle,
) {
    let deadline = tokio::time::sleep(LISTEN_TIMEOUT);
    tokio::pin!(deadline);
    loop {
        tokio::select! {
            _ = &mut stop_rx => break,
            _ = &mut deadline => break,
            accepted = listener.accept() => {
                let Ok((stream, _)) = accepted else { continue };
                match handle_connection(stream, &nonce, &state, &expected_origin).await {
                    Ok(ConnOutcome::Received(payload)) => {
                        let _ = app.emit("copy-session-received", payload);
                        break;
                    }
                    Ok(ConnOutcome::Ignore) => {}
                    Err(_) => {}
                }
            }
        }
    }
}

fn take_stop(state: &CopySessionListenerState) -> Option<oneshot::Sender<()>> {
    state.stop.lock().ok().and_then(|mut g| g.take())
}

#[tauri::command]
pub async fn start_copy_session_listener(
    app: AppHandle,
    listener_state: State<'_, CopySessionListenerState>,
    expected_origin: String,
) -> Result<CopySessionStartResult, String> {
    if let Some(stop) = take_stop(&listener_state) {
        let _ = stop.send(());
    }
    let listener = TcpListener::bind("127.0.0.1:0")
        .await
        .map_err(|e| format!("bind: {e}"))?;
    let port = listener.local_addr().map_err(|e| e.to_string())?.port();
    let nonce = random_hex()?;
    let state = random_hex()?;
    let callback_url = format!("http://127.0.0.1:{port}/s/{nonce}");
    let (stop_tx, stop_rx) = oneshot::channel();
    if let Ok(mut guard) = listener_state.stop.lock() {
        *guard = Some(stop_tx);
    }
    let nonce_clone = nonce.clone();
    let state_clone = state.clone();
    tauri::async_runtime::spawn(async move {
        run_listener(listener, nonce_clone, state_clone, expected_origin, stop_rx, app).await;
    });
    Ok(CopySessionStartResult {
        port,
        nonce,
        state,
        callback_url,
    })
}

#[tauri::command]
pub fn cancel_copy_session_listener(listener_state: State<'_, CopySessionListenerState>) {
    if let Some(stop) = take_stop(&listener_state) {
        let _ = stop.send(());
    }
}
