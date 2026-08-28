use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use crate::lsp::LspSessionHandle;

#[derive(Default)]
pub struct AppState {
    pub lsp_sessions: Mutex<HashMap<String, Arc<LspSessionHandle>>>,
    pub dap_sessions: Mutex<HashMap<String, String>>,
}
