use std::collections::HashSet;

use crate::cube::{Cube, FACE_TURNS, Places, TURNS, Turns, inverse, odd, random_corners, wasteful};
use crate::near::{MATCHED, Match, Near, matching};
use crate::random::Random;
use crate::tables::{UNSEEN, distances, rank_subset, subsets};
use crate::three::{Start, ThreeSolver};

const SIDE: usize = 1;
const SIDE_DEPTH: u8 = 5;
const SPLIT_TURNS: [usize; 23] =
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 21, 22, 23, 25];
pub const PAIRING_TURNS: [usize; 17] = [0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 16, 19, 22, 25];
pub const FIRST_WIDE: usize = 14;
const PAIRS: usize = 276;
const SIDES: usize = 70;
const CENTERS: usize = 2 * SIDES * SIDES * SIDES;

const ALL_TURNS: usize = PAIRING_TURNS.len();

#[derive(Clone)]
pub struct Effort {
    pub near: u8,
    pub slot_bits: u32,
    pub first: usize,
    pub roots: usize,
    pub candidates: usize,
    pub budget: usize,
}

impl Effort {
    pub const QUICK: Self = Self { near: 8, slot_bits: 19, first: 60, roots: 100, candidates: 1, budget: 3_000 };
    pub const FULL: Self = Self { near: 9, slot_bits: 21, budget: 8_000, ..Self::QUICK };
}

pub struct FourSolver {
    slide: Vec<[[u32; 256]; 3]>,
    low: Vec<u32>,
    high: Vec<u32>,
    side: Vec<u8>,
    split: Vec<u8>,
    split_near: Vec<[u32; 2]>,
    split_turns: Vec<[u16; 23]>,
    split_index: Vec<u16>,
    side_turns: [[[u8; 17]; SIDES]; 3],
    centers: Vec<u8>,
    split_pairs: Vec<[u16; 23]>,
    apart: Vec<u8>,
    apart_turns: Vec<u32>,
    split_after: Vec<u32>,
    ways: Vec<Cube>,
    near: Near,
    pub effort: Effort,
}

type Pairs = [u16; 12];

fn spare(left: u8) -> u8 {
    match left {
        0..8 => 0,
        8 => 1,
        _ => 2,
    }
}

struct Root {
    cube: Cube,
    path: Vec<u8>,
    spin: usize,
    at: Match,
    centers: usize,
    least: usize,
}

pub struct Reduction {
    cube: Cube,
    head: Vec<u8>,
    spin: usize,
    tail: Vec<u8>,
}

impl Reduction {
    pub fn length(&self) -> usize {
        self.head.len() + self.tail.len()
    }
}

struct Split<'a> {
    solver: &'a FourSolver,
    path: Vec<u8>,
    found: Vec<(Vec<u8>, usize)>,
}

fn pair_id(a: u8, b: u8) -> usize {
    let (a, b) = (a.min(b) as usize, a.max(b) as usize);
    b * (b - 1) / 2 + a
}

fn mask(centers: &Places, wanted: impl Fn(usize) -> bool) -> u32 {
    (0..24).filter(|&i| wanted(centers[i] as usize / 4)).map(|i| 1 << i).sum()
}

fn side_rank(mask: u32) -> usize {
    rank_subset(mask, 8)
}

fn side_mask(centers: &Places, axis: usize) -> u32 {
    (0..8).filter(|&i| centers[4 * axis + i % 4 + i / 4 * 12] as usize / 4 == axis).map(|i| 1 << i).sum()
}

fn center_id(sides: [usize; 3], odd: usize) -> usize {
    ((sides[0] * SIDES + sides[1]) * SIDES + sides[2]) * 2 + odd
}

fn center_sides(id: usize) -> [usize; 3] {
    [id / 2 / SIDES / SIDES, id / 2 / SIDES % SIDES, id / 2 % SIDES]
}

fn pair_moves<const T: usize>(turns: &Turns, list: [usize; T]) -> Vec<[u16; T]> {
    let to = list.map(|t| inverse(&turns.turn[t].wings));
    let mut out = vec![[0; T]; PAIRS];
    for b in 1..24u8 {
        for a in 0..b {
            out[pair_id(a, b)] = to.map(|to| pair_id(to[a as usize], to[b as usize]) as u16);
        }
    }
    out
}

