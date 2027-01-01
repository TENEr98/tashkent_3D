//! Outlines with fewer corners.

use crate::city::Points;

/// Twice the area of a ring, square decimetres.
fn doubled(p: &[i32]) -> i64 {
    let n = p.len() / 2;
    (0..n).map(|i| { let j = (i + 1) % n; i64::from(p[i * 2]) * i64::from(p[j * 2 + 1]) - i64::from(p[j * 2]) * i64::from(p[i * 2 + 1]) }).sum::<i64>()
}
/// Square metres inside a ring.
pub fn area(p: &[i32]) -> f64 {
    doubled(p).unsigned_abs() as f64 / 200.0
}

/// How far corner `i` lies from the line between `a` and `b`, decimetres.
fn off(p: &[i32], i: usize, a: usize, b: usize) -> f64 {
    let at = |k: usize| (f64::from(p[k * 2]), f64::from(p[k * 2 + 1]));
    let ((x, y), (ax, ay), (bx, by)) = (at(i), at(a), at(b));
    let (dx, dy) = (bx - ax, by - ay);
    let long = dx.hypot(dy);
    if long == 0.0 { (x - ax).hypot(y - ay) } else { ((x - ax) * dy - (y - ay) * dx).abs() / long }
}
/// Keeps, between two corners that stay, those further than `slack` from the straight line (Douglas and Peucker).
fn thin(p: &[i32], from: usize, to: usize, slack: f64, keep: &mut [bool]) {
    let mut open = vec![(from, to)];
    while let Some((a, b)) = open.pop() {
        let Some((far, i)) = (a + 1..b).map(|i| (off(p, i, a, b), i)).max_by(|m, n| m.0.total_cmp(&n.0)) else { continue };
        if far > slack {
            keep[i] = true;
            open.extend([(a, i), (i, b)]);
        }
    }
}

/// A line whose bends of less than `slack` decimetres are gone; its ends stay where they are, so that roads still meet.
pub fn line(p: &[i32], slack: f64) -> Points {
    let n = p.len() / 2;
    if n < 3 { return p.to_vec(); }
    let mut keep = vec![false; n];
    (keep[0], keep[n - 1]) = (true, true);
    thin(p, 0, n - 1, slack, &mut keep);
    kept(p, &keep)
}
/// The same for a ring. One that would lose its shape, or a tenth of its area, is left as it was.
pub fn ring(p: &[i32], slack: f64) -> Points {
    let n = p.len() / 2;
    if n < 5 { return p.to_vec(); }
    // Two corners far apart hold it; between them it is two lines.
    let apart = |i: usize| f64::from(p[i * 2] - p[0]).hypot(f64::from(p[i * 2 + 1] - p[1]));
    let opposite = (1..n).max_by(|&i, &j| apart(i).total_cmp(&apart(j))).unwrap_or(n / 2);
    let closed: Points = p.iter().copied().chain([p[0], p[1]]).collect();
    let mut keep = vec![false; n + 1];
    (keep[0], keep[opposite]) = (true, true);
    thin(&closed, 0, opposite, slack, &mut keep);
    thin(&closed, opposite, n, slack, &mut keep);
    let less = kept(p, &keep[..n]);
    let (was, now) = (doubled(p), doubled(&less));
    if less.len() < 6 || was.signum() != now.signum() || (was - now).abs() * 10 > was.abs() { p.to_vec() } else { less }
}
fn kept(p: &[i32], keep: &[bool]) -> Points {
    keep.iter().enumerate().filter(|(_, stays)| **stays).flat_map(|(i, _)| [p[i * 2], p[i * 2 + 1]]).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn corners_on_a_straight_wall_go_and_real_ones_stay() {
        let square = [0, 0, 50, 1, 100, 0, 100, 100, 50, 100, 0, 100];
        assert_eq!(ring(&square, 5.0), [0, 0, 100, 0, 100, 100, 0, 100]);
        assert_eq!(area(&ring(&square, 5.0)), 100.0);
    }
    #[test]
    fn a_house_never_turns_inside_out_or_shrinks_away() {
        // A star whose every second corner would go: a tenth of it is more than that.
        let star: Vec<i32> = (0..10).flat_map(|i| { let (r, a) = (if i % 2 == 0 { 100.0 } else { 40.0 }, f64::from(i) * 0.628_318); [(r * a.cos()) as i32, (r * a.sin()) as i32] }).collect();
        assert_eq!(ring(&star, 200.0), star);
        assert_eq!(ring(&[0, 0, 10, 0, 10, 10, 0, 10], 50.0), [0, 0, 10, 0, 10, 10, 0, 10]);
    }
    #[test]
    fn a_road_keeps_its_ends() {
        let road = [0, 0, 10, 1, 20, 0, 30, 40, 40, 0];
        assert_eq!(line(&road, 5.0), [0, 0, 20, 0, 30, 40, 40, 0]);
        assert_eq!(line(&[3, 4, 5, 6], 99.0), [3, 4, 5, 6]);
    }
}
