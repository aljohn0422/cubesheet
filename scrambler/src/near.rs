use crate::cube::{Cube, F, Places, Turns, compose, inverse, mirror};
use crate::tables::{HALF, Names, Slots, least, mix};

pub type Match = [u8; 16];
pub const MATCHED: Match = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

pub struct Near {
    names: Box<[Names; 192]>,
    pub slots: Slots,
    turn_even: Vec<Match>,
    turn_odd: Vec<Match>,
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
        let flat = mirror().1.map(|p| p ^ 1);
        let views: Vec<Places> = turns
            .rotation
            .iter()
            .filter(|r: &&Cube| r.centers[4 * F] / 4 % 3 == F as u8)
            .flat_map(|r| [r.wings, compose(&flat, &r.wings)])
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
            slots: Slots::new(0, 1),
            turn_even: split(0),
            turn_odd: split(1),
        };
        let mut slots = Slots::new(depth, bits);
        let step = |(from, odd): (Match, bool), i: usize| (near.turned(&from, i), odd ^ (i >= first_wide));
        slots.fill((MATCHED, false), list.len(), |(m, odd)| near.name(&m, odd), step);
        near.slots = slots;
        near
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
        least(all).wrapping_add(if odd { 0x5bd1_e995 } else { 0 }).wrapping_mul(0x9E37_79B1)
    }

    #[inline]
    pub fn left(&self, m: &Match, odd: bool) -> u8 {
        self.slots.left(self.name(m, odd))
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
