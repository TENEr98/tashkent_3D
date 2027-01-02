//! The city and its pieces in folders.

use std::{fs, io, path::{Path, PathBuf}};

use application::{Library, Packing, PieceName, PortError, Shelf, Source};
use domain::{Region, RegionId};

/// `frontend/public/city` of the site: its regions lie in `far`.
pub struct CityFolder { far: PathBuf }
impl CityFolder {
    pub fn new(city: impl AsRef<Path>) -> Self { Self { far: city.as_ref().join("far") } }
}
impl Source for CityFolder {
    fn regions(&self) -> Result<Vec<RegionId>, PortError> {
        let failed = |e: io::Error| PortError::failed(self.far.display().to_string(), e);
        let mut ids = Vec::new();
        for entry in fs::read_dir(&self.far).map_err(failed)? {
            let name = entry.map_err(failed)?.file_name();
            if let Some(id) = name.to_str().and_then(|n| n.strip_suffix(".json")).and_then(|n| n.parse().ok()) { ids.push(id); }
        }
        ids.sort_unstable();
        Ok(ids)
    }
    fn read(&self, id: RegionId) -> Result<Region, PortError> {
        let path = self.far.join(format!("{id}.json"));
        let bytes = fs::read(&path).map_err(|e| if e.kind() == io::ErrorKind::NotFound { PortError::Missing(id.to_string()) } else { PortError::failed(path.display().to_string(), e) })?;
        serde_json::from_slice(&bytes).map_err(|e| PortError::failed(path.display().to_string(), e))
    }
}

/// Finished pieces. Nothing half written is ever seen: a file gets its name only when it is whole.
pub struct ShelfFolder { home: PathBuf }
pub const LIST: &str = "manifest.json";
impl ShelfFolder {
    pub fn open(home: impl AsRef<Path>) -> Result<Self, PortError> {
        let home = home.as_ref().to_path_buf();
        fs::create_dir_all(&home).map_err(|e| PortError::failed(home.display().to_string(), e))?;
        Ok(Self { home })
    }
    pub fn path(&self, name: &str, packing: Packing) -> PathBuf {
        self.home.join(match packing { Packing::Plain => name.to_owned(), Packing::Brotli => format!("{name}.br") })
    }
    fn write(&self, path: &Path, bytes: &[u8]) -> Result<(), PortError> {
        let draft = path.with_extension("draft");
        fs::write(&draft, bytes).and_then(|()| fs::rename(&draft, path)).map_err(|e| PortError::failed(path.display().to_string(), e))
    }
}
impl Shelf for ShelfFolder {
    fn put(&self, name: &str, packing: Packing, bytes: &[u8]) -> Result<(), PortError> { self.write(&self.path(name, packing), bytes) }
    fn publish(&self, manifest: &[u8]) -> Result<(), PortError> { self.write(&self.home.join(LIST), manifest) }
}

/// The same folder from the other side: only read, by the one who gives pieces out.
pub struct LibraryFolder(ShelfFolder);
impl LibraryFolder {
    /// The folder has to be there already: the worker makes it.
    pub fn open(home: impl AsRef<Path>) -> Result<Self, PortError> {
        let home = home.as_ref().to_path_buf();
        if !home.is_dir() { return Err(PortError::Missing(home.display().to_string())); }
        Ok(Self(ShelfFolder { home }))
    }
    fn read(path: &Path, what: &str) -> Result<Vec<u8>, PortError> {
        fs::read(path).map_err(|e| if e.kind() == io::ErrorKind::NotFound { PortError::Missing(what.to_owned()) } else { PortError::failed(what, e) })
    }
}
impl Library for LibraryFolder {
    fn manifest(&self) -> Result<Vec<u8>, PortError> { Self::read(&self.0.home.join(LIST), LIST) }
    fn piece(&self, name: &PieceName, packing: Packing) -> Result<Vec<u8>, PortError> { Self::read(&self.0.path(name.as_str(), packing), name.as_str()) }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_was_put_on_the_shelf_can_be_taken_from_it() {
        let home = tempfile::tempdir().expect("a folder");
        assert!(matches!(LibraryFolder::open(home.path().join("nowhere")), Err(PortError::Missing(_))));
        let (shelf, library) = (ShelfFolder::open(home.path()).expect("a shelf"), LibraryFolder::open(home.path()).expect("a library"));
        assert!(matches!(library.manifest(), Err(PortError::Missing(_))));
        let name: PieceName = "0_0.near.3fa9c01b22de.json".parse().expect("a name");
        shelf.put(name.as_str(), Packing::Brotli, b"pressed").expect("put");
        shelf.publish(b"{}").expect("published");
        assert_eq!(library.manifest().expect("a list"), b"{}");
        assert_eq!(library.piece(&name, Packing::Brotli).expect("a piece"), b"pressed");
        assert!(matches!(library.piece(&name, Packing::Plain), Err(PortError::Missing(_))));
    }
    #[test]
    fn regions_are_read_from_the_folder_and_pieces_written_whole() {
        let home = tempfile::tempdir().expect("a folder");
        fs::create_dir(home.path().join("far")).expect("far");
        for (name, text) in [("0_-1.json", r#"{"cells":{}}"#), ("note.txt", "no"), ("1_1.json", "broken")] { fs::write(home.path().join("far").join(name), text).expect("written"); }
        let city = CityFolder::new(home.path());
        assert_eq!(city.regions().expect("regions").iter().map(ToString::to_string).collect::<Vec<_>>(), ["0_-1", "1_1"]);
        assert!(city.read(RegionId { col: 0, row: -1 }).is_ok());
        assert!(matches!(city.read(RegionId { col: 1, row: 1 }), Err(PortError::Failed { .. })));
        assert!(matches!(city.read(RegionId { col: 5, row: 5 }), Err(PortError::Missing(_))));
        let shelf = ShelfFolder::open(home.path().join("pieces")).expect("a shelf");
        shelf.put("a.json", Packing::Brotli, b"x").expect("put");
        shelf.publish(b"{}").expect("published");
        let mut names: Vec<_> = fs::read_dir(home.path().join("pieces")).expect("list").map(|e| e.expect("entry").file_name()).collect();
        names.sort();
        assert_eq!(names, ["a.json.br", "manifest.json"]);
    }
}
