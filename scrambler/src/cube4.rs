use std::collections::{HashMap, HashSet};

use crate::cube::{Cube, FACE_TURNS, Places, TURNS, Turns, inverse, odd, random_corners, wasteful};
use crate::random::Random;
use crate::tables::{UNSEEN, distances, rank_subset, subsets};
use crate::three::{Start, ThreeSolver};

const SIDE: usize = 1;
const SIDE_DEPTH: u8 = 5;
const SPLIT_TURNS: [usize; 23] =
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 19, 21, 22, 23, 25];
const PAIRING_TURNS: [usize; 17] = [0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 16, 19, 22, 25];
const FIRST_WIDE: usize = 14;
const PAIRS: usize = 276;
const SCORES: usize = 1 << 13;
const SIDES: usize = 70;
const CENTERS: usize = 2 * SIDES * SIDES * SIDES;

const CENTER_COST: [u32; 14] = [0, 90, 160, 217, 255, 270, 277, 285, 295, 325, 350, 360, 365, 370];
const PAIR_COST: &[u8] = include_bytes!("pair_cost.bin");

#[derive(Clone)]
pub struct Effort {
    pub ball: u8,
    pub width: usize,
    pub first: usize,
    pub roots: usize,
    pub candidates: usize,
    pub budget: usize,
}

impl Default for Effort {
    fn default() -> Self {
        Self { ball: 5, width: 4000, first: 60, roots: 40, candidates: 10, budget: 60_000 }
    }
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
    pair_turns: [[u16; PAIRS]; 17],
    split_pairs: Vec<[u16; 23]>,
    apart: Vec<u8>,
    apart_turns: Vec<u32>,
    split_after: Vec<u32>,
    pairs: Vec<u8>,
    names: Vec<u64>,
    ball: HashMap<u64, u8, Same>,
    ways: Vec<Cube>,
    pub effort: Effort,
}

#[derive(Default, Clone)]
struct Same;
struct SameHasher(u64);
impl std::hash::BuildHasher for Same {
    type Hasher = SameHasher;
    fn build_hasher(&self) -> SameHasher {
        SameHasher(0)
    }
}
impl std::hash::Hasher for SameHasher {
    fn finish(&self) -> u64 {
        self.0
    }
    fn write(&mut self, _: &[u8]) {
        unreachable!()
    }
    fn write_u64(&mut self, n: u64) {
        self.0 = n;
    }
}

type Pairs = [u16; 12];

#[derive(Clone, Copy)]
struct Node {
    pairs: Pairs,
    centers: u32,
    parent: u32,
    turn: u8,
}

const BALL_SCORE: u32 = 3700;

struct Best {
    tally: Vec<usize>,
    kept: usize,
    room: usize,
    limit: u32,
}

impl Best {
    fn new(room: usize) -> Self {
        Self { tally: vec![0; SCORES], kept: 0, room, limit: SCORES as u32 - 1 }
    }

    fn keeps(&mut self, score: u32) -> bool {
        if score > self.limit {
            return false;
        }
        self.tally[score as usize] += 1;
        self.kept += 1;
        while self.kept - self.tally[self.limit as usize] >= self.room {
            self.kept -= self.tally[self.limit as usize];
            self.limit -= 1;
        }
        true
    }
}

