use std::collections::{HashMap, HashSet};

use crate::cube::odd;
use crate::random::Random;
use crate::tables::{Slots, order_at, rank_order};

pub const SOLVED: Pieces = [0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 7, 8, 9, 9, 10, 11, 11, 12, 13, 13, 14, 15, 15];
const ORDERS: usize = 40320;
const STEPS: usize = 32;
const NEAR: u8 = 5;
const NEAR_BITS: u32 = 20;
const MOST: usize = 13;
const LONGEST_FINISH: usize = 7;
const LONGEST_START: usize = 6;
const FIRST_BUDGET: usize = 5_000;
const NEAREST: usize = 11;

pub type Pieces = [u8; 24];

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct State {
    pub pieces: Pieces,
    pub cut: bool,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Turn {
    pub top: u8,
    pub bottom: u8,
}

const STILL: Turn = Turn { top: 0, bottom: 0 };

struct Step {
    turn: Turn,
    to: u16,
    odd: bool,
}

#[derive(Clone, Copy, PartialEq, Eq)]
struct Square {
    corners: u16,
    edges: u16,
}

pub struct Square1 {
    pub shapes: Vec<u32>,
    ids: HashMap<u32, usize>,
    steps: Vec<Vec<Step>>,
    left: Vec<[u8; 2]>,
    corners: Vec<[u16; STEPS]>,
    edges: Vec<[u16; STEPS]>,
    corners_left: Vec<u8>,
    edges_left: Vec<u8>,
    corner_view: Vec<(u16, u8)>,
    spun: Vec<[u16; 16]>,
    near: Slots,
    around_solved: HashSet<Pieces>,
}

fn is_corner(piece: u8) -> bool {
    (piece < 8) == piece.is_multiple_of(2)
}

fn turned(pieces: &Pieces, turn: Turn) -> Pieces {
    let mut out = *pieces;
    out[..12].rotate_right(turn.top as usize);
    out[12..].rotate_right(turn.bottom as usize);
    out
}

fn cut(pieces: &Pieces) -> Pieces {
    let mut out = *pieces;
    out[6..18].rotate_left(6);
    out
}

fn can_cut(pieces: &Pieces) -> bool {
    pieces[0] != pieces[11] && pieces[5] != pieces[6] && pieces[12] != pieces[23] && pieces[17] != pieces[18]
}

fn layers() -> impl Iterator<Item = Turn> {
    (0..144).map(|n| Turn { top: n / 12, bottom: n % 12 })
}

fn in_order(pieces: &Pieces) -> Vec<u8> {
    let mut out = pieces.to_vec();
    out.dedup();
    out
}

fn shape(pieces: &Pieces) -> u32 {
    let starts = |i: usize| i % 12 == 0 || pieces[i] != pieces[i - 1];
    (0..24).filter(|&i| starts(i)).map(|i| 1 << i).sum()
}

fn filled(shape: u32) -> Pieces {
    let (mut corner, mut edge) = ((0..16).filter(|&p| is_corner(p)), (0..16).filter(|&p| !is_corner(p)));
    let mut out = [0; 24];
    for i in 0..24 {
        if shape >> i & 1 == 1 {
            let small = i % 12 == 11 || shape >> (i + 1) & 1 == 1;
            out[i] = if small { edge.next() } else { corner.next() }.unwrap();
        } else {
            out[i] = out[i - 1];
        }
    }
    out
}

fn all_shapes() -> Vec<u32> {
    let half: Vec<(u32, u32)> = (0..64u32)
        .filter(|bits| bits & 1 == 1 && (1..6).all(|i| bits >> i & 1 == 1 || bits >> (i - 1) & 1 == 1))
        .map(|bits| (bits, 12 - 2 * bits.count_ones()))
        .collect();
    let mut out = Vec::new();
    for a in &half {
        for b in &half {
            for c in &half {
                for d in &half {
                    if a.1 + b.1 + c.1 + d.1 == 16 {
                        out.push(a.0 | b.0 << 6 | c.0 << 12 | d.0 << 18);
                    }
                }
            }
        }
    }
    out
}

fn square_layer(layer: &[u8]) -> bool {
    (0..12).all(|i| is_corner(layer[i]) == is_corner(layer[(i + 3) % 12]))
        && layer.iter().filter(|&&p| is_corner(p)).count() == 8
}

fn corner_first(pieces: &Pieces) -> Pieces {
    let shift = |layer: &[u8]| if is_corner(layer[0]) { 0 } else { 11 };
    turned(pieces, Turn { top: shift(&pieces[..12]), bottom: shift(&pieces[12..]) })
}

fn square_of(pieces: &Pieces) -> Square {
    let pieces = corner_first(pieces);
    let corner = |i: usize| pieces[3 * i] / 2;
    let edge = |i: usize| match pieces[3 * i + 2] {
        top if top < 8 => top / 2,
        8 => 7,
        bottom => bottom / 2 - 1,
    };
    Square {
        corners: rank_order(&std::array::from_fn::<u8, 8, _>(corner)) as u16,
        edges: rank_order(&std::array::from_fn::<u8, 8, _>(edge)) as u16,
    }
}

fn distances(to: &[[u16; STEPS]], goals: &[u16]) -> Vec<u8> {
    let goals: Vec<usize> = goals.iter().map(|&g| g as usize).collect();
    crate::tables::distances(ORDERS, &goals, u8::MAX, |from, see| to[from].iter().for_each(|&t| see(t as usize)))
}

struct Search<'a> {
    puzzle: &'a Square1,
    start: Pieces,
    turns: Vec<Turn>,
    squares: Vec<Square>,
    whole: Vec<Turn>,
    order: Vec<u8>,
    budget: usize,
}

