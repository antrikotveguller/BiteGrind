use std::process::Command;

const ALLOWED_EXTERNAL_URLS: &[&str] = &[
    "https://github.com/antrikotveguller",
    "https://antrikotveguller.itch.io/",
    "https://www.youtube.com/@AntrikotVeGuller",
    "https://www.instagram.com/antrikotveguller/",
    "https://www.linkedin.com/in/antrikotveguller/",
    "https://letterboxd.com/antrikotvegul/",
];

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let matched = ALLOWED_EXTERNAL_URLS
        .iter()
        .copied()
        .find(|allowed| *allowed == url)
        .ok_or_else(|| "URL is not allowlisted".to_string())?;

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        Command::new("rundll32.exe")
            .args(["url.dll,FileProtocolHandler", matched])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|err| err.to_string())?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(matched)
            .spawn()
            .map_err(|err| err.to_string())?;
    }

    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(matched)
            .spawn()
            .map_err(|err| err.to_string())?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![open_external_url])
        .run(tauri::generate_context!())
        .expect("error while running BiteGrind Tauri application");
}
