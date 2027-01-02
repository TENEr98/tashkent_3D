//! How much of the city is shown from far away. What is near is never touched: a level may leave out only what cannot be seen from its distance
//! on a small screen through the haze of the city.

use std::{fmt, str::FromStr};

use crate::{city::{Cell, Region}, outline};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Level {
    /// Everything.
    Near,
    /// From two kilometres on.
    Middle,
    /// From four and a half kilometres on: a skyline.
    Far,
}
pub const LEVELS: [Level; 3] = [Level::Near, Level::Middle, Level::Far];

/// What a level asks of a thing to be shown at all.
struct Wants {
    /// Bends of outlines and roads below this are straightened, decimetres: a tenth of a point of the screen from there.
    slack: f64,
    /// Houses lower than `high` decimetres are shown only when they cover so many square metres.
    high: i32,
    wide: f64,
    /// Kinds of roads, and the smallest green or water, square metres.
    roads: &'static [u8],
    field: f64,
    /// Things without which the region does well.
    drops: &'static [&'static str],
}
const SMALL: &[&str] = &["gores", "arrows", "stops", "signs", "boards", "corners", "tapers", "guards", "middles", "kerbs", "holes", "parked", "fences", "pavements", "crossings", "works", "lamps", "bridgeLamps", "trees", "marks"];

impl Level {
    fn wants(self) -> Option<Wants> {
        match self {
            Self::Near => None,
            Self::Middle => Some(Wants { slack: 6.0, high: 60, wide: 150.0, roads: &[0, 1, 2, 4], field: 400.0, drops: SMALL }),
            Self::Far => Some(Wants { slack: 15.0, high: 120, wide: 900.0, roads: &[0, 1, 4], field: 4000.0, drops: SMALL }),
        }
    }
    pub fn name(self) -> &'static str {
        match self { Self::Near => "near", Self::Middle => "middle", Self::Far => "far" }
    }
}
impl fmt::Display for Level {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result { f.write_str(self.name()) }
}
impl FromStr for Level {
    type Err = ();
    fn from_str(name: &str) -> Result<Self, ()> { LEVELS.into_iter().find(|l| l.name() == name).ok_or(()) }
}

/// The same region as it is shown from afar.
pub fn lighten(region: &Region, level: Level) -> Region {
    let Some(wants) = level.wants() else { return region.clone() };
    Region { cells: region.cells.iter().map(|(key, cell)| (key.clone(), lighter(cell, &wants))).collect(), marks: Default::default() }
}

fn lighter(cell: &Cell, wants: &Wants) -> Cell {
    let mut cell = cell.clone();
    for name in wants.drops { cell.rest.remove(*name); }
    cell.buildings.retain(|b| b.h >= wants.high || outline::area(&b.p) >= wants.wide);
    for b in &mut cell.buildings {
        b.p = outline::ring(&b.p, wants.slack);
        // A courtyard that is narrower than a street is a dark spot from there.
        if let Some(yards) = &mut b.o {
            yards.retain(|yard| outline::area(yard) >= wants.wide);
            for yard in yards.iter_mut() { *yard = outline::ring(yard, wants.slack); }
        }
        if b.o.as_ref().is_some_and(Vec::is_empty) { b.o = None; }
    }
    cell.roads.retain(|road| wants.roads.contains(&road.c));
    // The numbers that belong to a raised road go by its corners: it keeps all of them.
    for road in cell.roads.iter_mut().filter(|road| !road.rest.contains_key("y")) { road.p = outline::line(&road.p, wants.slack); }
    cell.areas.retain(|area| area.k != "pitch" && outline::area(&area.p) >= wants.field);
    for area in &mut cell.areas { area.p = outline::ring(&area.p, wants.slack); }
    cell
}

#[cfg(test)]
mod tests {
    use super::*;

    fn region() -> Region {
        serde_json::from_str(r#"{"cells":{"0_0":{
            "buildings":[{"p":[0,0,100,0,100,100,0,100],"h":30,"k":0},{"p":[0,0,100,0,100,100,0,100],"h":300,"k":1,"n":"tower"},{"p":[0,0,500,2,1000,0,1000,1000,0,1000],"h":40,"k":2}],
            "roads":[{"p":[0,0,50,2,100,0],"c":1,"w":120},{"p":[0,0,50,2,100,0],"y":[0,50,0],"c":1,"w":120},{"p":[0,0,9,9],"c":3,"w":20}],
            "areas":[{"p":[0,0,100,0,100,100,0,100],"k":"green"},{"p":[0,0,2000,0,2000,2000,0,2000],"k":"water"},{"p":[0,0,2000,0,2000,2000,0,2000],"k":"pitch","s":"soccer"}],
            "waterways":[{"p":[0,0,9,9],"w":30}],"lamps":[1,2,3]}},"marks":{"0_0":[{"p":[0,0,1,1],"w":3}]}}"#).expect("a region")
    }

    #[test]
    fn near_by_nothing_is_lost() {
        assert_eq!(lighten(&region(), Level::Near), region());
    }
    #[test]
    fn from_afar_what_is_tall_or_wide_stays_and_small_things_go() {
        let far = lighten(&region(), Level::Middle);
        let cell = &far.cells["0_0"];
        assert_eq!(cell.buildings.iter().map(|b| b.h).collect::<Vec<_>>(), [300, 40]);
        assert_eq!(cell.buildings[0].rest["n"], "tower");
        assert_eq!(cell.buildings[1].p.len(), 8, "a corner on a straight wall is gone");
        assert_eq!(cell.roads.iter().map(|r| r.p.len()).collect::<Vec<_>>(), [4, 6], "a raised road keeps its corners, a path is gone");
        assert_eq!(cell.areas.iter().map(|a| a.k.as_str()).collect::<Vec<_>>(), ["water"]);
        assert!(cell.rest.contains_key("waterways") && !cell.rest.contains_key("lamps"));
        assert!(far.marks.is_empty());
    }
    #[test]
    fn each_level_shows_no_more_than_the_one_before() {
        let size = |level| serde_json::to_string(&lighten(&region(), level)).map(|s| s.len()).unwrap_or(0);
        assert!(size(Level::Near) > size(Level::Middle) && size(Level::Middle) >= size(Level::Far));
    }
}