impl Search<'_> {
    fn first(&mut self, shape: usize, odd: bool, left: usize, finish: usize) -> bool {
        let s = self.puzzle;
        if self.budget == 0 {
            return false;
        }
        self.budget -= 1;
        if left == 0 {
            let pieces = self.turns.iter().fold(self.start, |p, &t| cut(&turned(&p, t)));
            let from = square_of(&pieces);
            self.squares.clear();
            return self.finish(from, finish) && self.write_down(pieces);
        }
        for i in 0..s.steps[shape].len() {
            let step = &s.steps[shape][(i + self.order[left] as usize) % s.steps[shape].len()];
            let still = step.turn == STILL;
            let next = (step.to as usize, odd ^ step.odd);
            if still && !self.turns.is_empty() || s.left[next.0][next.1 as usize] as usize >= left {
                continue;
            }
            self.turns.push(step.turn);
            if self.first(next.0, next.1, left - 1, finish) {
                return true;
            }
            self.turns.pop();
        }
        false
    }

    fn finish(&mut self, from: Square, most: usize) -> bool {
        (most % 2..=most).step_by(2).any(|left| self.second(from, left))
    }

    fn write_down(&mut self, mut pieces: Pieces) -> bool {
        let s = self.puzzle;
        let size = |t: &Turn| t.top.min(12 - t.top) + t.bottom.min(12 - t.bottom);
        self.whole = self.turns.clone();
        for &goal in &self.squares {
            let next = |turn: &Turn| {
                let at = turned(&pieces, *turn);
                can_cut(&at) && {
                    let to = cut(&at);
                    square_layer(&to[..12]) && square_layer(&to[12..]) && s.class(square_of(&to)) == s.class(goal)
                }
            };
            let turn = layers().filter(next).min_by_key(size).unwrap();
            self.whole.push(turn);
            pieces = cut(&turned(&pieces, turn));
        }
        self.whole.extend(layers().find(|&t| turned(&pieces, t) == SOLVED));
        self.whole.len() == self.turns.len() + self.squares.len() + 1
            && self.whole[1..self.whole.len() - 1].iter().all(|&turn| turn != STILL)
    }

    fn second(&mut self, at: Square, left: usize) -> bool {
        let s = self.puzzle;
        if s.square_left(at) > left {
            return false;
        }
        if left == 0 {
            return true;
        }
        for i in 0..STEPS {
            let next = Square { corners: s.corners[at.corners as usize][i], edges: s.edges[at.edges as usize][i] };
            self.squares.push(next);
            if self.second(next, left - 1) {
                return true;
            }
            self.squares.pop();
        }
        false
    }
}

