use crate::cube::{Cube, Turns, name, undo};
use crate::cube4::{Effort, FourSolver};
use crate::random::Random;
use crate::three::{Start, ThreeSolver};

const THREE_ENOUGH: usize = 20;
const THREE_BUDGET: usize = 20_000;
const RW: usize = 21;
const FW: usize = 24;
const UW: usize = 18;

pub struct Scrambler {
    pub turns: Turns,
    pub three: ThreeSolver,
    four: Option<FourSolver>,
}

pub fn write(path: &[u8]) -> String {
    path.iter().map(|&t| name(t as usize)).collect::<Vec<_>>().join(" ")
}

pub fn backwards(path: &[u8]) -> Vec<u8> {
    path.iter().rev().map(|&t| undo(t as usize) as u8).collect()
}

pub fn same_puzzle(turns: &Turns, a: &Cube, b: &Cube) -> bool {
    turns.rotation.iter().any(|r| a.relabelled(r).looks_like(b))
}

pub fn turn_whole_cube(path: &mut Vec<u8>, rng: &mut impl Random) {
    let first = [None, Some(RW), Some(RW + 1), Some(RW + 2), Some(FW), Some(FW + 2)][rng.below(6) as usize];
    let second = [None, Some(UW), Some(UW + 1), Some(UW + 2)][rng.below(4) as usize];
    for turn in [first, second].into_iter().flatten() {
        match path.last().copied().map(usize::from) {
            Some(last) if last / 3 == turn / 3 => {
                path.pop();
                let quarters = (last % 3 + turn % 3 + 2) % 4;
                if quarters > 0 {
                    path.push((turn / 3 * 3 + quarters - 1) as u8);
                }
            }
            _ => path.push(turn as u8),
        }
    }
}

impl Scrambler {
    pub fn new() -> Self {
        let turns = Turns::new();
        Self { three: ThreeSolver::new(&turns), turns, four: None }
    }

    pub fn reach_three(&self, state: &Cube) -> Vec<u8> {
        let start = [Start { cube: *state, cost: 0 }];
        let path = backwards(&self.three.solve(&self.turns, &start, THREE_ENOUGH, THREE_BUDGET).turns);
        let reached = self.turns.play(Cube::solved(), &path);
        assert!(reached.corners == state.corners && reached.wings == state.wings);
        path
    }

    pub fn reach_four(&mut self, state: &Cube) -> Vec<u8> {
        let Self { turns, three, four } = self;
        let four = four.get_or_insert_with(|| FourSolver::new(turns, Effort::default()));
        let path = backwards(&four.solve(turns, three, state));
        assert!(same_puzzle(turns, &turns.play(Cube::solved(), &path), state));
        path
    }

    fn from_random_state(&mut self, rng: &mut impl Random, four: bool, blind: bool) -> Vec<u8> {
        loop {
            let state = if four { FourSolver::random_state(rng) } else { ThreeSolver::random_state(rng) };
            let mut path = if four { self.reach_four(&state) } else { self.reach_three(&state) };
            if blind {
                turn_whole_cube(&mut path, rng);
            }
            let turn = if four { &self.turns.turn } else { &self.turns.turn_on_three };
            let reached = path.iter().fold(Cube::solved(), |c, &t| c.then(&turn[t as usize]));
            if !self.turns.near_solved(&reached) {
                return path;
            }
        }
    }

    pub fn scramble(&mut self, event: &str, rng: &mut impl Random) -> String {
        let (four, blind) = match event {
            "333" | "333oh" => (false, false),
            "333bf" => (false, true),
            "444" => (true, false),
            "444bf" => (true, true),
            _ => panic!("{event}"),
        };
        write(&self.from_random_state(rng, four, blind))
    }
}
