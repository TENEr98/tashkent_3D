//! The list of all pieces: what the site reads first.

use std::collections::BTreeMap;

use domain::{Level, RegionId};
use serde::{Deserialize, Serialize};

/// Number of the format of pieces and of this list. Site and server each know one; when it changes, both change.
pub const FORMAT: u32 = 1;

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Piece {
    /// Its file; the name follows from what is in it, so that it may be kept by browsers for ever.
    pub name: String,
    /// Bytes as it is and as it travels.
    pub plain: usize,
    pub packed: usize,
}
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Manifest {
    pub format: u32,
    /// By region, then by level: `near`, `middle`, `far`.
    pub regions: BTreeMap<String, BTreeMap<String, Piece>>,
}
impl Default for Manifest {
    fn default() -> Self { Self { format: FORMAT, regions: BTreeMap::new() } }
}
impl Manifest {
    pub fn add(&mut self, id: RegionId, level: Level, piece: Piece) {
        self.regions.entry(id.to_string()).or_default().insert(level.to_string(), piece);
    }
    pub fn find(&self, id: RegionId, level: Level) -> Option<&Piece> {
        self.regions.get(&id.to_string())?.get(level.name())
    }
}
