use crate::cube::{Cube, EDGE, F, NORMAL, Places, Turns, inverse};

pub type Match = [u8; 16];
pub const MATCHED: Match = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

const HALF: usize = 8;

pub struct Near {
    names: Box<[[u64; HALF]; 192]>,
    slots: Vec<u16>,
    shift: u32,
    pub depth: u8,
    turn_even: Vec<Match>,
    turn_odd: Vec<Match>,
}

fn mix(n: u64) -> u64 {
    let mut z = (n + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
}

fn mirror() -> Places {
    let flip = |f: usize| NORMAL.iter().position(|n| *n == [-NORMAL[f][0], NORMAL[f][1], NORMAL[f][2]]).unwrap();
    std::array::from_fn(|p| {
        let [a, b] = EDGE[p / 2];
        let (on, other) = if p % 2 == 0 { (a, b) } else { (b, a) };
        let to = [flip(other), flip(on)];
        (0..24).find(|&q| EDGE[q / 2][q % 2] == to[0] && EDGE[q / 2][1 - q % 2] == to[1]).unwrap() as u8
    })
}

impl Near {
    pub fn new(turns: &Turns, list: &[usize], first_wide: usize, depth: u8, bits: u32) -> Self {
        let split = |k: usize| -> Vec<Match> {
            list.iter()
                .map(|&t| {
                    let back = turns.turn[t].wings;
                    let to = if k == 0 { back } else { inverse(&back) };
                    std::array::from_fn(|e| if e < 12 { to[2 * e + k] / 2 } else { e as u8 })
                })
                .collect()
        };
        let flat = mirror();
        let views: Vec<Places> = turns
            .rotation
            .iter()
            .filter(|r: &&Cube| r.centers[4 * F] / 4 % 3 == F as u8)
            .flat_map(|r| [r.wings, crate::cube::compose(&flat, &r.wings)])
            .collect();
        assert_eq!(views.len(), 2 * HALF);
        let mut names = Box::new([[0; HALF]; 192]);
        for k in 0..12 {
            for v in 0..12 {
                for (i, view) in views.iter().enumerate() {
                    let (a, b) = (view[2 * k] as usize, view[2 * v + 1] as usize);
                    assert_ne!(a % 2, b % 2);
                    let (a, b) = if a % 2 == 0 { (a, b) } else { (b, a) };
                    let name = mix((a / 2 * 12 + b / 2) as u64) >> 32;
                    names[k * 16 + v][i / 2] |= name << (32 * (i % 2));
                }
            }
        }
        let mut near = Self {
            names,
            slots: vec![0; 1 << bits],
            shift: 32 - bits,
            depth,
            turn_even: split(0),
            turn_odd: split(1),
        };
        near.fill(first_wide);
        near
    }

    fn fill(&mut self, first_wide: usize) {
        let mut edge = vec![(MATCHED, false)];
        self.put(self.name(&MATCHED, false), 0);
        for depth in 1..=self.depth {
            let mut next = Vec::new();
            for (from, odd) in &edge {
                for i in 0..self.turn_even.len() {
                    let to = self.turned(from, i);
                    let odd = odd ^ (i >= first_wide);
                    let name = self.name(&to, odd);
                    if self.find(name).is_none() {
                        self.put(name, depth);
                        if depth < self.depth {
                            next.push((to, odd));
                        }
                    }
                }
            }
            edge = next;
        }
    }

    #[inline]
    pub fn turned(&self, from: &Match, turn: usize) -> Match {
        let (even, odd) = (&self.turn_even[turn], &self.turn_odd[turn]);
        let mut to = [0; 16];
        for k in 0..16 {
            to[k] = odd[(from[(even[k] & 15) as usize] & 15) as usize];
        }
        to
    }

    #[inline]
    pub fn name(&self, m: &Match, odd: bool) -> u32 {
        let mut all = [0u64; HALF];
        for k in 0..12 {
            let row = &self.names[k * 16 + (m[k] & 15) as usize];
            for i in 0..HALF {
                all[i] ^= row[i];
            }
        }
        all.iter().map(|&n| (n as u32).min((n >> 32) as u32)).min().unwrap().wrapping_add(if odd { 0x5bd1_e995 } else { 0 }).wrapping_mul(0x9E37_79B1)
    }

    #[inline]
    pub fn find(&self, name: u32) -> Option<u8> {
        let mut at = (name >> self.shift) as usize;
        let tag = (name << 4) as u16;
        let slots = &self.slots[..];
        loop {
            let slot = slots[at & (slots.len() - 1)];
            if slot == 0 {
                return None;
            }
            if slot & 0xFFF0 == tag {
                return Some((slot & 15) as u8 - 1);
            }
            at += 1;
        }
    }

    #[inline]
    pub fn first(&self, name: u32) -> u16 {
        self.slots[(name >> self.shift) as usize]
    }

    fn put(&mut self, name: u32, depth: u8) {
        let mut at = (name >> self.shift) as usize;
        while self.slots[at] != 0 {
            at = (at + 1) & (self.slots.len() - 1);
        }
        self.slots[at] = (name << 4) as u16 | (depth + 1) as u16;
    }

    #[inline]
    pub fn left(&self, m: &Match, odd: bool) -> u8 {
        self.find(self.name(m, odd)).unwrap_or(self.depth + 1)
    }
}

pub fn matching(wings: &Places) -> Match {
    let at = inverse(wings);
    let mut out = MATCHED;
    for e in 0..12 {
        let (a, b) = (at[2 * e], at[2 * e + 1]);
        let (a, b) = if a % 2 == 0 { (a, b) } else { (b, a) };
        out[a as usize / 2] = b / 2;
    }
    out
}
