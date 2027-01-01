//! Names of pieces. They come from strangers and end as names of files, so only what looks exactly like one gets through.

use std::{fmt, str::FromStr};

use domain::{Level, RegionId};

/// `0_-1.middle.3fa9c01b22de.json`: the region, the level and the fingerprint of what is inside.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct PieceName(String);

/// What was asked for cannot be the name of a piece.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct NotAName;
impl fmt::Display for NotAName {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { f.write_str("this is not the name of a piece") }
}
impl std::error::Error for NotAName {}

impl PieceName {
    /// Letters of a fingerprint.
    pub const FINGERPRINT: usize = 12;
    pub fn new(region: RegionId, level: Level, fingerprint: &str) -> Self { Self(format!("{region}.{level}.{fingerprint}.json")) }
    pub fn as_str(&self) -> &str { &self.0 }
}
impl fmt::Display for PieceName {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { f.write_str(&self.0) }
}
impl FromStr for PieceName {
    type Err = NotAName;
    fn from_str(name: &str) -> Result<Self, NotAName> {
        let parts: Vec<&str> = name.split('.').collect();
        let [region, level, print, "json"] = parts[..] else { return Err(NotAName) };
        let print_is_fine = print.len() == Self::FINGERPRINT && print.bytes().all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b));
        if region.parse::<RegionId>().is_err() || level.parse::<Level>().is_err() || !print_is_fine { return Err(NotAName); }
        Ok(Self(name.to_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_is_read_as_it_was_made_and_nothing_else_passes() {
        let made = PieceName::new(RegionId { col: 0, row: -1 }, Level::Middle, "3fa9c01b22de");
        assert_eq!(made.as_str().parse(), Ok(made.clone()));
        for name in ["", "manifest.json", "../../etc/passwd", "0_0.near.3fa9c01b22de.json.br", "0_0.near.3FA9C01B22DE.json", "0_0.near.3fa9.json", "0_0.whole.3fa9c01b22de.json", "0_0.near.3fa9c01b22de.jso", "a_0.near.3fa9c01b22de.json", "0_0.near./fa9c01b22de.json"] {
            assert!(name.parse::<PieceName>().is_err(), "{name}");
        }
    }
}
