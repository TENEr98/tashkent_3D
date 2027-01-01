//! The outside world behind the traits of `application::ports`.

pub mod folder;
pub mod press;

pub use folder::{CityFolder, ShelfFolder};
pub use press::Press;
