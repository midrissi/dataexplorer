use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use crate::lsp::LspSessionHandle;

#[derive(Clone)]
pub struct LspSessionEntry {
    pub handle: Arc<LspSessionHandle>,
    pub project_file_path: String,
    pub port: u16,
}

#[derive(Default)]
pub struct AppState {
    pub lsp_sessions: Mutex<HashMap<String, LspSessionEntry>>,
    pub dap_sessions: Mutex<HashMap<String, String>>,
}
