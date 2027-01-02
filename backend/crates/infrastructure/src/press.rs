//! Compression and names.

use std::io::Write;

use application::{Packer, PortError};
use sha2::{Digest, Sha256};

/// `quality` from 0 to 11: pieces are packed once and sent a thousand times, so the slowest is the cheapest.
pub struct Press { pub quality: u32 }
impl Default for Press { fn default() -> Self { Self { quality: 11 } } }

impl Packer for Press {
    fn brotli(&self, bytes: &[u8]) -> Result<Vec<u8>, PortError> {
        let mut out = Vec::with_capacity(bytes.len() / 4);
        {
            let mut writer = brotli::CompressorWriter::new(&mut out, 1 << 16, self.quality, 22);
            writer.write_all(bytes).and_then(|()| writer.flush()).map_err(|e| PortError::failed("brotli", e))?;
        }
        Ok(out)
    }
    fn fingerprint(&self, bytes: &[u8]) -> String {
        Sha256::digest(bytes).iter().take(6).map(|b| format!("{b:02x}")).collect()
    }
}

#[cfg(test)]
mod tests {
    use std::io::Read;

    use super::*;

    #[test]
    fn what_is_pressed_can_be_read_again() {
        let text = "Ташкент ".repeat(500);
        let packed = Press::default().brotli(text.as_bytes()).expect("packed");
        assert!(packed.len() < 100);
        let mut back = String::new();
        brotli::Decompressor::new(packed.as_slice(), 4096).read_to_string(&mut back).expect("unpacked");
        assert_eq!(back, text);
    }
    #[test]
    fn a_name_follows_from_the_bytes() {
        let p = Press::default();
        assert_eq!(p.fingerprint(b"a"), p.fingerprint(b"a"));
        assert_ne!(p.fingerprint(b"a"), p.fingerprint(b"b"));
        assert_eq!(p.fingerprint(b"a").len(), 12);
    }
}
