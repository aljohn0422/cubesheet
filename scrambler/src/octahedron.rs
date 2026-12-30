use crate::cube::odd;
use crate::random::Random;
use crate::small::third_turn;
use crate::tables::{Slots, UNSEEN, Walk, distances, follow, rank_subset, subsets};

pub const NAMES: [&str; 8] = ["U", "F", "BR", "BL", "R", "L", "B", "D"];
const NORMALS: [Point; 8] =
    [[-1, 1, 1], [1, -1, 1], [1, 1, -1], [-1, -1, -1], [1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]];
pub const TURNS: usize = 16;
const SPOTS: usize = 72;
const TIP: usize = 0;
pub const EDGE: usize = 24;
const CENTER: usize = 48;

type Point = [i32; 3];
pub type State = [u8; SPOTS];
type Dozen = [u8; 12];

fn point(spot: usize) -> Point {
    let (kind, face, axis) = (spot / 24, spot / 3 % 8, spot % 3);
    let (on, off) = [(7, 1), (1, 4), (5, 2)][kind];
    std::array::from_fn(|i| NORMALS[face][i] * if i == axis { on } else { off })
}

fn at(point: Point) -> usize {
    (0..SPOTS).find(|&s| self::point(s) == point).unwrap()
}

fn quarter(p: Point) -> Point {
    [p[1], -p[0], p[2]]
}

fn beside(spot: usize) -> usize {
    let p = point(spot);
    let axis = spot % 3;
    let (next, after) = ((axis + 1) % 3, (axis + 2) % 3);
    let mut to = p;
    if spot < EDGE {
        (to[next], to[after]) = (p[after] * p[axis].signum(), -p[next] * p[axis].signum());
    } else {
        to[axis] = -p[axis];
    }
    at(to)
}

fn all_turns() -> [State; TURNS] {
    let once: Vec<State> = NORMALS
        .iter()
        .map(|&normal| {
            let mut out: State = std::array::from_fn(|i| i as u8);
            for spot in 0..SPOTS {
                let p = point(spot);
                if (0..3).map(|i| p[i] * normal[i]).sum::<i32>() > 3 {
                    out[at(third_turn(normal, p))] = spot as u8;
                }
            }
            out
        })
        .collect();
    std::array::from_fn(|t| if t % 2 == 0 { once[t / 2] } else { follow(&once[t / 2], &once[t / 2]) })
}
const MIDDLE: [usize; 10] = [0, 1, 8, 9, 10, 11, 12, 13, 14, 15];
const SIXES: usize = 924;
const LAST: usize = 8;
const NEAR: u8 = 10;
const NEAR_BITS: u32 = 21;
const ROOTS: usize = 300;
const FAR: usize = 7;
const SPARE: usize = 2;

fn part_of(state: &State, from: usize) -> Dozen {
    std::array::from_fn(|i| state[from + i] - from as u8)
}

fn cycled(edges: Dozen, group: &[u8; 13], groups: std::ops::Range<u8>) -> Dozen {
    let mut out = [12; 12];
    for g in groups {
        let spots: Vec<usize> = (0..12).filter(|&s| group[edges[s] as usize] == g).collect();
        let mut names: Vec<u8> = (0..12).filter(|&e| group[e as usize] == g).collect();
        if odd(&spots.iter().map(|&s| edges[s]).collect::<Vec<_>>()) {
            names.swap(1, 2);
        }
        for (&spot, &name) in spots.iter().zip(&names) {
            out[spot] = name;
        }
    }
    out
}

#[derive(Clone, Copy, Debug)]
struct Middle {
    centers: u16,
    edges: u16,
    match_centers: [u16; 3],
    match_tips: [u16; 3],
}

struct Root {
    view: usize,
    state: State,
    path: Vec<u8>,
    at: Middle,
}

pub struct Octahedron {
    pub turns: [State; TURNS],
    views: Vec<(State, State)>,
    view_turns: Vec<Vec<u8>>,
    edge_group: [u8; 13],
    first_centers: Walk<12>,
    first_edges: Walk<12>,
    first_left: Vec<u8>,
    centers: Walk<12>,
    edges: Walk<12>,
    near: Slots,
    center_sets: Vec<[u16; 10]>,
    tip_sets: Vec<[u16; 10]>,
    unmatched: Vec<u8>,
    last_tips: Walk<12>,
    last_edges: Walk<12>,
    last_left: Vec<u8>,
}

