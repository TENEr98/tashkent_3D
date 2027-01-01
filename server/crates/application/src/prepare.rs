//! Beforehand: every region at every level, packed and put on the shelf.

use domain::{detail::LEVELS, lighten};
use thiserror::Error;

use crate::{Manifest, Packer, Packing, Piece, PieceName, PortError, Shelf, Source};

#[derive(Debug, Error)]
pub enum PrepareError {
    #[error(transparent)]
    Port(#[from] PortError),
    #[error("a piece could not be written down: {0}")]
    Format(#[from] serde_json::Error),
    #[error("there are no regions: is the folder of the city right?")]
    Empty,
}
/// What came of it.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Report {
    pub regions: usize,
    /// Bytes as they travel, by level in the order of `LEVELS`.
    pub packed: [usize; 3],
}

pub fn prepare(source: &dyn Source, packer: &dyn Packer, shelf: &dyn Shelf) -> Result<Report, PrepareError> {
    let ids = source.regions()?;
    if ids.is_empty() { return Err(PrepareError::Empty); }
    let (mut manifest, mut report) = (Manifest::default(), Report { regions: ids.len(), ..Report::default() });
    for id in ids {
        let region = source.read(id)?;
        for (i, level) in LEVELS.into_iter().enumerate() {
            let plain = serde_json::to_vec(&lighten(&region, level))?;
            let packed = packer.brotli(&plain)?;
            let name = PieceName::new(id, level, &packer.fingerprint(&plain));
            shelf.put(name.as_str(), Packing::Plain, &plain)?;
            shelf.put(name.as_str(), Packing::Brotli, &packed)?;
            report.packed[i] += packed.len();
            manifest.add(id, level, Piece { name: name.to_string(), plain: plain.len(), packed: packed.len() });
        }
    }
    shelf.publish(&serde_json::to_vec(&manifest)?)?;
    Ok(report)
}

#[cfg(test)]
mod tests {
    use std::sync::Mutex;

    use domain::{Region, RegionId};

    use super::*;

    struct City;
    impl Source for City {
        fn regions(&self) -> Result<Vec<RegionId>, PortError> { Ok(vec![RegionId { col: 0, row: 0 }, RegionId { col: -1, row: 2 }]) }
        fn read(&self, id: RegionId) -> Result<Region, PortError> {
            serde_json::from_str(&format!(r#"{{"cells":{{"{id}":{{"buildings":[{{"p":[0,0,9,0,9,9],"h":20,"k":0}}],"lamps":[1,2,3]}}}}}}"#)).map_err(|e| PortError::failed("city", e))
        }
    }
    struct Press;
    impl Packer for Press {
        fn brotli(&self, bytes: &[u8]) -> Result<Vec<u8>, PortError> { Ok(bytes[..bytes.len() / 2].to_vec()) }
        fn fingerprint(&self, bytes: &[u8]) -> String { format!("{:x}", bytes.iter().map(|&b| usize::from(b)).sum::<usize>()) }
    }
    #[derive(Default)]
    struct Box_(Mutex<Vec<String>>);
    impl Box_ {
        fn note(&self, what: String) -> Result<(), PortError> { self.0.lock().map_err(|e| PortError::failed("box", e))?.push(what); Ok(()) }
    }
    impl Shelf for Box_ {
        fn put(&self, name: &str, packing: Packing, _: &[u8]) -> Result<(), PortError> { self.note(format!("{name} {packing:?}")) }
        fn publish(&self, manifest: &[u8]) -> Result<(), PortError> { self.note(String::from_utf8_lossy(manifest).into_owned()) }
    }

    #[test]
    fn every_region_gets_every_level_and_the_list_goes_last() {
        let shelf = Box_::default();
        let report = prepare(&City, &Press, &shelf).expect("prepared");
        let notes = shelf.0.into_inner().expect("notes");
        assert_eq!(report.regions, 2);
        assert_eq!(notes.len(), 2 * 3 * 2 + 1);
        let manifest: Manifest = serde_json::from_str(notes.last().expect("a list")).expect("the list");
        assert_eq!(manifest.format, crate::FORMAT);
        let piece = manifest.find(RegionId { col: -1, row: 2 }, domain::Level::Far).expect("a piece");
        assert!(notes[..12].iter().any(|n| n.starts_with(&piece.name)));
        assert!(piece.packed < piece.plain);
    }
}
