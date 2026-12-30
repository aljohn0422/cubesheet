use crate::cube::{Cube, FACE_TURNS, Places, Turns, axis, compose, inverse, mirror, odd, random_corners, undo, wasteful};
use crate::random::Random;
use crate::tables::{Folded, Names, Slots, least, mix, order_at, pack, product_with_24, rank_order, rank_subset, subsets};

const SQUARE_TURNS: [usize; 10] = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16];
const LONGEST_FINISH: usize = 11;
const LONGEST: usize = 21;
const FIRST_NEAR: (u8, u32) = (6, 18);
const FULL_NEAR: (u8, u32) = (7, 21);

pub struct Start {
    pub cube: Cube,
    pub cost: usize,
}

struct View {
    corners: Places,
    edges: Places,
    start: usize,
    axis: usize,
    backwards: bool,
    cost: usize,
    barred: Option<usize>,
}

pub struct Solution {
    pub start: usize,
    pub turns: Vec<u8>,
}

pub struct ThreeSolver {
    twist: Vec<[u16; FACE_TURNS]>,
    flip: Vec<[u16; FACE_TURNS]>,
    slice: Vec<[u16; FACE_TURNS]>,
    corners: Vec<[u16; 10]>,
    edges: Vec<[u16; 10]>,
    middles: Vec<[u16; 10]>,
    twist_slice: Folded,
    flip_slice: Folded,
    twist_names: Vec<Names>,
    flip_names: Vec<Names>,
    slice_names: Vec<Names>,
    solved_slice: usize,
    near: Slots,
    near_square: Slots,
    square_open: [u32; 10],
    corners_left: Vec<u8>,
    edges_left: Vec<u8>,
}

fn twist_of(corners: &Places) -> usize {
    (0..7).fold(0, |c, i| c * 3 + corners[3 * i] as usize % 3)
}

fn flip_of(edges: &Places) -> usize {
    (0..11).fold(0, |c, i| c * 2 + edges[2 * i] as usize % 2)
}

fn slice_of(edges: &Places) -> usize {
    rank_subset((0..12).filter(|&i| edges[2 * i] >= 16).map(|i| 1 << i).sum(), 12)
}

fn corner_order(corners: &Places) -> usize {
    rank_order(&std::array::from_fn::<u8, 8, _>(|i| corners[3 * i] / 3))
}

fn edge_order(edges: &Places) -> usize {
    rank_order(&std::array::from_fn::<u8, 8, _>(|i| edges[2 * i] / 2))
}

fn middle_order(edges: &Places) -> usize {
    rank_order(&std::array::from_fn::<u8, 4, _>(|i| edges[16 + 2 * i] / 2 - 8))
}

fn place_corners(pieces: [u8; 8], twist: impl Fn(usize) -> u8) -> Places {
    std::array::from_fn(|i| 3 * pieces[i / 3] + (twist(i / 3) + i as u8 % 3) % 3)
}

fn place_edges(pieces: [u8; 12], flip: impl Fn(usize) -> u8) -> Places {
    std::array::from_fn(|i| 2 * pieces[i / 2] + (flip(i / 2) + i as u8 % 2) % 2)
}

fn moves<const T: usize>(
    size: usize,
    turns: [&Places; T],
    build: impl Fn(usize) -> Places,
    read: impl Fn(&Places) -> usize,
) -> Vec<[u16; T]> {
    (0..size)
        .map(|c| {
            let places = build(c);
            turns.map(|t| read(&compose(&places, t)) as u16)
        })
        .collect()
}

fn square_name(corners: usize, edges: usize, middles: usize) -> u32 {
    let place = (corners as u64 * 40320 + edges as u64) * 24 + middles as u64;
    ((place + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15) >> 32) as u32
}

struct Search<'a> {
    solver: &'a ThreeSolver,
    turns: &'a Turns,
    view: &'a View,
    path: Vec<u8>,
    best: usize,
    found: Option<Vec<u8>>,
    budget: usize,
    extra: usize,
}

