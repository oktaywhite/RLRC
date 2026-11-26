use std::path::{Path, PathBuf};

/// Resolves standard local Rocket League replay directories for Steam and Epic Games.
/// EAC-safe: reads local filesystem paths only; zero process or memory access.
pub fn resolve_replay_directories(documents_dir: &Path) -> [PathBuf; 2] {
    let base = documents_dir
        .join("My Games")
        .join("Rocket League")
        .join("TAGame");
    [base.join("Demos"), base.join("DemosEpic")]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resolves_steam_and_epic_replay_folders() {
        let docs = Path::new("C:\\Users\\Player\\Documents");
        let dirs = resolve_replay_directories(docs);
        assert!(dirs[0].ends_with(Path::new("TAGame").join("Demos")));
        assert!(dirs[1].ends_with(Path::new("TAGame").join("DemosEpic")));
    }
}
