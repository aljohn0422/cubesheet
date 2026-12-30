use crate::cube::{axis, name};
use crate::random::Random;
use crate::scramble::Orientation;

const FACES: [&str; 6] = ["U", "R", "F", "D", "L", "B"];
const AMOUNTS: [&str; 3] = ["", "2", "'"];
const PINS: [&str; 9] = ["UR", "DR", "DL", "UL", "U", "R", "D", "L", "ALL"];

pub fn big_cube(size: usize, length: usize, end: &Orientation, rng: &mut impl Random) -> String {
    let layers = size / 2;
    let kinds: Vec<(usize, usize)> = (1..=layers)
        .flat_map(|deep| (0..6).map(move |face| (face, deep)))
        .filter(|&(face, deep)| face < 3 || 2 * deep < size)
        .collect();
    let mut path: Vec<(usize, usize, usize)> = Vec::new();
    while path.len() < length {
        let (face, deep) = kinds[rng.below(kinds.len() as u32) as usize];
        let mut same_axis = path.iter().rev().take_while(|before| before.0 % 3 == face % 3);
        if same_axis.all(|before| (before.0, before.1) != (face, deep)) {
            path.push((face, deep, rng.below(3) as usize));
        }
    }
    if let Some(axis) = end.turns().next().map(axis) {
        let run = path.iter().rev().take_while(|t| t.0 % 3 == axis).count();
        let last = path.split_off(path.len() - run);
        path.extend(last.into_iter().filter(|t| (t.0, t.1) != (axis + 3, size - layers - 1)));
    }
    let turns: Vec<String> = path
        .iter()
        .map(|&(face, deep, amount)| {
            let (before, after) = [("", ""), ("", "w"), ("3", "w")][deep - 1];
            format!("{before}{}{after}{}", FACES[face], AMOUNTS[amount])
        })
        .collect();
    let ending = end.turns().map(|t| format!("{}{}", layers + 1, name(t)));
    turns.into_iter().chain(ending).collect::<Vec<_>>().join(" ")
}

pub fn megaminx(rng: &mut impl Random) -> String {
    let line = |_| {
        let ways: [usize; 10] = std::array::from_fn(|_| rng.below(2) as usize);
        let turns: Vec<String> =
            ways.iter().enumerate().map(|(i, &way)| format!("{}{}", ["R", "D"][i % 2], ["++", "--"][way])).collect();
        turns.join(" ") + [" U", " U'"][ways[9]]
    };
    (0..7).map(line).collect::<Vec<_>>().join("\n")
}

pub fn clock(rng: &mut impl Random) -> String {
    let mut side = |pins: &[&str]| -> String {
        let turn = |pin: &&str| {
            let hours = rng.below(12) as i32 - 5;
            format!("{pin}{}{}", hours.abs(), if hours < 0 { "-" } else { "+" })
        };
        pins.iter().map(turn).collect::<Vec<_>>().join(" ")
    };
    [side(&PINS), side(&PINS[4..])].join(" y2 ")
}
