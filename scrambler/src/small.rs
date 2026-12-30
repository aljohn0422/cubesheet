use crate::cube::{CORNER, NORMAL, Turns, compose};
use crate::random::Random;
use crate::tables::Walk;

const LENGTH: usize = 11;
const PLACES: usize = 24;
type Places = [u8; PLACES];

pub type State = [usize; 2];

pub struct Small {
    pub parts: [Walk<PLACES>; 2],
    pub names: Vec<String>,
    amounts: usize,
    nearest: usize,
}

struct Search<'a> {
    puzzle: &'a Small,
    order: [Vec<usize>; LENGTH],
    path: Vec<usize>,
}

impl Search<'_> {
    fn run(&mut self, at: State, left: usize) -> bool {
        if left == 0 {
            return at == [0, 0];
        }
        let Small { parts, amounts, .. } = self.puzzle;
        for i in 0..self.order[left - 1].len() {
            let turn = self.order[left - 1][i];
            if self.path.last().is_some_and(|before| before / amounts == turn / amounts) {
                continue;
            }
            let next: State = std::array::from_fn(|p| parts[p].to[at[p]][turn] as usize);
            if (0..2).any(|p| parts[p].left[next[p]] as usize >= left) {
                continue;
            }
            self.path.push(turn);
            if self.run(next, left - 1) {
                return true;
            }
            self.path.pop();
        }
        false
    }
}

impl Small {
    fn new(names: &[&str], amounts: &[&str], colours: [Places; 2], turns: Vec<Places>, nearest: usize) -> Self {
        Self {
            parts: colours.map(|solved| Walk::new(solved, &turns, |s| s)),
            names: names.iter().flat_map(|n| amounts.iter().map(move |a| format!("{n}{a}"))).collect(),
            amounts: amounts.len(),
            nearest,
        }
    }

    pub fn two(turns: &Turns) -> Self {
        let piece = std::array::from_fn(|p| p as u8 / 3);
        let twist = std::array::from_fn(|p| p as u8 % 3);
        let list = (0..9).map(|t| turns.turn[t].corners).collect();
        Self::new(&["U", "R", "F"], &["", "2", "'"], [piece, twist], list, 4)
    }

    pub fn pyraminx() -> Self {
        let tips = [[1, 3, 2], [0, 2, 3], [0, 3, 1], [0, 1, 2]];
        let mut turns = Vec::new();
        for (tip, cycle) in tips.iter().enumerate() {
            let step = |v: usize| cycle.iter().position(|&c| c == v).map_or(v, |i| cycle[(i + 1) % 3]);
            let mut turn: Places = std::array::from_fn(|p| p as u8);
            for a in (0..4).filter(|&a| a != tip) {
                for b in (0..4).filter(|&b| b != tip && b != a) {
                    turn[edge(step(a), step(b))] = edge(a, b) as u8;
                }
            }
            for i in 0..3 {
                turn[12 + 3 * tip + (i + 1) % 3] = (12 + 3 * tip + i) as u8;
            }
            turns.extend([turn, compose(&turn, &turn)]);
        }
        let edges = std::array::from_fn(|p| if p < 12 { p as u8 } else { 0 });
        let twists = std::array::from_fn(|p| if p < 12 { 0 } else { p as u8 % 3 });
        Self::new(&["U", "L", "R", "B"], &["", "'"], [edges, twists], turns, 6)
    }