impl Square1 {
    pub fn new() -> Self {
        let shapes = all_shapes();
        let ids: HashMap<u32, usize> = shapes.iter().enumerate().map(|(i, &s)| (s, i)).collect();
        let good = {
            let s = square_of(&SOLVED);
            assert!(s.corners == 0 && s.edges == 0);
            odd(&in_order(&corner_first(&SOLVED)))
        };
        let mut left = Vec::new();
        let mut steps = Vec::new();
        for &of in &shapes {
            let pieces = filled(of);
            let square = square_layer(&pieces[..12]) && square_layer(&pieces[12..]);
            let mut row = [u8::MAX; 2];
            if square {
                let flips = odd(&in_order(&corner_first(&pieces))) != odd(&in_order(&pieces));
                row[(good ^ flips) as usize] = 0;
            }
            left.push(row);
            let here = odd(&in_order(&pieces));
            let next = |turn: Turn| {
                let at = turned(&pieces, turn);
                can_cut(&at).then(|| {
                    let to = cut(&at);
                    Step { turn, to: ids[&shape(&to)] as u16, odd: odd(&in_order(&to)) != here }
                })
            };
            steps.push(layers().filter_map(next).collect::<Vec<_>>());
        }
        for depth in 0.. {
            let mut some = false;
            for from in 0..shapes.len() {
                for parity in 0..2 {
                    if left[from][parity] == u8::MAX
                        && steps[from].iter().any(|s: &Step| left[s.to as usize][parity ^ s.odd as usize] == depth)
                    {
                        left[from][parity] = depth + 1;
                        some = true;
                    }
                }
            }
            if !some {
                break;
            }
        }

        let table = |change: fn(&mut [u8; 8])| -> Vec<u16> {
            (0..ORDERS)
                .map(|n| {
                    let mut order = order_at::<8>(n);
                    change(&mut order);
                    rank_order(&order) as u16
                })
                .collect()
        };
        let top = table(|o| o[..4].rotate_right(1));
        let bottom = table(|o| o[4..].rotate_right(1));
        let halves = table(|o| o[2..6].rotate_left(2));
        let spun: Vec<[u16; 16]> = (0..ORDERS)
            .map(|n| {
                let mut row = [n as u16; 16];
                for k in 1..16 {
                    row[k] = if k % 4 > 0 { bottom[row[k - 1] as usize] } else { top[row[k - 4] as usize] };
                }
                row
            })
            .collect();
        let spin = |n: u16, k: usize| spun[n as usize][k];
        let both = |k: usize, by: usize| (k / 4 + by) % 4 * 4 + (k + by) % 4;
        let corners: Vec<[u16; STEPS]> =
            (0..ORDERS as u16).map(|n| std::array::from_fn(|i| halves[spin(n, i % 16) as usize])).collect();
        let edges: Vec<[u16; STEPS]> = (0..ORDERS as u16)
            .map(|n| {
                std::array::from_fn(|i| match i / 16 {
                    0 => halves[spin(n, i) as usize],
                    _ => spin(halves[spin(n, both(i % 16, 1)) as usize], both(0, 3)),
                })
            })
            .collect();
        let corner_view = (0..ORDERS as u16)
            .map(|n| (0..16).map(|k| (spin(n, k), k as u8)).min().unwrap())
            .collect();
        let mut solver = Self {
            corners_left: distances(&corners, &spun[0]),
            edges_left: distances(&edges, &spun[0]),
            shapes,
            ids,
            steps,
            left,
            corners,
            edges,
            corner_view,
            spun,
            near: Slots::new(0, 1),
            around_solved: HashSet::new(),
        };
        let mut near = Slots::new(NEAR, NEAR_BITS);
        near.fill(Square { corners: 0, edges: 0 }, STEPS, |s| solver.name(s), |s, i| Square {
            corners: solver.corners[s.corners as usize][i],
            edges: solver.edges[s.edges as usize][i],
        });
        solver.near = near;
        let one = |from: &Pieces| -> Vec<Pieces> {
            layers().map(|t| turned(from, t)).filter(can_cut).map(|p| any_hold(&cut(&p))).collect()
        };
        let first = one(&SOLVED);
        solver.around_solved = first.iter().flat_map(one).chain(first.iter().copied()).chain([any_hold(&SOLVED)]).collect();
        solver
    }

    fn class(&self, s: Square) -> (u16, u16) {
        let (corners, view) = self.corner_view[s.corners as usize];
        (corners, self.spun[s.edges as usize][view as usize])
    }

    fn name(&self, s: Square) -> u32 {
        let (corners, edges) = self.class(s);
        (corners as u32 * ORDERS as u32 + edges as u32).wrapping_add(1).wrapping_mul(0x9E37_79B1)
    }

    fn square_left(&self, s: Square) -> usize {
        let least = self.corners_left[s.corners as usize].max(self.edges_left[s.edges as usize]);
        if least > self.near.depth { least as usize } else { self.near.left(self.name(s)) as usize }
    }

    pub fn random_state(&self, rng: &mut impl Random) -> State {
        let mut pieces = filled(self.shapes[rng.below(self.shapes.len() as u32) as usize]);
        let mut corners: Vec<u8> = (0..16).filter(|&p| is_corner(p)).collect();
        let mut edges: Vec<u8> = (0..16).filter(|&p| !is_corner(p)).collect();
        rng.shuffle(&mut corners);
        rng.shuffle(&mut edges);
        for piece in &mut pieces {
            *piece = if is_corner(*piece) { corners[*piece as usize / 2] } else { edges[*piece as usize / 2] };
        }
        State { pieces, cut: rng.below(2) == 1 }
    }

