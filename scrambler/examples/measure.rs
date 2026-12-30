use std::time::Instant;

use scrambler::EVENTS;
use scrambler::random::Seeded;
use scrambler::scramble::Scrambler;

fn main() {
    let count: usize = std::env::args().nth(1).map_or(50, |n| n.parse().unwrap());
    let mut rng = Seeded(1);
    for event in EVENTS {
        let clock = Instant::now();
        let mut scrambler = Scrambler::new();
        scrambler.scramble(event, &mut rng);
        let first = clock.elapsed();
        let mut lengths = vec![0; 101];
        let (mut slowest, clock) = (0, Instant::now());
        for _ in 0..count {
            let one = Instant::now();
            lengths[scrambler.scramble(event, &mut rng).split_whitespace().count()] += 1;
            slowest = slowest.max(one.elapsed().as_millis());
        }
        let mean = lengths.iter().enumerate().map(|(n, c)| n * c).sum::<usize>() as f64 / count as f64;
        let spread: Vec<_> = lengths.iter().enumerate().filter(|l| *l.1 > 0).collect();
        println!("{event}: first {first:.0?}, then {:.0?}, slowest {slowest}ms, {mean:.2} turns {spread:?}", clock.elapsed() / count as u32);
    }
}