fn pairs_of(wings: &Places) -> Pairs {
    let mut at = [0; 24];
    for (i, &w) in wings.iter().enumerate() {
        at[w as usize] = i as u8;
    }
    std::array::from_fn(|e| pair_id(at[2 * e], at[2 * e + 1]) as u16)
}

impl Split<'_> {
    fn search(&mut self, centers: usize, pairs: &Pairs, left: usize) {
        let s = self.solver;
        if left == 0 {
            let spins = pairs.iter().fold(7, |all, &p| all & s.apart[p as usize]);
            for spin in (0..3).filter(|k| spins >> k & 1 == 1) {
                self.found.push((self.path.clone(), spin));
            }
            return;
        }
        let spare = left - s.split[centers] as usize;
        let mut turns = s.split_near[centers].get(spare).copied().unwrap_or((1 << SPLIT_TURNS.len()) - 1);
        if let Some(&last) = self.path.last() {
            turns &= s.split_after[last as usize];
        }
        if left == 1 {
            for &p in pairs {
                turns &= s.apart_turns[p as usize];
                if turns == 0 {
                    return;
                }
            }
        }
        while turns != 0 {
            let i = turns.trailing_zeros() as usize;
            turns &= turns - 1;
            self.path.push(SPLIT_TURNS[i] as u8);
            self.search(s.split_turns[centers][i] as usize, &pairs.map(|p| s.split_pairs[p as usize][i]), left - 1);
            self.path.pop();
        }
    }
}

impl FourSolver {
    pub fn new(turns: &Turns, effort: Effort) -> Self {
        let slide: Vec<[[u32; 256]; 3]> = turns
            .turn
            .iter()
            .map(|t| {
                std::array::from_fn(|part| {
                    std::array::from_fn(|bits| {
                        (0..24)
                            .filter(|&to| {
                                let from = t.centers[to] as usize;
                                from / 8 == part && bits >> (from % 8) & 1 == 1
                            })
                            .map(|to| 1 << to)
                            .sum()
                    })
                })
            })
            .collect();
        let low = (0..4096).map(|m| rank_subset(m, 12) as u32).collect();
        let high = (0..4096u32)
            .map(|m| {
                let mut k = 8usize.saturating_sub(m.count_ones() as usize);
                (0..12)
                    .filter(|i| m >> i & 1 == 1)
                    .map(|i| {
                        k += 1;
                        crate::tables::choose(12 + i, k) as u32
                    })
                    .sum()
            })
            .collect();

        let subsets8 = subsets(8, 4);
        let home = Cube::solved();
        let mut side_turns = [[[0; 17]; SIDES]; 3];
        for (axis, table) in side_turns.iter_mut().enumerate() {
            for (s, row) in table.iter_mut().enumerate() {
                let bits = subsets8[s];
                let centers: Places = std::array::from_fn(|i| {
                    let face = i / 4;
                    let bit = i % 4 + face / 3 * 4;
                    let near = face % 3 != axis || bits >> bit & 1 == 1;
                    (4 * (face % 3 + if near { 0 } else { 3 })) as u8
                });
                for (i, &t) in PAIRING_TURNS.iter().enumerate() {
                    let seen = crate::cube::compose(&centers, &turns.turn[t].centers);
                    row[i] = side_rank(side_mask(&seen, axis)) as u8;
                }
            }
        }
        let (near, far) = (side_rank(0x0F), side_rank(0xF0));
        let goals: Vec<usize> = [[near, near, near], [near, far, far], [far, near, far], [far, far, near]]
            .map(|sides| center_id(sides, 0))
            .to_vec();
        let centers = distances(CENTERS, &goals, UNSEEN - 1, |id, see| {
            let s = center_sides(id);
            for i in 0..17 {
                see(center_id(
                    std::array::from_fn(|a| side_turns[a][s[a]][i] as usize),
                    id & 1 ^ (i >= FIRST_WIDE) as usize,
                ));
            }
        });

        let split_pairs = pair_moves(turns, SPLIT_TURNS);
        let mut apart = vec![0; PAIRS];
        for (k, spin) in turns.spin.iter().enumerate() {
            let to = inverse(&spin.wings);
            for b in 1..24 {
                for a in 0..b {
                    apart[pair_id(a, b)] |= ((to[a as usize] ^ to[b as usize]) & 1) << k;
                }
            }
        }
        let axes = |r: &Cube| -> [u8; 3] { std::array::from_fn(|a| r.centers[4 * a] / 4 % 3) };
        let mut ways: Vec<Cube> = Vec::new();
        for r in &turns.rotation {
            if ways.iter().all(|w| axes(w) != axes(r)) {
                ways.push(*r);
            }
        }
        let mut solver = Self {
            slide,
            low,
            high,
            side: Vec::new(),
            split: Vec::new(),
            split_near: Vec::new(),
            split_turns: Vec::new(),
            split_index: Vec::new(),
            side_turns,
            centers,
            apart_turns: split_pairs
                .iter()
                .map(|to| (0..23).filter(|&i| apart[to[i] as usize] != 0).map(|i| 1 << i).sum())
                .collect(),
            split_after: (0..TURNS)
                .map(|last| (0..23).filter(|&i| !wasteful(last, SPLIT_TURNS[i])).map(|i| 1 << i).sum())
                .collect(),
            split_pairs,
            apart,
            ways,
            near: Near::new(turns, &PAIRING_TURNS, FIRST_WIDE, effort.near, effort.slot_bits),
            effort,
        };
        solver.fill_side(&home);
        solver.fill_split(&home);
        solver
    }