impl Octahedron {
    pub fn new() -> Self {
        let turns = all_turns();
        let views = views();
        let view_turns = views
            .iter()
            .map(|(view, back)| {
                let seen = |t: &State| follow(&follow(view, t), back);
                turns.iter().map(|t| turns.iter().position(|u| *u == seen(t)).unwrap() as u8).collect()
            })
            .collect();
        let edge_group: [u8; 13] = std::array::from_fn(|e| {
            if e == 12 {
                return 12;
            }
            let normal = NORMALS[e / 3];
            let other: Point = std::array::from_fn(|i| if i == e % 3 { -normal[i] } else { normal[i] });
            NORMALS.iter().position(|&n| n == other).unwrap() as u8 - 4
        });
        let of = |from: usize, list: &[usize]| -> Vec<Dozen> { list.iter().map(|&t| part_of(&turns[t], from)).collect() };
        let every: Vec<usize> = (0..TURNS).collect();
        let last = &every[8..];
        let same: Dozen = std::array::from_fn(|i| i as u8);
        let first_centers = Walk::new(only_last(same.map(|i| i / 3)), &of(CENTER + 12, &every), |c| c);
        let first_edges = Walk::new(same, &of(EDGE, &every), |e| cycled(e, &edge_group, 3..4));
        let first_left = first_centers.with(&first_edges);
        let centers = Walk::new(same.map(|i| i / 3), &of(CENTER + 12, &MIDDLE), |c| c);
        let edges = Walk::new(same, &of(EDGE, &MIDDLE), |e| cycled(e, &edge_group, 0..4));
        let last_tips = Walk::new(same, &of(TIP, last), |t| t);
        let last_edges = Walk::new(same, &of(EDGE, last), |e| e);
        let last_left = last_tips.with(&last_edges);
        let sixes = subsets(12, 6);
        let sets = |from: usize| -> Vec<[u16; 10]> {
            let list = of(from, &MIDDLE);
            let moved = |set: u32, turn: &Dozen| {
                rank_subset((0..12).filter(|&p| set >> turn[p] & 1 == 1).map(|p| 1 << p).sum(), 12) as u16
            };
            sixes.iter().map(|&set| std::array::from_fn(|t| moved(set, &list[t]))).collect()
        };
        let (center_sets, tip_sets) = (sets(CENTER), sets(TIP));
        let same_sets: Vec<usize> = (0..SIXES).map(|i| i * SIXES + i).collect();
        let unmatched = distances(SIXES * SIXES, &same_sets, UNSEEN, |n, see| {
            for (a, b) in center_sets[n / SIXES].iter().zip(&tip_sets[n % SIXES]) {
                see(*a as usize * SIXES + *b as usize);
            }
        });
        let mut near = Slots::new(NEAR, NEAR_BITS);
        let wide = edges.size() as u32;
        near.fill((0u16, 0u16), 10, |(c, e)| name(c as u32 * wide + e as u32), |(c, e), t| (centers.to[c as usize][t], edges.to[e as usize][t]));
        Self {
            turns, views, view_turns, edge_group, first_centers, first_edges, first_left, centers, edges, near,
            center_sets, tip_sets, unmatched, last_tips, last_edges, last_left,
        }
    }

    fn middle_of(&self, state: &State) -> Middle {
        let splits = [[0, 1], [0, 2], [0, 3]];
        let read = |from: usize| {
            let part = part_of(state, from);
            splits.map(|two| {
                rank_subset((0..12).filter(|&p| two.contains(&(part[p] / 3))).map(|p| 1 << p).sum(), 12) as u16
            })
        };
        Middle {
            centers: self.centers.ids[&part_of(state, CENTER + 12).map(|c| c / 3)],
            edges: self.edges.ids[&cycled(part_of(state, EDGE), &self.edge_group, 0..4)],
            match_centers: read(CENTER),
            match_tips: read(TIP),
        }
    }

    fn middle_turned(&self, m: &Middle, t: usize, most: usize) -> Option<Middle> {
        let centers = self.centers.to[m.centers as usize][t];
        let edges = self.edges.to[m.edges as usize][t];
        let match_centers = m.match_centers.map(|s| self.center_sets[s as usize][t]);
        let match_tips = m.match_tips.map(|s| self.tip_sets[s as usize][t]);
        let apart = |i: usize| self.unmatched[match_centers[i] as usize * SIXES + match_tips[i] as usize] as usize;
        let all = (0..3).all(|i| apart(i) <= most) && self.near.left(self.name(centers, edges)) as usize <= most;
        all.then_some(Middle { centers, edges, match_centers, match_tips })
    }

