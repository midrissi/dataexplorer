//! Load an unpacked extension folder from disk (no pack CLI / bun required).
//!
//! Expected layout (after `4dext build` / `4dext pack` once, or with a static JSON manifest):
//! ```text
//! my-ext/
//!   dist/extension.js              # required CJS activate()
//!   dist/extension.manifest.json   # preferred (written by 4dext prepare/pack)
//!   4dext.json | extension.json | package.json with contributes
//!   README.md
//! ```

use std::fs;
use std::path::{Path, PathBuf};

use serde_json::{json, Map, Value};

const MAIN_CANDIDATES: &[&str] = &["dist/extension.js", "extension.js"];

pub fn load_unpacked_extension_json(folder: &Path) -> Result<String, String> {
    if !folder.is_dir() {
        return Err(format!("Not a directory: {}", folder.display()));
    }

    let mut manifest = load_manifest_object(folder)?;
    inject_main_from_disk(folder, &mut manifest)?;
    inject_readme(folder, &mut manifest);
    // Executables live on disk under the unpacked folder — never ship base64
    // blobs through the install JSON / localStorage path.
    if let Some(obj) = manifest.as_object_mut() {
        obj.remove("binaries");
    }

    // Normalize id for user packages (host also does this; keep JSON self-consistent).
    if let Some(id) = manifest.get("id").and_then(|v| v.as_str()) {
        if !id.starts_with("user.") {
            manifest["id"] = Value::String(format!("user.{id}"));
        }
    }

    serde_json::to_string(&manifest).map_err(|e| e.to_string())
}

fn load_manifest_object(folder: &Path) -> Result<Value, String> {
    let sidecar = folder.join("dist/extension.manifest.json");
    if sidecar.is_file() {
        return read_json_object(&sidecar);
    }

    for name in ["4dext.json", "extension.json"] {
        let path = folder.join(name);
        if path.is_file() {
            let mut obj = read_json_object(&path)?;
            ensure_contributes(&obj, &path)?;
            apply_package_version_fallback(folder, &mut obj);
            return Ok(obj);
        }
    }

    let package_path = folder.join("package.json");
    if package_path.is_file() {
        let obj = read_json_object(&package_path)?;
        if obj.get("contributes").is_some() {
            ensure_contributes(&obj, &package_path)?;
            return Ok(normalize_package_manifest(obj));
        }
    }

    Err(
        "No extension manifest found. Add extension.json / 4dext.json, or run `4dext pack` once to write dist/extension.manifest.json.".into(),
    )
}

fn read_json_object(path: &Path) -> Result<Value, String> {
    let text = fs::read_to_string(path).map_err(|e| format!("read {}: {e}", path.display()))?;
    let value: Value =
        serde_json::from_str(&text).map_err(|e| format!("parse {}: {e}", path.display()))?;
    if !value.is_object() {
        return Err(format!("{} must be a JSON object", path.display()));
    }
    Ok(value)
}

fn ensure_contributes(obj: &Value, path: &Path) -> Result<(), String> {
    match obj.get("contributes") {
        Some(Value::Object(_)) => Ok(()),
        _ => Err(format!(
            "{} must include a \"contributes\" object",
            path.display()
        )),
    }
}

fn apply_package_version_fallback(folder: &Path, obj: &mut Value) {
    if obj.get("version").and_then(|v| v.as_str()).is_some() {
        return;
    }
    let package_path = folder.join("package.json");
    if !package_path.is_file() {
        return;
    }
    if let Ok(pkg) = read_json_object(&package_path) {
        if let Some(version) = pkg.get("version").cloned() {
            obj.as_object_mut()
                .map(|map| map.insert("version".into(), version));
        }
    }
}

fn normalize_package_manifest(mut obj: Value) -> Value {
    let map = obj.as_object_mut().unwrap();
    if !map.contains_key("id") {
        if let Some(name) = map.get("name").cloned() {
            map.insert("id".into(), name);
        }
    }
    if !map.contains_key("displayName") {
        if let Some(name) = map.get("name").cloned() {
            map.insert("displayName".into(), name);
        }
    }
    obj
}

fn inject_main_from_disk(folder: &Path, manifest: &mut Value) -> Result<(), String> {
    let main_rel = manifest
        .get("main")
        .and_then(|v| v.as_str())
        .map(|s| s.replace('\\', "/"))
        .filter(|s| !s.is_empty());

    let mut candidates: Vec<String> = Vec::new();
    if let Some(main) = main_rel.clone() {
        candidates.push(main);
    }
    for candidate in MAIN_CANDIDATES {
        let s = (*candidate).to_string();
        if !candidates.iter().any(|c| c == &s) {
            candidates.push(s);
        }
    }

    let mut found: Option<(String, String)> = None;
    for rel in candidates {
        let path = join_relative(folder, &rel);
        if path.is_file() {
            let source = fs::read_to_string(&path)
                .map_err(|e| format!("read {}: {e}", path.display()))?;
            found = Some((rel, source));
            break;
        }
    }

    let Some((main, source)) = found else {
        return Err(
            "Missing dist/extension.js. Build the extension once (e.g. `bunx 4dext build .`), then try again.".into(),
        );
    };

    let map = manifest
        .as_object_mut()
        .ok_or_else(|| "manifest must be an object".to_string())?;
    map.insert("main".into(), Value::String(main.clone()));

    let files = map
        .entry("files".to_string())
        .or_insert_with(|| Value::Object(Map::new()));
    let files_map = files
        .as_object_mut()
        .ok_or_else(|| "manifest.files must be an object".to_string())?;
    files_map.insert(main, Value::String(source));
    Ok(())
}

fn inject_readme(folder: &Path, manifest: &mut Value) {
    let map = match manifest.as_object_mut() {
        Some(map) => map,
        None => return,
    };
    if map
        .get("readme")
        .and_then(|v| v.as_str())
        .is_some_and(|s| !s.is_empty())
    {
        return;
    }
    for name in ["README.md", "readme.md"] {
        let path = folder.join(name);
        if let Ok(text) = fs::read_to_string(path) {
            map.insert("readme".into(), Value::String(text));
            return;
        }
    }
}

fn join_relative(folder: &Path, rel: &str) -> PathBuf {
    let mut path = folder.to_path_buf();
    for part in rel.replace('\\', "/").split('/') {
        if part.is_empty() || part == "." {
            continue;
        }
        path.push(part);
    }
    path
}

/// Used by unit-style checks from commands if needed.
#[allow(dead_code)]
pub fn empty_manifest_template() -> Value {
    json!({
      "id": "user.example",
      "displayName": "Example",
      "contributes": {},
    })
}
