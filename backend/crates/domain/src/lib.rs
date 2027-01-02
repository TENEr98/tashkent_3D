//! What a city, a piece of it and a level of detail are. Rules only: no files, no network, no clock.

pub mod city;
pub mod detail;
pub mod device;
pub mod outline;
pub mod region;

pub use city::Region;
pub use detail::{Level, lighten};
pub use device::Device;
pub use region::RegionId;
