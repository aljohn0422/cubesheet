use crate::cube::{Cube, Turns, axis, name, undo};
use crate::cube4::{Effort, FourSolver};
use crate::random::Random;
use crate::three::{Start, ThreeSolver};

const THREE_BUDGET: usize = 3_000;
const RW: usize = 21;
const FW: usize = 24;
const UW: usize = 18;

pub struct Scrambler {
    pub turns: Turns,
    pub three: ThreeSolver,
    four: Option<FourSolver>,
    warm: bool,
}

pub fn write(path: &[u8]) -> String {
    path.iter().map(|&t| name(t as usize)).collect::<Vec<_>>().join(" ")
}

pub fn backwards(path: &[u8]) -> Vec<u8> {
    path.iter().rev().map(|&t| undo(t as usize) as u8).collect()
}

pub fn same_puzzle(turns: &Turns, a: &Cube, b: &Cube) -> bool {
    turns.rotation.iter().any(|r| a.then(r).looks_like(b))
}

pub struct Orientation([Option<usize>; 2]);

impl Orientation {
    pub const NONE: Self = Self([None, None]);

    pub fn random(rng: &mut impl Random) -> Self {
        let first = [None, Some(RW), Some(RW + 1), Some(RW + 2), Some(FW), Some(FW + 2)][rng.below(6) as usize];
        let second = [None, Some(UW), Some(UW + 1), Some(UW + 2)][rng.below(4) as usize];
        Self([first, second])
    }

    pub fn turns(&self) -> impl Iterator<Item = usize> {
        self.0.into_iter().flatten()
    }

    fn first_axis(&self) -> Option<usize> {
        self.turns().next().map(axis)
    }

    fn write(&self, four: bool) -> String {
        let named = |t: usize| match four {
            true => name(t).replace("Uw", "y").replace("Rw", "x").replace("Fw", "z"),
            false => name(t).to_string(),
        };
        self.turns().map(|t| format!(" {}", named(t))).collect()
    }
}

impl Scrambler {
    pub fn new() -> Self {
        let turns = Turns::new();
        Self { three: ThreeSolver::new(&turns), turns, four: None, warm: false }
    }

    pub fn reach_three(&self, state: &Cube, before: &Orientation) -> Vec<u8> {
        let start = [Start { cube: *state, cost: 0 }];
        let path = backwards(&self.three.solve(&self.turns, &start, 0, THREE_BUDGET, before.first_axis()).turns);
        let reached = self.turns.play(Cube::solved(), &path);
        assert!(reached.corners == state.corners && reached.wings == state.wings);
        path
    }

    pub fn reach_four(&mut self, state: &Cube) -> Vec<u8> {
        let Self { turns, three, four, .. } = self;
        let four = match four {
            None => four.insert(FourSolver::new(turns, Effort::QUICK)),
            Some(four) => {
                four.improve(turns, Effort::FULL);
                four
            }
        };
        let solution = four.solve(turns, three, state);
        let end = turns.play(*state, &solution);
        let frame = turns.rotation.iter().find(|r| r.looks_like(&end)).unwrap();
        let path = turns.hold(frame, &backwards(&solution));
        assert!(same_puzzle(turns, &turns.play(Cube::solved(), &path), state));
        path
    }

    pub fn scramble(&mut self, event: &str, rng: &mut impl Random) -> String {
        let (four, blind) = match event {
            "333" | "333oh" => (false, false),
            "333bf" => (false, true),
            "444" => (true, false),
            "444bf" => (true, true),
            _ => panic!("{event}"),
        };
        if self.warm {
            self.three.improve();
        }
        self.warm = true;
        loop {
            let orientation = if blind { Orientation::random(rng) } else { Orientation::NONE };
            let state = if four { FourSolver::random_state(rng) } else { ThreeSolver::random_state(rng) };
            if self.turns.near_solved(&state) {
                continue;
            }
            let path = if four { self.reach_four(&state) } else { self.reach_three(&state, &orientation) };
            return write(&path) + &orientation.write(four);
        }
    }
}
