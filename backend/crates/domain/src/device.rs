//! Who asks. A device is told apart by what it can hold, not by its maker.

use crate::detail::Level;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub enum Device {
    Phone,
    Computer,
}

impl Device {
    /// How much of a region this device is shown from so far away, metres to its edge. A computer gets everything everywhere.
    pub fn level(self, away: f64) -> Level {
        match self {
            Self::Computer => Level::Near,
            Self::Phone if away < 2000.0 => Level::Near,
            Self::Phone if away < 4500.0 => Level::Middle,
            Self::Phone => Level::Far,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_near_is_whole_on_every_device() {
        assert_eq!(Device::Phone.level(0.0), Level::Near);
        assert_eq!(Device::Phone.level(3000.0), Level::Middle);
        assert_eq!(Device::Phone.level(7000.0), Level::Far);
        assert_eq!(Device::Computer.level(20_000.0), Level::Near);
    }
}
