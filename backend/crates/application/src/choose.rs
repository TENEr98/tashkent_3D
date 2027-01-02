//! At the moment of asking: which piece this device gets.

use domain::{Device, Level, RegionId};

use crate::{Manifest, Piece};

/// A region, and how far from it the visitor is, metres.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Wish {
    pub region: RegionId,
    pub device: Device,
    pub away: f64,
}

/// The piece for this wish, and its level. A level that was not prepared is replaced by the next fuller one.
pub fn choose(manifest: &Manifest, wish: Wish) -> Option<(Level, &Piece)> {
    let wanted = wish.device.level(wish.away.max(0.0));
    [Level::Far, Level::Middle, Level::Near].into_iter().filter(|&level| level <= wanted).find_map(|level| manifest.find(wish.region, level).map(|piece| (level, piece)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_phone_gets_less_from_afar_and_never_nothing_when_there_is_more() {
        let region = RegionId { col: 1, row: 1 };
        let mut list = Manifest::default();
        for level in [Level::Near, Level::Middle] { list.add(region, level, Piece { name: level.to_string(), plain: 2, packed: 1 }); }
        let got = |device, away| choose(&list, Wish { region, device, away }).map(|(_, p)| p.name.as_str());
        assert_eq!(got(Device::Phone, 0.0), Some("near"));
        assert_eq!(got(Device::Phone, 3000.0), Some("middle"));
        assert_eq!(got(Device::Phone, 9000.0), Some("middle"), "far was not prepared");
        assert_eq!(got(Device::Computer, 9000.0), Some("near"));
        assert_eq!(choose(&list, Wish { region: RegionId { col: 9, row: 9 }, device: Device::Phone, away: 0.0 }), None);
    }
}