    fn middle_left(&self, m: &Middle) -> usize {
        let apart = |i: usize| self.unmatched[m.match_centers[i] as usize * SIXES + m.match_tips[i] as usize];
        let most = (0..3).map(apart).max().unwrap();
        most.max(self.near.left(self.name(m.centers, m.edges))) as usize
    }

    fn name(&self, centers: u16, edges: u16) -> u32 {
        name(centers as u32 * self.edges.size() as u32 + edges as u32)
    }

    fn roots(&self, state: &State) -> Vec<Root> {
        let starts: Vec<(State, usize, usize)> = self
            .views
            .iter()
            .map(|(view, back)| {
                let seen = follow(&follow(back, state), view);
                let centers = only_last(part_of(&seen, CENTER + 12).map(|c| c / 3));
                let edges = cycled(part_of(&seen, EDGE), &self.edge_group, 3..4);
                (seen, self.first_centers.ids[&centers] as usize, self.first_edges.ids[&edges] as usize)
            })
            .collect();
        let mut out = Vec::new();
        for length in 0.. {
            for (view, (seen, centers, edges)) in starts.iter().enumerate() {
                self.first(*centers, *edges, length, &mut Vec::new(), &mut |path| {
                    let state = path.iter().fold(*seen, |s, &t| follow(&s, &self.turns[t as usize]));
                    out.push(Root { view, state, path: path.to_vec(), at: self.middle_of(&state) });
                });
            }
            if out.len() >= ROOTS {
                break;
            }
        }
        out.truncate(ROOTS);
        out
    }

    fn first(&self, centers: usize, edges: usize, left: usize, path: &mut Vec<u8>, found: &mut impl FnMut(&[u8])) {
        if self.first_left[centers * self.first_edges.size() + edges] as usize > left {
            return;
        }
        if left == 0 {
            return found(path);
        }
        for t in 0..TURNS {
            if left == 1 && MIDDLE.contains(&t) || path.last().is_some_and(|&b| wasteful(b as usize, t)) {
                continue;
            }
            path.push(t as u8);
            self.first(self.first_centers.to[centers][t] as usize, self.first_edges.to[edges][t] as usize, left - 1, path, found);
            path.pop();
        }
    }

    fn middle(&self, m: &Middle, left: usize, path: &mut Vec<u8>) -> bool {
        if left == 0 {
            return true;
        }
        for (i, &t) in MIDDLE.iter().enumerate() {
            if path.last().is_some_and(|&b| wasteful(b as usize, t)) {
                continue;
            }
            let spare = if left > FAR { SPARE } else { 0 };
            let Some(next) = self.middle_turned(m, i, left - 1 - spare) else { continue };
            path.push(t as u8);
            if self.middle(&next, left - 1, path) {
                return true;
            }
            path.pop();
        }
        false
    }

    fn finish(&self, state: &State, path: &mut Vec<u8>) {
        let wide = self.last_edges.size();
        let mut tips = self.last_tips.ids[&part_of(state, TIP)] as usize;
        let mut edges = self.last_edges.ids[&part_of(state, EDGE)] as usize;
        while self.last_left[tips * wide + edges] > 0 {
            let (a, b) = (&self.last_tips.to[tips], &self.last_edges.to[edges]);
            let left = |t: usize| self.last_left[a[t] as usize * wide + b[t] as usize];
            let turn = (0..LAST).min_by_key(|&t| left(t)).unwrap();
            (tips, edges) = (a[turn] as usize, b[turn] as usize);
            path.push((TURNS - LAST + turn) as u8);
        }
    }

    pub fn reach(&self, state: &State) -> Vec<u8> {
        let mut roots = self.roots(state);
        roots.sort_by_key(|r| r.path.len() + self.middle_left(&r.at));
        for total in 0usize.. {
            for root in &roots {
                let Some(left) = total.checked_sub(root.path.len()) else { continue };
                let mut path = root.path.clone();
                if self.middle_left(&root.at) > left || !self.middle(&root.at, left, &mut path) {
                    continue;
                }
                let turned = path[root.path.len()..].iter().fold(root.state, |s, &t| follow(&s, &self.turns[t as usize]));
                self.finish(&turned, &mut path);
                let names = &self.view_turns[root.view];
                let out: Vec<u8> = tidy(&path).iter().rev().map(|&t| names[t as usize ^ 1]).collect();
                assert!(same_colours(&self.play(&out), state));
                return out;
            }
        }
        unreachable!()
    }