    pub fn improve(&mut self, turns: &Turns, effort: Effort) {
        if effort.near > self.effort.near {
            self.near = Near::new(turns, &PAIRING_TURNS, FIRST_WIDE, effort.near, effort.slot_bits);
            self.effort = effort;
        }
    }

    fn slid(&self, mask: u32, turn: usize) -> u32 {
        let s = &self.slide[turn];
        s[0][(mask & 255) as usize] | s[1][(mask >> 8 & 255) as usize] | s[2][(mask >> 16) as usize]
    }

    fn side_id(&self, mask: u32) -> usize {
        (self.low[(mask & 4095) as usize] + self.high[(mask >> 12) as usize]) as usize
    }

    fn fill_side(&mut self, home: &Cube) {
        let goal = mask(&home.centers, |c| c % 3 == SIDE);
        let mut dist = vec![UNSEEN; 735_471];
        dist[self.side_id(goal)] = 0;
        let mut edge = vec![goal];
        for depth in 1..=SIDE_DEPTH {
            let mut next = Vec::new();
            for &from in &edge {
                for face in 0..9 {
                    let mut to = from;
                    for _ in 0..3 {
                        to = self.slid(to, 3 * face);
                        let id = self.side_id(to);
                        if dist[id] == UNSEEN {
                            dist[id] = depth;
                            next.push(to);
                        }
                    }
                }
            }
            edge = next;
        }
        for d in dist.iter_mut().filter(|d| **d == UNSEEN) {
            *d = SIDE_DEPTH + 1;
        }
        self.side = dist;
    }

    fn split_id(&self, mask: u32, odd: bool) -> usize {
        let squeezed = mask & 15 | mask >> 4 & 0xFF0 | mask >> 8 & 0xF000;
        self.split_index[squeezed as usize] as usize * 2 + odd as usize
    }

