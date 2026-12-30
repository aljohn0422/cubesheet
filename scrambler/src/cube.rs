use crate::random::Random;

pub type Places = [u8; 24];
type Vec3 = [i8; 3];

pub const U: usize = 0;
pub const R: usize = 1;
pub const F: usize = 2;
pub const D: usize = 3;
pub const L: usize = 4;
pub const B: usize = 5;

pub const NORMAL: [Vec3; 6] = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

pub const EDGE: [[usize; 2]; 12] = [
    [U, R], [U, F], [U, L], [U, B], [D, R], [D, F], [D, L], [D, B], [F, R], [F, L], [B, L], [B, R],
];

pub const CORNER: [[usize; 3]; 8] = [
    [U, R, F], [U, F, L], [U, L, B], [U, B, R], [D, F, R], [D, L, F], [D, B, L], [D, R, B],
];

const fn cross(a: Vec3, b: Vec3) -> Vec3 {
    [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

fn dot(a: Vec3, b: Vec3) -> i8 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

fn sum(parts: &[(i8, Vec3)]) -> Vec3 {
    let mut out = [0; 3];
    for (k, v) in parts {
        for i in 0..3 {
            out[i] += k * v[i];
        }
    }
    out
}

fn clockwise(v: Vec3, axis: Vec3) -> Vec3 {
    sum(&[(dot(v, axis), axis), (1, cross(v, axis))])
}

type Facelet = (Vec3, Vec3);

pub struct Facelets {
    corners: Vec<Facelet>,
    wings: Vec<Facelet>,
    centers: Vec<Facelet>,
}

impl Facelets {
    pub fn new() -> Self {
        let corners = CORNER
            .iter()
            .flat_map(|c| {
                let at = sum(&c.map(|f| (3, NORMAL[f])));
                c.map(|f| (at, NORMAL[f]))
            })
            .collect();
        let wings = EDGE
            .iter()
            .flat_map(|&[a, b]| {
                [[a, b], [b, a]].map(|[on, other]| {
                    let along = clockwise(NORMAL[other], NORMAL[on]);
                    (sum(&[(3, NORMAL[on]), (3, NORMAL[other]), (1, along)]), NORMAL[on])
                })
            })
            .collect();
        let centers = (0..6)
            .flat_map(|f| {
                let up = NORMAL[(f + 1) % 6];
                let side = clockwise(up, NORMAL[f]);
                [(1, 1), (1, -1), (-1, -1), (-1, 1)]
                    .map(|(a, b)| (sum(&[(3, NORMAL[f]), (a, up), (b, side)]), NORMAL[f]))
            })
            .collect();
        Self { corners, wings, centers }
    }

    fn follow(set: &[Facelet], turns: &[(usize, i8)]) -> Places {
        let mut from = [0; 24];
        for (i, &(at, normal)) in set.iter().enumerate() {
            let (mut p, mut n) = (at, normal);
            for &(face, deepest) in turns {
                if dot(p, NORMAL[face]) >= deepest {
                    (p, n) = (clockwise(p, NORMAL[face]), clockwise(n, NORMAL[face]));
                }
            }
            let to = set.iter().position(|&f| f == (p, n)).unwrap();
            from[to] = i as u8;
        }
        from
    }

    pub fn turn(&self, turns: &[(usize, i8)]) -> Cube {
        Cube {
            corners: Self::follow(&self.corners, turns),
            wings: Self::follow(&self.wings, turns),
            centers: Self::follow(&self.centers, turns),
        }
    }
}

pub fn compose(a: &Places, b: &Places) -> Places {
    b.map(|from| a[from as usize])
}

pub fn inverse(a: &Places) -> Places {
    let mut out = [0; 24];
    for (i, &v) in a.iter().enumerate() {
        out[v as usize] = i as u8;
    }
    out
}

pub fn odd(items: &[u8]) -> bool {
    let mut swaps = false;
    for i in 0..items.len() {
        for j in 0..i {
            swaps ^= items[j] > items[i];
        }
    }
    swaps
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub struct Cube {
    pub corners: Places,
    pub wings: Places,
    pub centers: Places,
}

impl Cube {
    pub fn solved() -> Self {
        let home = std::array::from_fn(|i| i as u8);
        Self { corners: home, wings: home, centers: home }
    }

    pub fn then(&self, turn: &Cube) -> Self {
        Self {
            corners: compose(&self.corners, &turn.corners),
            wings: compose(&self.wings, &turn.wings),
            centers: compose(&self.centers, &turn.centers),
        }
    }

    pub fn inverse(&self) -> Self {
        Self { corners: inverse(&self.corners), wings: inverse(&self.wings), centers: inverse(&self.centers) }
    }

    pub fn relabelled(&self, rotation: &Cube) -> Self {
        rotation.then(self)
    }

    pub fn looks_like(&self, other: &Cube) -> bool {
        self.corners == other.corners
            && self.wings == other.wings
            && (0..24).all(|i| self.centers[i] / 4 == other.centers[i] / 4)
    }

    pub fn corner_pieces(&self) -> [u8; 8] {
        std::array::from_fn(|i| self.corners[3 * i] / 3)
    }

    pub fn edge_pieces(&self) -> [u8; 12] {
        std::array::from_fn(|i| self.wings[2 * i] / 2)
    }
}

pub fn random_corners(rng: &mut impl Random) -> Places {
    let mut pieces: [u8; 8] = std::array::from_fn(|i| i as u8);
    rng.shuffle(&mut pieces);
    let mut twists = [0; 8];
    for i in 0..7 {
        twists[i] = rng.below(3) as u8;
        twists[7] += 3 - twists[i];
    }
    std::array::from_fn(|i| 3 * pieces[i / 3] + (twists[i / 3] + i as u8 % 3) % 3)
}

pub struct Turn {
    pub name: &'static str,
    pub cube: Cube,
}

pub const FACE_TURNS: usize = 18;
pub const TURNS: usize = 27;

const TURN_NAMES: [&str; TURNS] = [
    "U", "U2", "U'", "R", "R2", "R'", "F", "F2", "F'", "D", "D2", "D'", "L", "L2", "L'", "B", "B2", "B'", "Uw", "Uw2",
    "Uw'", "Rw", "Rw2", "Rw'", "Fw", "Fw2", "Fw'",
];

pub fn name(turn: usize) -> &'static str {
    TURN_NAMES[turn]
}

pub fn undo(turn: usize) -> usize {
    turn / 3 * 3 + 2 - turn % 3
}

pub fn axis(turn: usize) -> usize {
    turn / 3 % 3
}

pub fn wasteful(before: usize, turn: usize) -> bool {
    axis(before) == axis(turn) && before / 3 >= turn / 3
}

pub struct Turns {
    pub turn: Vec<Cube>,
    pub turn_on_three: Vec<Cube>,
    pub rotation: Vec<Cube>,
    pub spin: [Cube; 3],
    spun: [[u8; TURNS]; 3],
}

impl Turns {
    pub fn new() -> Self {
        let facelets = Facelets::new();
        let all = |wide: i8| -> Vec<Cube> {
            (0..TURNS)
                .map(|t| {
                    let (face, deepest) = if t < FACE_TURNS { (t / 3, 2) } else { (t / 3 - 6, wide) };
                    facelets.turn(&vec![(face, deepest); t % 3 + 1])
                })
                .collect()
        };
        let turn = all(0);
        let turn_on_three = all(-2);
        let whole = |face| facelets.turn(&[(face, -9)]);
        let (x, y, z) = (whole(R), whole(U), whole(F));
        let tops = [
            Cube::solved(),
            x,
            x.then(&x),
            x.then(&x).then(&x),
            z,
            z.then(&z).then(&z),
        ];
        let rotation = tops
            .iter()
            .flat_map(|top| {
                let mut c = *top;
                (0..4).map(move |_| {
                    let now = c;
                    c = c.then(&y);
                    now
                })
            })
            .collect();
        let spin = [Cube::solved(), x.then(&y), y.inverse().then(&x.inverse())];
        let spun = spin.map(|s| -> [u8; TURNS] {
            std::array::from_fn(|t| turn.iter().position(|c| *c == s.then(&turn[t]).then(&s.inverse())).unwrap() as u8)
        });
        Self { turn, turn_on_three, rotation, spin, spun }
    }

    pub fn spin(&self, cube: &Cube, by: usize) -> Cube {
        self.spin[by].inverse().then(cube).then(&self.spin[by])
    }

    pub fn axis_after_spin(&self, wanted: usize, by: usize) -> usize {
        (0..3).find(|&a| axis(self.spun[by][3 * a] as usize) == wanted).unwrap()
    }

    pub fn unspin(&self, turns: &[u8], by: usize) -> Vec<u8> {
        turns.iter().map(|&t| self.spun[by][t as usize]).collect()
    }

    fn held(&self, frame: &Cube, turn: usize) -> (usize, Cube) {
        let seen = frame.then(&self.turn[turn]);
        (0..TURNS)
            .find_map(|t| {
                let left = self.turn[t].inverse().then(&seen);
                self.rotation.contains(&left).then_some((t, left))
            })
            .unwrap()
    }

    pub fn hold(&self, frame: &Cube, turns: &[u8]) -> Vec<u8> {
        let mut frame = *frame;
        turns
            .iter()
            .map(|&t| {
                let (turn, left) = self.held(&frame, t as usize);
                frame = left;
                turn as u8
            })
            .collect()
    }

    pub fn play(&self, from: Cube, turns: &[u8]) -> Cube {
        turns.iter().fold(from, |c, &t| c.then(&self.turn[t as usize]))
    }

    pub fn near_solved(&self, cube: &Cube) -> bool {
        self.rotation.iter().any(|r| {
            let seen = cube.relabelled(r);
            seen.looks_like(&Cube::solved()) || self.turn.iter().any(|t| seen.looks_like(t))
        })
    }
}

pub fn mirror() -> (Places, Places) {
    let flip = |f: usize| NORMAL.iter().position(|n| *n == [-NORMAL[f][0], NORMAL[f][1], NORMAL[f][2]]).unwrap();
    let corners = std::array::from_fn(|p| {
        let want = CORNER[p / 3].map(flip);
        (0..24).find(|&q| CORNER[q / 3][q % 3] == want[p % 3] && want.iter().all(|f| CORNER[q / 3].contains(f))).unwrap()
            as u8
    });
    let edges = std::array::from_fn(|p| {
        let [on, other] = [EDGE[p / 2][p % 2], EDGE[p / 2][1 - p % 2]].map(flip);
        (0..24).find(|&q| [EDGE[q / 2][q % 2], EDGE[q / 2][1 - q % 2]] == [on, other]).unwrap() as u8
    });
    (corners, edges)
}