    pub fn play(&self, path: &[u8]) -> State {
        path.iter().fold(std::array::from_fn(|i| i as u8), |s, &t| follow(&s, &self.turns[t as usize]))
    }

    pub fn near_solved(&self, state: &State) -> bool {
        let solved = std::array::from_fn(|i| i as u8);
        same_colours(state, &solved) || self.turns.iter().any(|t| same_colours(state, t))
    }

    pub fn scramble(&self, rng: &mut impl Random) -> String {
        loop {
            let state = Self::random_state(rng);
            if !self.near_solved(&state) {
                return write(&self.reach(&state));
            }
        }
    }

    pub fn random_state(rng: &mut impl Random) -> State {
        let mut out: State = std::array::from_fn(|i| i as u8);
        for from in [CENTER, CENTER + 12] {
            rng.shuffle(&mut out[from..from + 12]);
        }
        loop {
            rng.shuffle(&mut out[EDGE..EDGE + 12]);
            if !odd(&part_of(&out, EDGE)) {
                break;
            }
        }
        let tips: [[usize; 2]; 6] = std::array::from_fn(|v| {
            let on = |s: &usize| point(*s)[v / 2] == if v % 2 == 0 { 7 } else { -7 };
            let mut two = (0..12).filter(on);
            [two.next().unwrap(), two.next().unwrap()]
        });
        loop {
            let mut order: [u8; 6] = std::array::from_fn(|i| i as u8);
            rng.shuffle(&mut order);
            for (v, &from) in order.iter().enumerate() {
                let flip = rng.below(2) as usize;
                for i in 0..2 {
                    out[tips[v][i]] = tips[from as usize][i ^ flip] as u8;
                }
            }
            if !odd(&order) && !odd(&part_of(&out, TIP)) {
                break;
            }
        }
        for spot in (TIP..TIP + 12).chain(EDGE..EDGE + 12) {
            out[beside(spot)] = beside(out[spot] as usize) as u8;
        }
        out
    }
}

fn name(n: u32) -> u32 {
    (n + 1).wrapping_mul(0x9E37_79B1)
}

fn only_last(colours: Dozen) -> Dozen {
    colours.map(|c| if c == 3 { 3 } else { 0 })
}

fn same_colours(a: &State, b: &State) -> bool {
    a[..CENTER] == b[..CENTER] && (CENTER..SPOTS).all(|i| a[i] / 3 == b[i] / 3)
}

fn tidy(path: &[u8]) -> Vec<u8> {
    let mut out: Vec<u8> = Vec::new();
    for &turn in path {
        let mut at = out.len();
        if at > 0 && opposite(out[at - 1] as usize / 2) == turn as usize / 2 {
            at -= 1;
        }
        match at.checked_sub(1).map(|i| (i, out[i])) {
            Some((i, before)) if before == turn => out[i] ^= 1,
            Some((i, before)) if before == turn ^ 1 => {
                out.remove(i);
            }
            _ => out.push(turn),
        }
    }
    out
}

pub fn write(path: &[u8]) -> String {
    path.iter().map(|&t| [NAMES[t as usize / 2], ["", "'"][t as usize % 2]].concat()).collect::<Vec<_>>().join(" ")
}

fn opposite(face: usize) -> usize {
    NORMALS.iter().position(|n| (0..3).all(|i| n[i] == -NORMALS[face][i])).unwrap()
}

fn wasteful(before: usize, turn: usize) -> bool {
    before / 2 == turn / 2 || turn < 8 && opposite(turn / 2) == before / 2
}

fn views() -> Vec<(State, State)> {
    let spin: State = std::array::from_fn(|s| at(quarter(point(s))) as u8);
    let tilt: State = std::array::from_fn(|s| at(third_turn([1, 1, 1], point(s))) as u8);
    let mut all: Vec<State> = vec![std::array::from_fn(|i| i as u8)];
    let mut i = 0;
    while i < all.len() {
        for turn in [&spin, &tilt] {
            let next = follow(&all[i], turn);
            if all.iter().all(|v| v[0] / 3 != next[0] / 3) {
                all.push(next);
            }
        }
        i += 1;
    }
    assert_eq!(all.len(), 8);
    all.into_iter()
        .map(|view| {
            let mut back = view;
            for (i, &to) in view.iter().enumerate() {
                back[to as usize] = i as u8;
            }
            (view, back)
        })
        .collect()
}