    pub fn near_solved(&self, state: &State) -> bool {
        let solved_in_five = (state.cut as usize..=5).step_by(2).any(|cuts| {
            let more = cuts.saturating_sub(2);
            self.some_within(&state.pieces, more, 2)
        });
        solved_in_five && self.costs_less(&state.pieces, state.cut, NEAREST, true)
    }

    fn some_within(&self, from: &Pieces, cuts: usize, then: usize) -> bool {
        let at = self.ids[&shape(from)];
        if self.left[at].iter().all(|&l| l as usize > cuts + then) {
            return false;
        }
        if self.around_solved.contains(&any_hold(from)) {
            return true;
        }
        cuts > 0 && self.steps[at].iter().any(|s| self.some_within(&cut(&turned(from, s.turn)), cuts - 1, then))
    }

    fn costs_less(&self, from: &Pieces, odd_cuts: bool, budget: usize, may_turn: bool) -> bool {
        if budget == 0 {
            return false;
        }
        if *from == SOLVED && !odd_cuts {
            return true;
        }
        if may_turn && !odd_cuts && budget > 1 && any_hold(from) == any_hold(&SOLVED) {
            return true;
        }
        let at = self.ids[&shape(from)];
        if self.left[at].iter().all(|&l| l as usize * 2 > budget + 1) {
            return false;
        }
        self.steps[at].iter().any(|s| {
            let cost = 1 + (s.turn != STILL) as usize;
            budget > cost && self.costs_less(&cut(&turned(from, s.turn)), !odd_cuts, budget - cost, true)
        })
    }

    pub fn reach(&self, state: &State, rng: &mut impl Random) -> Vec<Turn> {
        let from = self.ids[&shape(&state.pieces)];
        let parity = odd(&in_order(&state.pieces));
        let order = (0..64).map(|_| rng.below(144) as u8).collect();
        let mut search = Search {
            puzzle: self,
            start: state.pieces,
            turns: Vec::new(),
            squares: Vec::new(),
            whole: Vec::new(),
            order,
            budget: 0,
        };
        let least = self.left[from][parity as usize] as usize;
        let odd_cuts = |n: usize| (n + state.cut as usize) % 2;
        let found = (0..).any(|more| {
            let most = MOST - odd_cuts(MOST) + 2 * more;
            (least..=(least + 1).max(LONGEST_START) + more).any(|left| {
                let room = (most - left).min(LONGEST_FINISH + more);
                search.budget = FIRST_BUDGET << more.min(20);
                search.first(from, parity, left, room - odd_cuts(left + room))
            })
        });
        assert!(found);
        let path: Vec<Turn> =
            search.whole.iter().rev().map(|t| Turn { top: (12 - t.top) % 12, bottom: (12 - t.bottom) % 12 }).collect();
        assert!(play(&path) == *state);
        path
    }

    pub fn scramble(&self, rng: &mut impl Random) -> String {
        loop {
            let state = self.random_state(rng);
            if !self.near_solved(&state) {
                return write(&self.reach(&state, rng));
            }
        }
    }
}


fn any_hold(pieces: &Pieces) -> Pieces {
    let mut out = [0; 24];
    for layer in [0, 12] {
        let lowest = (0..12)
            .filter(|&i| pieces[layer + i] != pieces[layer + (i + 11) % 12])
            .min_by_key(|&i| pieces[layer + i])
            .unwrap();
        for i in 0..12 {
            out[layer + i] = pieces[layer + (lowest + i) % 12];
        }
    }
    out
}

pub fn play(path: &[Turn]) -> State {
    let mut at = State { pieces: turned(&SOLVED, path[0]), cut: false };
    for &turn in &path[1..] {
        assert!(can_cut(&at.pieces));
        at = State { pieces: turned(&cut(&at.pieces), turn), cut: !at.cut };
    }
    at
}

pub fn write(path: &[Turn]) -> String {
    let short = |n: u8| if n > 6 { n as i32 - 12 } else { n as i32 };
    let one = |t: &Turn| match (t.top, t.bottom) {
        (0, 0) => String::new(),
        (top, bottom) => format!("({},{})", short(top), short(bottom)),
    };
    path.iter().map(one).collect::<Vec<_>>().join("/ ").trim().to_string()
}
