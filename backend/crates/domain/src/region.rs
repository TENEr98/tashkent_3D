//! Regions of sixteen squares, as `engine/ground/regions.ts` counts them: the names are the same on both sides.

use std::{fmt, str::FromStr};

/// Metres along the side of a square, and squares along the side of a region.
pub const CELL: f64 = 1000.0;
pub const SIDE: i32 = 4;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct RegionId {
    pub col: i32,
    pub row: i32,
}

/// What was said is not the name of a region.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct NotARegion(pub String);

impl fmt::Display for NotARegion {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "«{}» is not the name of a region", self.0)
    }
}
impl std::error::Error for NotARegion {}

impl RegionId {
    /// Metres from a place to the nearest edge, 0 inside.
    pub fn away(self, x: f64, z: f64) -> f64 {
        let long = f64::from(SIDE) * CELL;
        let gap = |at: f64, from: f64| (from - at).max(at - from - long).max(0.0);
        gap(x, f64::from(self.col) * long).hypot(gap(z, f64::from(self.row) * long))
    }
}
impl fmt::Display for RegionId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}_{}", self.col, self.row)
    }
}
impl FromStr for RegionId {
    type Err = NotARegion;
    fn from_str(name: &str) -> Result<Self, Self::Err> {
        let wrong = || NotARegion(name.chars().take(40).collect());
        let (col, row) = name.split_once('_').ok_or_else(wrong)?;
        // No city is a thousand regions wide; nothing but digits and a minus gets through.
        let number = |text: &str| text.parse::<i32>().ok().filter(|n| n.abs() < 1000 && text == n.to_string()).ok_or_else(wrong);
        Ok(Self { col: number(col)?, row: number(row)? })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_name_is_read_as_it_is_written_and_nothing_else_is_a_name() {
        for name in ["0_0", "-1_12", "7_-3"] {
            assert_eq!(name.parse::<RegionId>().map(|r| r.to_string()).as_deref(), Ok(name));
        }
        for name in ["", "1", "1_", "a_b", "1_2_3", "../x_1", "+1_2", "01_2", "99999_1"] {
            assert!(name.parse::<RegionId>().is_err(), "{name}");
        }
    }
    #[test]
    fn distance_is_to_the_edge() {
        let at = |col, row| RegionId { col, row };
        assert_eq!(at(0, 0).away(100.0, 3999.0), 0.0);
        assert_eq!(at(1, 0).away(1000.0, 2000.0), 3000.0);
        assert_eq!(at(-1, -1).away(300.0, 400.0), 500.0);
    }
}