struct Root {
    cube: Cube,
    path: Vec<u8>,
    spin: usize,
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

fn mix(n: u64) -> u64 {
    let mut z = (n + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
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

pub fn pair_classes(turns: &Turns) -> (Vec<u16>, usize) {
    let views: Vec<Places> = turns
        .rotation
        .iter()
        .filter(|r| r.wings.iter().step_by(2).all(|w| w % 2 == 0))
        .map(|r| r.wings)
        .collect();
    let mut classes = vec![u16::MAX; PAIRS * PAIRS];
    let mut count = 0;
    for ids in 0..12u32.pow(4) {
        let slot = |i: u32| (ids / 12u32.pow(i) % 12 * 2 + i % 2) as u8;
        let four = [slot(0), slot(1), slot(2), slot(3)];
        if four[0] == four[2] || four[1] == four[3] {
            continue;
        }
        let [a, b, c, d] = four;
        if classes[pair_id(a, b) * PAIRS + pair_id(c, d)] != u16::MAX {
            continue;
        }
        for view in &views {
            let [a, b, c, d] = four.map(|p| view[p as usize]);
            let (p, q) = (pair_id(a, b), pair_id(c, d));
            classes[p * PAIRS + q] = count;
            classes[q * PAIRS + p] = count;
        }
        count += 1;
    }
    (classes, count as usize)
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

        let by_pair = pair_moves(turns, PAIRING_TURNS);
        let pair_turns = std::array::from_fn(|i| std::array::from_fn(|p| by_pair[p][i]));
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
        let (classes, count) = pair_classes(turns);
        assert_eq!(count, PAIR_COST.len());
        let pairs = classes.iter().map(|&c| PAIR_COST.get(c as usize).copied().unwrap_or(0)).collect();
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
            pair_turns,
            apart_turns: split_pairs
                .iter()
                .map(|to| (0..23).filter(|&i| apart[to[i] as usize] != 0).map(|i| 1 << i).sum())
                .collect(),
            split_after: (0..TURNS)
                .map(|last| (0..23).filter(|&i| !wasteful(last, SPLIT_TURNS[i])).map(|i| 1 << i).sum())
                .collect(),
            split_pairs,
            apart,
            pairs,
            names: (0..PAIRS as u64).map(mix).collect(),
            ball: HashMap::with_hasher(Same),
            ways,
            effort,
        };
        solver.fill_side(&home);
        solver.fill_split(&home);
        solver.fill_ball(&goals);
        solver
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

    fn key(&self, pairs: &Pairs, centers: usize) -> u64 {
        pairs.iter().fold(mix(1000 + centers as u64), |k, &p| k.wrapping_add(self.names[p as usize]))
    }

    fn turned(&self, pairs: &Pairs, turn: usize) -> Pairs {
        let to = &self.pair_turns[turn];
        pairs.map(|p| to[p as usize])
    }

    fn turned_centers(&self, centers: usize, turn: usize) -> usize {
        let s = center_sides(centers);
        center_id(std::array::from_fn(|a| self.side_turns[a][s[a]][turn] as usize), centers & 1 ^ (turn >= FIRST_WIDE) as usize)
    }

    fn fill_ball(&mut self, goals: &[usize]) {
        let pairs = pairs_of(&Cube::solved().wings);
        let mut edge: Vec<(Pairs, usize)> = goals.iter().map(|&c| (pairs, c)).collect();
        let mut ball = HashMap::with_hasher(Same);
        for (p, c) in &edge {
            ball.insert(self.key(p, *c), 0);
        }
        for depth in 1..=self.effort.ball {
            let mut next = Vec::new();
            for (p, c) in &edge {
                for i in 0..17 {
                    let to = (self.turned(p, i), self.turned_centers(*c, i));
                    if let std::collections::hash_map::Entry::Vacant(e) = ball.entry(self.key(&to.0, to.1)) {
                        e.insert(depth);
                        next.push(to);
                    }
                }
            }
            edge = next;
        }
        self.ball = ball;
    }

    pub fn ball_size(&self) -> usize {
        self.ball.len()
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
                        let node = self.node(&cube);
                        if self.centers[node.centers as usize] != UNSEEN && known.insert(self.key(&node.pairs, node.centers as usize)) {
                            out.push(Root { cube, path, spin });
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

    fn node(&self, cube: &Cube) -> Node {
        let sides = std::array::from_fn(|a| side_rank(side_mask(&cube.centers, a)));
        let first: [u8; 12] = std::array::from_fn(|e| cube.wings[2 * e] / 2);
        let bit = odd(&first) ^ odd(&cube.corner_pieces());
        Node { pairs: pairs_of(&cube.wings), centers: center_id(sides, bit as usize) as u32, parent: 0, turn: 0 }
    }

    pub fn lesson(&self, rng: &mut impl Random, steps: usize) -> ([u16; 12], usize) {
        let mut pairs = pairs_of(&Cube::solved().wings);
        let (near, far) = (side_rank(0x0F), side_rank(0xF0));
        let goals = [[near, near, near], [near, far, far], [far, near, far], [far, far, near]];
        let mut centers = center_id(goals[rng.below(4) as usize], 0);
        let mut last = None;
        for step in 0..steps {
            let i = loop {
                let i = if step == 0 { 14 + rng.below(3) as usize } else { rng.below(17) as usize };
                if last.is_none_or(|b| !wasteful(b, PAIRING_TURNS[i])) {
                    break i;
                }
            };
            last = Some(PAIRING_TURNS[i]);
            pairs = self.turned(&pairs, i);
            centers = self.turned_centers(centers, i);
        }
        (pairs, self.centers[centers] as usize)
    }

    fn score(&self, pairs: &Pairs, centers: usize, limit: u32) -> u32 {
        let mut sum = CENTER_COST[self.centers[centers] as usize];
        for i in 1..12 {
            if sum > limit {
                break;
            }
            let row = &self.pairs[pairs[i] as usize * PAIRS..][..PAIRS];
            for &p in &pairs[..i] {
                sum += row[p as usize] as u32;
            }
        }
        sum
    }

    fn endings(&self, node: &Node, last: usize, left: u8, path: &mut Vec<u8>, out: &mut Vec<Vec<u8>>) {
        if left == 0 {
            out.push(path.clone());
            return;
        }
        for i in 0..17 {
            if wasteful(last, PAIRING_TURNS[i]) {
                continue;
            }
            let to = Node {
                pairs: self.turned(&node.pairs, i),
                centers: self.turned_centers(node.centers as usize, i) as u32,
                ..*node
            };
            if self.ball.get(&self.key(&to.pairs, to.centers as usize)) == Some(&(left - 1)) {
                path.push(PAIRING_TURNS[i] as u8);
                self.endings(&to, PAIRING_TURNS[i], left - 1, path, out);
                path.pop();
            }
        }
    }

    pub fn reductions(&self, turns: &Turns, cube: &Cube) -> Vec<Reduction> {
        let roots = self.roots(turns, cube);
        let start = roots.iter().map(|r| r.path.len()).min().unwrap();
        let mut layers: Vec<Vec<Node>> = Vec::new();
        let mut found: Vec<Reduction> = Vec::new();
        let mut known: HashSet<(Places, Places)> = HashSet::new();
        let mut seen: HashSet<u64, Same> = HashSet::with_hasher(Same);
        let mut hits: Vec<(usize, u32, Node)> = Vec::new();
        for length in start..start + 40 {
            let mut now = Vec::new();
            let mut options: Vec<(u32, u32, u8)> = Vec::new();
            let mut best = Best::new(2 * self.effort.width);
            if let Some(before) = layers.last() {
                for (parent, node) in before.iter().enumerate() {
                    let before_sides = center_sides(node.centers as usize);
                    for i in 0..17 {
                        if node.turn != u8::MAX && wasteful(node.turn as usize, PAIRING_TURNS[i]) {
                            continue;
                        }
                        let sides: [usize; 3] = std::array::from_fn(|a| self.side_turns[a][before_sides[a]][i] as usize);
                        let centers = center_id(sides, node.centers as usize & 1 ^ (i >= FIRST_WIDE) as usize);
                        if CENTER_COST[self.centers[centers] as usize] > best.limit.max(BALL_SCORE) {
                            continue;
                        }
                        let pairs = self.turned(&node.pairs, i);
                        let score = self.score(&pairs, centers, best.limit.max(BALL_SCORE));
                        let near = score <= BALL_SCORE && self.centers[centers] <= self.effort.ball;
                        if let Some(left) = near.then(|| self.ball.get(&self.key(&pairs, centers)).copied()).flatten() {
                            let turn = PAIRING_TURNS[i] as u8;
                            hits.push((
                                length + left as usize,
                                layers.len() as u32 - 1,
                                Node { pairs, centers: centers as u32, parent: parent as u32, turn },
                            ));
                            continue;
                        }
                        if best.keeps(score) {
                            options.push((score, parent as u32, i as u8));
                        }
                    }
                }
            }
            for (r, root) in roots.iter().enumerate().filter(|(_, r)| r.path.len() == length) {
                let node = self.node(&root.cube);
                let score = self.score(&node.pairs, node.centers as usize, best.limit);
                if best.keeps(score) {
                    options.push((score, r as u32, u8::MAX));
                }
            }
            let width = self.effort.width;
            options.retain(|o| o.0 <= best.limit);
            options.sort_unstable();
            for (_, parent, i) in options {
                if now.len() >= width {
                    break;
                }
                let node = if i == u8::MAX {
                    let node = self.node(&roots[parent as usize].cube);
                    Node { parent: parent | 1 << 31, turn: u8::MAX, ..node }
                } else {
                    let before = &layers.last().unwrap()[parent as usize];
                    Node {
                        pairs: self.turned(&before.pairs, i as usize),
                        centers: self.turned_centers(before.centers as usize, i as usize) as u32,
                        parent,
                        turn: PAIRING_TURNS[i as usize] as u8,
                    }
                };
                if seen.insert(self.key(&node.pairs, node.centers as usize)) {
                    now.push(node);
                }
            }
            layers.push(now);
            hits.sort_by_key(|h| h.0);
            let ready = hits.partition_point(|h| h.0 <= length + 1);
            for (_, layer, node) in hits.drain(..ready) {
                let mut path = vec![node.turn];
                let mut at = layer as usize;
                let mut parent = node.parent;
                let root = loop {
                    let up = &layers[at][parent as usize];
                    if up.parent >> 31 == 1 {
                        break &roots[(up.parent & !(1 << 31)) as usize];
                    }
                    path.push(up.turn);
                    parent = up.parent;
                    at -= 1;
                };
                path.reverse();
                let left = self.ball[&self.key(&node.pairs, node.centers as usize)];
                let mut ends = Vec::new();
                self.endings(&node, node.turn as usize, left, &mut path, &mut ends);
                for tail in ends {
                    let done = turns.play(root.cube, &tail);
                    if known.insert((done.corners, done.wings)) {
                        found.push(Reduction { cube: done, head: root.path.clone(), spin: root.spin, tail });
                    }
                }
            }
            if found.len() >= self.effort.candidates {
                break;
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
