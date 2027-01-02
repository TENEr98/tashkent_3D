//! Who may know whom. The rules of the city know nobody; what can be done with them knows only them; files and network are at the edge.
//! When this test fails, a dependency has been added in the wrong direction: turn it round with a trait in `application/src/ports.rs`.

use std::{fs, path::Path};

const OURS: [&str; 5] = ["domain", "application", "infrastructure", "api", "worker"];
const MAY_KNOW: [(&str, &[&str]); 5] = [
    ("domain", &[]),
    ("application", &["domain"]),
    ("infrastructure", &["application", "domain"]),
    ("api", &["application", "domain", "infrastructure"]),
    ("worker", &["application", "domain", "infrastructure"]),
];
/// What has to do with files, network and threads has no business in the two inner circles.
const OUTSIDE: [&str; 8] = ["axum", "hyper", "reqwest", "tokio", "tower-http", "brotli", "clap", "sqlx"];

#[test]
fn dependencies_point_inwards() {
    let crates = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let mut seen: Vec<String> = fs::read_dir(&crates).expect("crates").map(|e| e.expect("entry").file_name().to_string_lossy().into_owned()).collect();
    seen.sort();
    let mut known: Vec<&str> = OURS.to_vec();
    known.sort_unstable();
    assert_eq!(seen, known, "a new crate needs its place in this test");
    for (name, allowed) in MAY_KNOW {
        let text = fs::read_to_string(crates.join(name).join("Cargo.toml")).expect("Cargo.toml");
        // Only what the crate itself is built of: tests may use anything.
        let own = text.split("[dependencies]").nth(1).map(|rest| rest.split("\n[").next().unwrap_or_default()).unwrap_or_default();
        let used: Vec<&str> = own.lines().filter_map(|line| line.split(['.', '=', ' ']).next()).filter(|n| !n.is_empty() && !n.starts_with('#')).collect();
        for one in &used {
            assert!(!OURS.contains(one) || allowed.contains(one), "{name} may not know {one}");
            assert!(!matches!(name, "domain" | "application") || !OUTSIDE.contains(one), "{name} may not depend on {one}");
        }
    }
}
