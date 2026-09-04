#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod commands;
mod fs_watch;
mod lsp;
mod open_project;
mod process;
mod pty;
mod state;
mod tool4d;
mod unpacked_extension;
mod updater;

use tauri::Manager;
use tauri_plugin_window_state::StateFlags;

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(
                    StateFlags::SIZE
                        | StateFlags::POSITION
                        | StateFlags::MAXIMIZED
                        | StateFlags::FULLSCREEN,
                )
                .build(),
        )
        .manage(state::AppState::default())
        .manage(fs_watch::WatchRegistry::default())
        .manage(pty::PtyRegistry::default())
        .manage(process::ProcessRegistry::default())
        .invoke_handler(tauri::generate_handler![
            commands::get_home_dir,
            commands::pick_project_file,
            commands::pick_directory,
            commands::pick_tool4d_file,
            commands::validate_tool4d_path,
            commands::read_text_file,
            commands::read_file_bytes,
            commands::write_text_file,
            commands::write_file_bytes,
            commands::path_exists,
            commands::list_dir,
            commands::mkdir_path,
            commands::remove_path,
            commands::rename_path,
            commands::copy_path,
            commands::prepare_unpacked_extension,
            fs_watch::watch_path,
            fs_watch::unwatch_path,
            commands::discover_tool4d,
            commands::lsp_start,
            commands::lsp_stop,
            commands::lsp_stop_all,
            commands::lsp_list_sessions,
            commands::lsp_send,
            commands::dap_start,
            commands::dap_stop,
            commands::dap_send,
            process::run_process,
            process::spawn_process,
            process::kill_process,
            process::kill_all_processes,
            pty::pty_spawn,
            pty::pty_write,
            pty::pty_resize,
            pty::pty_list,
            pty::pty_kill,
            pty::pty_kill_all,
            open_project::take_opened_project_paths,
            updater::check_ide_update_for_tag,
        ])
        .setup(|app| {
            #[cfg(desktop)]
            {
                app.handle()
                    .plugin(tauri_plugin_process::init())?;
                // Releases are stamped `<semver>-<gitsha>`. Treat any different
                // remote version as an update — rolling `ide-latest` is the source of truth.
                app.handle().plugin(
                    tauri_plugin_updater::Builder::new()
                        .default_version_comparator(|current, release| {
                            release.version.to_string() != current.to_string()
                        })
                        .build(),
                )?;
            }

            // Windows/Linux: paths arrive as CLI args. macOS: usually RunEvent::Opened,
            // but CLI args still help when launching the binary directly.
            let projects = open_project::collect_cli_project_paths();
            open_project::emit_opened_projects(app.handle(), &projects);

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
        .build(tauri::generate_context!())
        .expect("error while building 4D Code")
        .run(|app, event| {
            open_project::handle_run_event(app, &event);
        });
}
