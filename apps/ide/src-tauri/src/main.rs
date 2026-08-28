#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod lsp;
mod state;
mod tool4d;

use tauri::Manager;
use tauri_plugin_window_state::StateFlags;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    StateFlags::SIZE | StateFlags::POSITION | StateFlags::MAXIMIZED | StateFlags::FULLSCREEN,
                )
                .build(),
        )
        .manage(state::AppState::default())
        .invoke_handler(tauri::generate_handler![
            commands::pick_project_file,
            commands::pick_tool4d_file,
            commands::validate_tool4d_path,
            commands::read_text_file,
            commands::write_text_file,
            commands::path_exists,
            commands::list_dir,
            commands::discover_tool4d,
            commands::lsp_start,
            commands::lsp_stop,
            commands::lsp_stop_all,
            commands::lsp_list_sessions,
            commands::lsp_send,
            commands::dap_start,
            commands::dap_stop,
            commands::dap_send,
            commands::ai_chat,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_millis(3000));
                if let Some(window) = handle.get_webview_window("main") {
                    if !window.is_visible().unwrap_or(true) {
                        let _ = window.show();
                        let _ = window.set_focus();
                    }
                }
            });
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running 4D IDE");
}