    pub fn skewb() -> Self {
        let axes = [[1, -1, -1], [-1, 1, -1], [-1, -1, 1], [-1, -1, -1]];
        let dot = |a: [i32; 3], b: [i32; 3]| (0..3).map(|i| a[i] * b[i]).sum::<i32>();
        let normal = |f: usize| NORMAL[f].map(|n| n as i32);
        let place = |c: usize| (0..3).fold([0; 3], |at, i| std::array::from_fn(|k| at[k] + normal(CORNER[c][i])[k]));
        let turns: Vec<[Places; 2]> = axes
            .iter()
            .map(|&axis| {
                let spin = |v: [i32; 3]| third_turn(axis, v);
                let face = |f: usize| (0..6).find(|&g| normal(g) == spin(normal(f))).unwrap();
                let mut corners: Places = std::array::from_fn(|p| p as u8);
                for p in (0..24).filter(|p| dot(place(p / 3), axis) > 0) {
                    let c = (0..8).find(|&c| place(c) == spin(place(p / 3))).unwrap();
                    let i = CORNER[c].iter().position(|&f| f == face(CORNER[p / 3][p % 3])).unwrap();
                    corners[3 * c + i] = p as u8;
                }
                let mut centers: Places = std::array::from_fn(|p| p as u8);
                for f in (0..6).filter(|&f| dot(normal(f), axis) > 0) {
                    centers[face(f)] = f as u8;
                }
                [corners, centers]
            })
            .collect();
        let both = |part: usize| turns.iter().flat_map(move |t| [t[part], compose(&t[part], &t[part])]).collect::<Vec<_>>();
        let solved = std::array::from_fn(|p| p as u8);
        Self {
            parts: [Walk::new(solved, &both(0), |s| s), Walk::new(solved, &both(1), |s| s)],
            ..Self::new(&["R", "U", "L", "B"], &["", "'"], [[0; 24]; 2], Vec::new(), 7)
        }
    }

    pub fn random_state(&self, rng: &mut impl Random) -> State {
        std::array::from_fn(|p| rng.below(self.parts[p].size() as u32) as usize)
    }

    pub fn play(&self, turns: impl IntoIterator<Item = usize>) -> State {
        turns.into_iter().fold([0, 0], |at, t| std::array::from_fn(|p| self.parts[p].to[at[p]][t] as usize))
    }

    pub fn near_solved(&self, state: State, more: usize) -> bool {
        let mut search = Search { puzzle: self, order: std::array::from_fn(|_| (0..self.names.len()).collect()), path: Vec::new() };
        (more..self.nearest).any(|length| search.run(state, length - more))
    }

    pub fn reach(&self, state: State, rng: &mut impl Random) -> Vec<usize> {
        let order = std::array::from_fn(|_| {
            let mut order: Vec<usize> = (0..self.names.len()).collect();
            rng.shuffle(&mut order);
            order
        });
        let mut search = Search { puzzle: self, order, path: Vec::new() };
        assert!(search.run(state, LENGTH));
        let undo = |t: usize| t / self.amounts * self.amounts + self.amounts - 1 - t % self.amounts;
        let path: Vec<usize> = search.path.iter().rev().map(|&t| undo(t)).collect();
        assert!(self.play(path.iter().copied()) == state);
        path
    }

    pub fn write(&self, path: &[usize]) -> String {
        path.iter().map(|&t| self.names[t].as_str()).collect::<Vec<_>>().join(" ")
    }

    pub fn scramble(&self, rng: &mut impl Random) -> String {
        loop {
            let state = self.random_state(rng);
            if !self.near_solved(state, 0) {
                return self.write(&self.reach(state, rng));
            }
        }
    }

    pub fn scramble_with_tips(&self, rng: &mut impl Random) -> String {
        loop {
            let state = self.random_state(rng);
            let tips: [usize; 4] = std::array::from_fn(|_| rng.below(3) as usize);
            let turned = tips.iter().filter(|&&t| t > 0).count();
            if !self.near_solved(state, turned) {
                let ends = tips.iter().zip(["u", "l", "r", "b"]).filter(|(t, _)| **t > 0);
                let ends: String = ends.map(|(t, name)| format!(" {name}{}", ["", "'"][t - 1])).collect();
                return self.write(&self.reach(state, rng)) + &ends;
            }
        }
    }
}

fn edge(a: usize, b: usize) -> usize {
    3 * a + b - (b > a) as usize
}

pub fn third_turn(axis: [i32; 3], v: [i32; 3]) -> [i32; 3] {
    let flat: [i32; 3] = std::array::from_fn(|i| v[i] * axis[i]);
    let step = if axis.iter().product::<i32>() > 0 { 1 } else { 2 };
    std::array::from_fn(|i| flat[(i + step) % 3] * axis[i])
}