impl Search<'_> {
    fn pointless(&self, turn: usize) -> bool {
        match self.path.last() {
            Some(&before) => wasteful(before as usize, turn),
            None => !self.view.backwards && self.view.barred == Some(axis(turn)),
        }
    }

    fn ends_well(&self) -> bool {
        !self.view.backwards || self.view.barred.is_none_or(|b| self.path.last().is_none_or(|&t| axis(t as usize) != b))
    }

    fn first(&mut self, twist: usize, flip: usize, slice: usize, left: usize) {
        let s = self.solver;
        if self.budget == 0 {
            return;
        }
        self.budget -= 1;
        if left == 0 {
            if self.path.last().is_none_or(|t| !SQUARE_TURNS.contains(&(*t as usize))) {
                self.finish();
            }
            return;
        }
        let (twists, flips, slices) = (&s.twist[twist], &s.flip[flip], &s.slice[slice]);
        let probing = left <= s.near.depth as usize + 1;
        for face in 0..6 {
            if self.pointless(3 * face) {
                continue;
            }
            for t in 3 * face..3 * face + 3 {
                let (a, b, c) = (twists[t] as usize, flips[t] as usize, slices[t] as usize);
                let mut least = s.twist_slice.distance(a, c);
                if least < left {
                    least = least.max(s.flip_slice.distance(b, c));
                    if probing && least < left {
                        least = s.near.left(s.name(a, b, c)) as usize;
                    }
                }
                if least > left {
                    break;
                }
                if least == left {
                    continue;
                }
                self.path.push(t as u8);
                self.first(a, b, c, left - 1);
                self.path.pop();
            }
        }
    }

    fn finish(&mut self) {
        let mut corners = self.view.corners;
        let mut edges = self.view.edges;
        for &t in &self.path {
            corners = compose(&corners, &self.turns.turn[t as usize].corners);
            edges = compose(&edges, &self.turns.turn[t as usize].wings);
        }
        let (c, e, m) = (corner_order(&corners), edge_order(&edges), middle_order(&edges));
        let head = self.path.len();
        let from = self.solver.square_distance(c, e, m);
        let open = (0..10).filter(|&i| !self.pointless(SQUARE_TURNS[i])).map(|i| 1 << i).sum();
        let Some(room) = self.best.checked_sub(self.view.cost + head + 1) else { return };
        if (from..=room.min(LONGEST_FINISH)).any(|left| self.square(c, e, m, left, open)) {
            self.best = self.view.cost + self.path.len();
            self.found = Some(self.path.clone());
            self.path.truncate(head);
            self.budget = self.budget.min(self.extra);
        }
    }

    fn square(&mut self, c: usize, e: usize, m: usize, left: usize, mut open: u32) -> bool {
        let s = self.solver;
        if left == 0 {
            return c == 0 && e == 0 && m == 0 && self.ends_well();
        }
        let (corners, edges, middles) = (&s.corners[c], &s.edges[e], &s.middles[m]);
        let probing = left <= s.near_square.depth as usize + 1;
        while open != 0 {
            let i = open.trailing_zeros() as usize;
            open &= open - 1;
            let (a, d) = (corners[i] as usize, middles[i] as usize);
            if s.corners_left[a * 24 + d] as usize >= left {
                continue;
            }
            let b = edges[i] as usize;
            if s.edges_left[b * 24 + d] as usize >= left {
                continue;
            }
            if probing && s.near_square.left(square_name(a, b, d)) as usize >= left {
                continue;
            }
            self.path.push(SQUARE_TURNS[i] as u8);
            if self.square(a, b, d, left - 1, s.square_open[i]) {
                return true;
            }
            self.path.pop();
        }
        false
    }
}

