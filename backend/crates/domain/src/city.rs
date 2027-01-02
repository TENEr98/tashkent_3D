//! The overview of the city as `engine/types.ts` describes it. Only what the rules look at has a name here; the rest is carried along as it came.

use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

/// Corners as x, z, x, z, … in decimetres from the corner of the square. Rings are not closed.
pub type Points = Vec<i32>;
/// What this side has no opinion about.
pub type Rest = Map<String, Value>;

#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Region {
    pub cells: BTreeMap<String, Cell>,
    /// Lane lines by square.
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub marks: BTreeMap<String, Value>,
}
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Cell {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub buildings: Vec<Building>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub roads: Vec<Road>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub areas: Vec<Area>,
    #[serde(flatten)]
    pub rest: Rest,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Building {
    pub p: Points,
    /// Courtyards.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub o: Option<Vec<Points>>,
    /// Top above the ground, decimetres.
    pub h: i32,
    #[serde(flatten)]
    pub rest: Rest,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Road {
    pub p: Points,
    /// 0 street, 1 avenue, 2 railway, 3 footpath, 4 runway.
    pub c: u8,
    #[serde(flatten)]
    pub rest: Rest,
}
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Area {
    pub p: Points,
    pub k: String,
    #[serde(flatten)]
    pub rest: Rest,
}