    fn fill_split(&mut self, home: &Cube) {
        let choices = subsets(16, 8);
        self.split_index = vec![0; 1 << 16];
        for (i, &c) in choices.iter().enumerate() {
            self.split_index[c as usize] = i as u16;
        }
        let spread = |c: u32| c & 15 | (c & 0xFF0) << 4 | (c & 0xF000) << 8;
        self.split_turns = (0..2 * choices.len())
            .map(|id| {
                SPLIT_TURNS.map(|t| {
                    let quarter = t >= FACE_TURNS && t % 3 != 1;
                    self.split_id(self.slid(spread(choices[id / 2]), t), (id % 2 == 1) ^ quarter) as u16
                })
            })
            .collect();
        let goal = self.split_id(mask(&home.centers, |c| c % 3 == 0), false);
        self.split = distances(self.split_turns.len(), &[goal], UNSEEN - 1, |id, see| {
            for &to in &self.split_turns[id] {
                see(to as usize);
            }
        });
        self.split_near = (0..self.split.len())
            .map(|id| {
                let to = |further: i32| {
                    let near = |&(_, &to): &(usize, &u16)| self.split[to as usize] as i32 <= self.split[id] as i32 + further;
                    self.split_turns[id].iter().enumerate().filter(near).map(|(i, _)| 1 << i).sum()
                };
                [to(-1), to(0)]
            })
            .collect();
    }

    fn turned_centers(&self, centers: usize, turn: usize) -> usize {
        let s = center_sides(centers);
        center_id(std::array::from_fn(|a| self.side_turns[a][s[a]][turn] as usize), centers & 1 ^ (turn >= FIRST_WIDE) as usize)
    }

    fn sides(&self, centers: u32, wide_odd: bool, left: usize, path: &mut Vec<u8>, out: &mut Vec<Vec<u8>>, most: usize) {
        if left == 0 {
            out.push(path.clone());
            return;
        }
        for t in 0..TURNS {
            if out.len() >= most || path.last().is_some_and(|&b| wasteful(b as usize, t)) {
                continue;
            }
            let to = self.slid(centers, t);
            if self.side[self.side_id(to)] as usize >= left {
                continue;
            }
            path.push(t as u8);
            self.sides(to, wide_odd, left - 1, path, out, most);
            path.pop();
        }
    }

