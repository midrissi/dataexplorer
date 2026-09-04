//! Desktop auto-updater helpers (Tauri updater plugin).

use tauri::Manager;

/// Serializable mirror of updater check metadata so the frontend can wrap the
/// result in `@tauri-apps/plugin-updater`'s `Update` class.
#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IdeUpdateCheckMetadata {
    pub rid: tauri::ResourceId,
    pub current_version: String,
    pub version: String,
    pub date: Option<String>,
    pub body: Option<String>,
    pub raw_json: serde_json::Value,
}

/// Check a specific shared `v*` release's `ide-latest.json` (upgrade / downgrade / reinstall).
#[tauri::command]
pub async fn check_ide_update_for_tag<R: tauri::Runtime>(
    webview: tauri::Webview<R>,
    tag: String,
) -> Result<Option<IdeUpdateCheckMetadata>, String> {
    use tauri_plugin_updater::UpdaterExt;

    let trimmed = tag
        .trim()
        .trim_start_matches("ide-v")
        .trim_start_matches('v');
    if trimmed.is_empty() {
        return Err("Release tag is required".into());
    }
    let tag_with_prefix = format!("v{trimmed}");
    let endpoint = format!(
        "https://github.com/midrissi/4d-dataexplorer/releases/download/{tag_with_prefix}/ide-latest.json"
    );
    let url = url::Url::parse(&endpoint).map_err(|e| format!("invalid updater endpoint: {e}"))?;

    let builder = webview
        .updater_builder()
        .endpoints(vec![url])
        .map_err(|e| e.to_string())?
        .header("Accept", "application/octet-stream")
        .map_err(|e| e.to_string())?
        .version_comparator(|_current, _release| true);

    let updater = builder.build().map_err(|e| e.to_string())?;
    let update = updater.check().await.map_err(|e| e.to_string())?;

    let Some(update) = update else {
        return Ok(None);
    };

    let rid = webview.resources_table().add(update.clone());
    Ok(Some(IdeUpdateCheckMetadata {
        rid,
        current_version: update.current_version.clone(),
        version: update.version.clone(),
        date: update.date.map(|d| d.to_string()),
        body: update.body.clone(),
        raw_json: update.raw_json.clone(),
    }))
}