impl ThreeSolver {
    pub fn new(turns: &Turns) -> Self {
        let face_corners = std::array::from_fn(|t| &turns.turn[t].corners);
        let face_edges = std::array::from_fn(|t| &turns.turn[t].wings);
        let square_corners = SQUARE_TURNS.map(|t| &turns.turn[t].corners);
        let square_edges = SQUARE_TURNS.map(|t| &turns.turn[t].wings);
        let home8 = std::array::from_fn(|i| i as u8);
        let home12 = std::array::from_fn(|i| i as u8);

        let twisted = |c: usize| {
            let digit = |i: usize| (c / 3usize.pow(6 - i as u32) % 3) as u8;
            let last = (21 - (0..7).map(digit).sum::<u8>()) % 3;
            place_corners(home8, |i| if i < 7 { digit(i) } else { last })
        };
        let flipped = |c: usize| {
            let last = c.count_ones() as u8 % 2;
            place_edges(home12, |i| if i < 11 { (c >> (10 - i) & 1) as u8 } else { last })
        };
        let slices = subsets(12, 4);
        let middle_at = |c: usize| {
            let (mut middle, mut other) = (8, 0);
            let pieces = std::array::from_fn(|i| {
                let next = if slices[c] >> i & 1 == 1 { &mut middle } else { &mut other };
                *next += 1;
                *next - 1
            });
            place_edges(pieces, |_| 0)
        };
        let twist = moves(2187, face_corners, twisted, twist_of);
        let flip = moves(2048, face_edges, flipped, flip_of);
        let slice = moves(495, face_edges, middle_at, slice_of);
        let corners = moves(40320, square_corners, |c| place_corners(order_at(c), |_| 0), corner_order);
        let edges = moves(
            40320,
            square_edges,
            |c| {
                let order: [u8; 8] = order_at(c);
                place_edges(std::array::from_fn(|i| if i < 8 { order[i] } else { i as u8 }), |_| 0)
            },
            edge_order,
        );
        let middles = moves(
            24,
            square_edges,
            |c| {
                let order: [u8; 4] = order_at(c);
                place_edges(std::array::from_fn(|i| if i < 8 { i as u8 } else { order[i - 8] + 8 }), |_| 0)
            },
            middle_order,
        );
        let solved_slice = slice_of(&Cube::solved().wings);
        let level: Vec<&Cube> = turns
            .rotation
            .iter()
            .filter(|r| [0, 3].contains(&(r.centers[0] / 4)))
            .collect();
        let steady: Vec<&Cube> =
            level.iter().filter(|r| [2, 5].contains(&(r.centers[8] / 4))).copied().collect();
        let seen = |all: &[Places], by: &[&Cube], part: fn(&Cube) -> &Places, read: fn(&Places) -> usize| -> Vec<Vec<usize>> {
            by.iter()
                .map(|r| {
                    let back = inverse(part(r));
                    all.iter().map(|p| read(&compose(&compose(&back, p), part(r)))).collect()
                })
                .collect()
        };
        let twists: Vec<Places> = (0..2187).map(twisted).collect();
        let flips: Vec<Places> = (0..2048).map(flipped).collect();
        let sliced: Vec<Places> = (0..495).map(&middle_at).collect();
        let twist_seen = seen(&twists, &level, |c| &c.corners, twist_of);
        let flip_seen = seen(&flips, &steady, |c| &c.wings, flip_of);
        let slice_level = seen(&sliced, &level, |c| &c.wings, slice_of);
        let slice_steady = seen(&sliced, &steady, |c| &c.wings, slice_of);
        let flat = mirror();
        let views: Vec<(Places, Places)> = level
            .iter()
            .flat_map(|r| [(r.corners, r.wings), (compose(&flat.0, &r.corners), compose(&flat.1, &r.wings))])
            .collect();
        let look = |p: &Places, by: &Places| compose(&compose(&inverse(by), p), by);
        let bits = |flip: usize| {
            (0..11).filter(|b| flip >> b & 1 == 1).fold(0, |n, b| n ^ (mix(5000 + b) >> 32) as u32)
        };
        let twist_names: Vec<Names> =
            twists.iter().map(|p| pack(|v| (mix(twist_of(&look(p, &views[v].0)) as u64) >> 32) as u32)).collect();
        let flip_names: Vec<Names> = flips.iter().map(|p| pack(|v| bits(flip_of(&look(p, &views[v].1))))).collect();
        let slice_names: Vec<Names> = sliced
            .iter()
            .map(|p| {
                pack(|v| {
                    let seen = look(p, &views[v].1);
                    bits(flip_of(&seen)) ^ (mix(9000 + slice_of(&seen) as u64) >> 32) as u32
                })
            })
            .collect();
        let twist_slice =
            Folded::new(&twist, &slice, 8, |r, v| twist_seen[v][r], |c, v| slice_level[v][c], solved_slice);
        let flip_slice =
            Folded::new(&flip, &slice, 4, |r, v| flip_seen[v][r], |c, v| slice_steady[v][c], solved_slice);
        let mut solver = Self {
            twist_names,
            flip_names,
            slice_names,
            solved_slice,
            near: Slots::new(0, 1),
            near_square: Slots::new(0, 1),
            square_open: SQUARE_TURNS
                .map(|before| (0..10).filter(|&i| !wasteful(before, SQUARE_TURNS[i])).map(|i| 1 << i).sum()),
            twist_slice,
            flip_slice,
            corners_left: product_with_24(&corners, &middles),
            edges_left: product_with_24(&edges, &middles),
            twist,
            flip,
            slice,
            corners,
            edges,
            middles,
        };
        solver.reach(FIRST_NEAR);
        solver
    }

    pub fn improve(&mut self) {
        if self.near.depth < FULL_NEAR.0 {
            self.reach(FULL_NEAR);
        }
    }