    fn roots(&self, turns: &Turns, cube: &Cube) -> Vec<Root> {
        let mut sided: Vec<(Cube, Cube, Vec<u8>, usize)> = Vec::new();
        for way in &self.ways {
            let seen = cube.relabelled(way);
            let side = mask(&seen.centers, |c| c % 3 == SIDE);
            let least = self.side[self.side_id(side)] as usize;
            let mut out = Vec::new();
            for left in least.. {
                self.sides(side, false, left, &mut Vec::new(), &mut out, self.effort.first);
                if out.len() >= self.effort.first {
                    break;
                }
            }
            for path in out {
                let now = turns.play(seen, &path);
                let (m, o) = (mask(&now.centers, |c| c % 3 == 0), odd(&now.wings));
                let total = path.len() + self.split[self.split_id(m, o)] as usize;
                sided.push((seen, now, path, total));
            }
        }
        let least = sided.iter().map(|s| s.3).min().unwrap();
        let mut out = Vec::new();
        let mut known = HashSet::new();
        'more: for total in least.. {
            for (seen, now, path, _) in sided.iter().filter(|s| s.3 <= total) {
                let mut split = Split { solver: self, path: path.clone(), found: Vec::new() };
                let at = self.split_id(mask(&now.centers, |c| c % 3 == 0), odd(&now.wings));
                split.search(at, &pairs_of(&now.wings), total - path.len());
                for (path, spin) in split.found {
                    let cube = turns.spin(&turns.play(*seen, &path), spin);
                    let half = |k| -> [u8; 12] { std::array::from_fn(|e| cube.wings[2 * e + k] / 2) };
                    if odd(&half(0)) == odd(&half(1)) {
                        let (at, centers) = (matching(&cube.wings), self.centers_of(&cube));
                        if self.centers[centers] != UNSEEN && known.insert((at, centers)) {
                            let least = path.len() + self.near.left(&at, centers & 1 == 1).max(self.centers[centers]) as usize;
                            out.push(Root { cube, path, spin, at, centers, least });
                        }
                    }
                }
                if out.len() >= self.effort.roots {
                    break 'more;
                }
            }
            if out.len() >= self.effort.roots {
                break;
            }
        }
        out
    }

    fn centers_of(&self, cube: &Cube) -> usize {
        let first: [u8; 12] = std::array::from_fn(|e| cube.wings[2 * e] / 2);
        center_id(
            std::array::from_fn(|a| side_rank(side_mask(&cube.centers, a))),
            (odd(&first) ^ odd(&cube.corner_pieces())) as usize,
        )
    }

    fn tails(&self, at: &Match, centers: usize, last: usize, left: u8, path: &mut Vec<u8>, out: &mut Vec<Vec<u8>>, most: usize) {
        if left == 0 {
            if *at == MATCHED {
                out.push(path.clone());
            }
            return;
        }
        let left = left - 1;
        let mut names = [0; ALL_TURNS];
        let mut nexts = [0; ALL_TURNS];
        let mut open = 0u32;
        let probing = left <= self.near.slots.depth;
        for i in 0..ALL_TURNS {
            if last < TURNS && wasteful(last, PAIRING_TURNS[i]) {
                continue;
            }
            let next = self.turned_centers(centers, i);
            if self.centers[next] > left - spare(left) {
                continue;
            }
            nexts[i] = next;
            open |= 1 << i;
        }
        if probing {
            let mut all = open;
            while all != 0 {
                let i = all.trailing_zeros() as usize;
                all &= all - 1;
                names[i] = self.near.name(&self.near.turned(at, i), nexts[i] & 1 == 1);
            }
            let mut all = open;
            let mut some = 0;
            while all != 0 {
                let i = all.trailing_zeros() as usize;
                all &= all - 1;
                some |= ((self.near.slots.first(names[i]) != 0) as u32) << i;
            }
            open = some;
        }
        while open != 0 {
            let i = open.trailing_zeros() as usize;
            open &= open - 1;
            if probing && self.near.slots.find(names[i]).is_none_or(|d| d > left) {
                continue;
            }
            let turn = PAIRING_TURNS[i];
            path.push(turn as u8);
            self.tails(&self.near.turned(at, i), nexts[i], turn, left, path, out, most);
            path.pop();
            if out.len() >= most {
                return;
            }
        }
    }

    pub fn reductions(&self, turns: &Turns, cube: &Cube) -> Vec<Reduction> {
        let mut roots = self.roots(turns, cube);
        roots.sort_by_key(|r| std::cmp::Reverse(r.path.len()));
        let mut found: Vec<Reduction> = Vec::new();
        let mut known: HashSet<(Places, Places)> = HashSet::new();
        for total in roots.iter().map(|r| r.least).min().unwrap().. {
            for root in roots.iter().filter(|r| r.least <= total) {
                let mut out: Vec<Vec<u8>> = Vec::new();
                self.tails(&root.at, root.centers, TURNS, (total - root.path.len()) as u8, &mut Vec::new(), &mut out, self.effort.candidates);
                for tail in out {
                    let done = turns.play(root.cube, &tail);
                    if known.insert((done.corners, done.wings)) {
                        found.push(Reduction { cube: done, head: root.path.clone(), spin: root.spin, tail });
                    }
                }
                if found.len() >= self.effort.candidates {
                    return found;
                }
            }
        }
        found
    }

    pub fn solve(&self, turns: &Turns, three: &ThreeSolver, cube: &Cube) -> Vec<u8> {
        let reduced = self.reductions(turns, cube);
        let starts: Vec<Start> = reduced
            .iter()
            .map(|r| {
                let cube = &r.cube;
                let flat = turns
                    .rotation
                    .iter()
                    .map(|r| cube.relabelled(r))
                    .find(|c| (0..24).all(|i| c.centers[i] as usize / 4 == i / 4))
                    .unwrap();
                Start { cube: flat, cost: r.length() }
            })
            .collect();
        let end = three.solve(turns, &starts, 0, self.effort.budget, None);
        let Reduction { head, spin, tail, .. } = &reduced[end.start];
        let mut path = head.clone();
        path.extend(turns.unspin(tail, *spin));
        path.extend(turns.unspin(&end.turns, *spin));
        path
    }

    pub fn random_state(rng: &mut impl Random) -> Cube {
        let mut wings = std::array::from_fn(|i| i as u8);
        let mut centers = wings;
        rng.shuffle(&mut wings);
        rng.shuffle(&mut centers);
        Cube { corners: random_corners(rng), wings, centers }
    }
}
