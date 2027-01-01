//! What the use cases need from the outside. Each has one true form in `infrastructure` and another one, in memory, in the tests.

use domain::{Region, RegionId};
use thiserror::Error;

use crate::PieceName;

#[derive(Debug, Error)]
pub enum PortError {
    #[error("{what}: {why}")]
    Failed { what: String, why: String },
    #[error("{0} is not there")]
    Missing(String),
}
impl PortError {
    pub fn failed(what: impl Into<String>, why: impl ToString) -> Self {
        Self::Failed { what: what.into(), why: why.to_string() }
    }
}

/// Where the city comes from.
pub trait Source {
    fn regions(&self) -> Result<Vec<RegionId>, PortError>;
    fn read(&self, id: RegionId) -> Result<Region, PortError>;
}

/// In what form a piece lies on the shelf; the names are those of HTTP.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Packing {
    Plain,
    Brotli,
}
/// Makes bytes smaller, and gives them a name of their own: the same bytes always have the same one.
pub trait Packer: Sync {
    fn brotli(&self, bytes: &[u8]) -> Result<Vec<u8>, PortError>;
    fn fingerprint(&self, bytes: &[u8]) -> String;
}

/// Where finished pieces are taken from, to be given out.
pub trait Library: Send + Sync {
    fn manifest(&self) -> Result<Vec<u8>, PortError>;
    fn piece(&self, name: &PieceName, packing: Packing) -> Result<Vec<u8>, PortError>;
}

/// Where finished pieces lie.
pub trait Shelf: Sync {
    fn put(&self, name: &str, packing: Packing, bytes: &[u8]) -> Result<(), PortError>;
    /// The list goes last: until then nobody sees the new pieces, and the old ones are still there.
    fn publish(&self, manifest: &[u8]) -> Result<(), PortError>;
}