    pub fn turns_to_square(&self, cube: &Cube) -> usize {
        let (a, b, c) = (twist_of(&cube.corners), flip_of(&cube.wings), slice_of(&cube.wings));
        self.near.left(self.name(a, b, c)) as usize
    }

    fn reach(&mut self, (depth, bits): (u8, u32)) {
        let mut near = Slots::new(depth, bits);
        near.fill(
            (0, 0, self.solved_slice),
            FACE_TURNS,
            |(a, b, c)| self.name(a, b, c),
            |(a, b, c), t| (self.twist[a][t] as usize, self.flip[b][t] as usize, self.slice[c][t] as usize),
        );
        self.near = near;
        let mut near = Slots::new(depth, bits);
        near.fill(
            (0, 0, 0),
            SQUARE_TURNS.len(),
            |(c, e, m)| square_name(c, e, m),
            |(c, e, m), i| (self.corners[c][i] as usize, self.edges[e][i] as usize, self.middles[m][i] as usize),
        );
        self.near_square = near;
    }

    #[inline(always)]
    fn name(&self, twist: usize, flip: usize, slice: usize) -> u32 {
        let (a, b, c) = (&self.twist_names[twist], &self.flip_names[flip], &self.slice_names[slice]);
        least(std::array::from_fn(|i| a[i] ^ b[i] ^ c[i])).wrapping_mul(0x9E37_79B1)
    }

    fn square_distance(&self, c: usize, e: usize, m: usize) -> usize {
        self.corners_left[c * 24 + m].max(self.edges_left[e * 24 + m]) as usize
    }

    fn views(&self, turns: &Turns, starts: &[Start], barred: Option<usize>) -> Vec<View> {
        let mut out = Vec::new();
        for (start, Start { cube, cost }) in starts.iter().enumerate() {
            for axis in 0..3 {
                let Cube { corners, wings: edges, .. } = turns.spin(cube, axis);
                let barred = barred.map(|b| turns.axis_after_spin(b, axis));
                out.push(View { corners, edges, start, axis, backwards: false, cost: *cost, barred });
                let (corners, edges) = (inverse(&corners), inverse(&edges));
                out.push(View { corners, edges, start, axis, backwards: true, cost: *cost, barred });
            }
        }
        out
    }

    pub fn solve(&self, turns: &Turns, starts: &[Start], budget: usize, barred: Option<usize>) -> Solution {
        let views = self.views(turns, starts, barred);
        let seeds: Vec<_> = views
            .iter()
            .map(|v| {
                let (a, b, c) = (twist_of(&v.corners), flip_of(&v.edges), slice_of(&v.edges));
                (a, b, c, self.twist_slice.distance(a, c).max(self.flip_slice.distance(b, c)))
            })
            .collect();
        let mut best = starts.iter().map(|s| s.cost).min().unwrap() + LONGEST + 1;
        let mut left = budget;
        let mut answer = None;
        'deeper: for total in 0usize.. {
            for (view, &(a, b, c, least)) in views.iter().zip(&seeds) {
                let Some(depth) = total.checked_sub(view.cost).filter(|&d| d >= least) else { continue };
                let mut search = Search {
                    solver: self,
                    turns,
                    view,
                    path: Vec::new(),
                    best,
                    found: None,
                    budget: if answer.is_some() { left } else { usize::MAX },
                    extra: budget,
                };
                search.first(a, b, c, depth);
                if answer.is_some() || search.found.is_some() {
                    left = search.budget;
                }
                if let Some(path) = search.found {
                    best = search.best;
                    answer = Some((view, path));
                }
                if answer.is_some() && left == 0 {
                    break 'deeper;
                }
            }
            if total + 1 >= best {
                assert!(answer.is_some());
                break;
            }
        }
        let (view, path) = answer.unwrap();
        let mut path = turns.unspin(&path, view.axis);
        if view.backwards {
            path = path.iter().rev().map(|&t| undo(t as usize) as u8).collect();
        }
        Solution { start: view.start, turns: path }
    }

    pub fn random_state(rng: &mut impl Random) -> Cube {
        loop {
            let mut pieces = std::array::from_fn(|i| i as u8);
            rng.shuffle(&mut pieces);
            let mut flips = [0; 12];
            for i in 0..11 {
                flips[i] = rng.below(2) as u8;
                flips[11] ^= flips[i];
            }
            let cube = Cube {
                corners: random_corners(rng),
                wings: place_edges(pieces, |i| flips[i]),
                centers: Cube::solved().centers,
            };
            if odd(&cube.corner_pieces()) == odd(&cube.edge_pieces()) {
                return cube;
            }
        }
    }
}
