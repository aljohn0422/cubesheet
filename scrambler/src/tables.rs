use std::collections::HashMap;

pub const UNSEEN: u8 = 255;

pub fn distances(size: usize, goals: &[usize], limit: u8, neighbours: impl Fn(usize, &mut dyn FnMut(usize))) -> Vec<u8> {
    let mut dist = vec![UNSEEN; size];
    let mut edge: Vec<u32> = goals.iter().map(|&g| g as u32).collect();
    for &g in goals {
        dist[g] = 0;
    }
    let mut depth = 0;
    while !edge.is_empty() && depth < limit {
        depth += 1;
        let mut next = Vec::new();
        for &from in &edge {
            neighbours(from as usize, &mut |to| {
                if dist[to] == UNSEEN {
                    dist[to] = depth;
                    next.push(to as u32);
                }
            });
        }
        edge = next;
    }
    dist
}

pub struct Folded {
    class: Vec<(u16, u8)>,
    twins: Vec<Vec<u16>>,
    width: usize,
    dist: Vec<u8>,
}

impl Folded {
    pub fn new<const T: usize>(
        rows: &[[u16; T]],
        columns: &[[u16; T]],
        views: usize,
        row_seen: impl Fn(usize, usize) -> usize,
        column_seen: impl Fn(usize, usize) -> usize,
        goal: usize,
    ) -> Self {
        let width = columns.len();
        let mut class = vec![(u16::MAX, 0); rows.len()];
        let mut first = Vec::new();
        let mut same: Vec<Vec<usize>> = Vec::new();
        for row in 0..rows.len() {
            if class[row].0 != u16::MAX {
                continue;
            }
            let mut fixed = Vec::new();
            for view in 0..views {
                let twin = row_seen(row, view);
                if twin == row {
                    fixed.push(view);
                }
                if class[twin].0 == u16::MAX {
                    let back = (0..views).find(|&v| row_seen(twin, v) == row).unwrap();
                    class[twin] = (first.len() as u16, back as u8);
                }
            }
            first.push(row);
            same.push(fixed);
        }
        let twins: Vec<Vec<u16>> =
            (0..views).map(|v| (0..width).map(|c| column_seen(c, v) as u16).collect()).collect();
        let mut table = Self { class, twins, width, dist: vec![UNSEEN; first.len() * width] };
        table.dist[table.class[0].0 as usize * width + goal] = 0;
        let mut left = table.dist.len() - 1;
        for depth in 0.. {
            let forward = left * 2 > table.dist.len();
            let before = left;
            for (r, &row) in first.iter().enumerate() {
                for c in 0..width {
                    let here = r * width + c;
                    if table.dist[here] != if forward { depth } else { UNSEEN } {
                        continue;
                    }
                    for t in 0..T {
                        let (to_class, view) = table.class[rows[row][t] as usize];
                        let to = table.twins[view as usize][columns[c][t] as usize];
                        let at = to_class as usize * width + to as usize;
                        if forward && table.dist[at] == UNSEEN {
                            for &v in &same[to_class as usize] {
                                let at = to_class as usize * width + table.twins[v][to as usize] as usize;
                                if table.dist[at] == UNSEEN {
                                    table.dist[at] = depth + 1;
                                    left -= 1;
                                }
                            }
                        } else if !forward && table.dist[at] == depth {
                            table.dist[here] = depth + 1;
                            left -= 1;
                            break;
                        }
                    }
                }
            }
            if left == 0 || left == before {
                break;
            }
        }
        table
    }

    #[inline(always)]
    pub fn distance(&self, row: usize, column: usize) -> usize {
        let (class, view) = self.class[row];
        self.dist[class as usize * self.width + self.twins[view as usize][column] as usize] as usize
    }
}

pub fn product_with_24<const T: usize>(rows: &[[u16; T]], columns: &[[u16; T]]) -> Vec<u8> {
    let slide: Vec<[[u32; 256]; 3]> = (0..T)
        .map(|t| {
            std::array::from_fn(|part| {
                std::array::from_fn(|bits| {
                    (0..8).filter(|i| bits >> i & 1 == 1).map(|i| 1 << columns[8 * part + i][t]).sum()
                })
            })
        })
        .collect();
    let mut dist = vec![UNSEEN; rows.len() * 24];
    let mut seen = vec![0u32; rows.len()];
    let mut now = vec![0u32; rows.len()];
    (seen[0], now[0], dist[0]) = (1, 1, 0);
    for depth in 1.. {
        let mut next = vec![0u32; rows.len()];
        for (row, &at) in rows.iter().zip(&now).filter(|(_, at)| **at != 0) {
            for (s, &to) in slide.iter().zip(row) {
                next[to as usize] |=
                    s[0][(at & 255) as usize] | s[1][(at >> 8 & 255) as usize] | s[2][(at >> 16) as usize];
            }
        }
        let mut any = false;
        for (r, found) in next.iter_mut().enumerate() {
            *found &= !seen[r];
            seen[r] |= *found;
            any |= *found != 0;
            let mut bits = *found;
            while bits != 0 {
                dist[r * 24 + bits.trailing_zeros() as usize] = depth;
                bits &= bits - 1;
            }
        }
        if !any {
            break;
        }
        now = next;
    }
    dist
}

pub fn choose(n: usize, k: usize) -> usize {
    if k > n { 0 } else { (0..k).fold(1, |c, i| c * (n - i) / (i + 1)) }
}

pub fn rank_subset(mask: u32, size: usize) -> usize {
    let mut k = 0;
    let mut rank = 0;
    for i in 0..size {
        if mask >> i & 1 == 1 {
            k += 1;
            rank += choose(i, k);
        }
    }
    rank
}

pub fn subsets(size: usize, k: u32) -> Vec<u32> {
    (0..1u32 << size).filter(|m| m.count_ones() == k).collect()
}

pub fn rank_order(order: &[u8]) -> usize {
    let n = order.len();
    (0..n).fold(0, |rank, i| rank * (n - i) + order[i + 1..].iter().filter(|&&v| v < order[i]).count())
}

pub fn order_at<const N: usize>(mut rank: usize) -> [u8; N] {
    let mut out = [0; N];
    for i in (0..N).rev() {
        out[i] = (rank % (N - i)) as u8;
        rank /= N - i;
        for j in i + 1..N {
            if out[j] >= out[i] {
                out[j] += 1;
            }
        }
    }
    out
}

pub struct Slots {
    slots: Vec<u16>,
    shift: u32,
    pub depth: u8,
}

impl Slots {
    pub fn new(depth: u8, bits: u32) -> Self {
        Self { slots: vec![0; 1 << bits], shift: 32 - bits, depth }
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
    pub fn left(&self, name: u32) -> u8 {
        self.find(name).unwrap_or(self.depth + 1)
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

    pub fn fill<S: Copy>(&mut self, start: S, turns: usize, name: impl Fn(S) -> u32, turned: impl Fn(S, usize) -> S) {
        let mut edge = vec![start];
        self.put(name(start), 0);
        for depth in 1..=self.depth {
            let mut next = Vec::new();
            for &from in &edge {
                for i in 0..turns {
                    let to = turned(from, i);
                    let named = name(to);
                    if self.find(named).is_none() {
                        self.put(named, depth);
                        if depth < self.depth {
                            next.push(to);
                        }
                    }
                }
            }
            edge = next;
        }
    }
}

pub fn mix(n: u64) -> u64 {
    let mut z = (n + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
}

pub const HALF: usize = 8;
pub type Names = [u64; HALF];

pub fn pack(names: impl Fn(usize) -> u32) -> Names {
    std::array::from_fn(|i| names(2 * i) as u64 | (names(2 * i + 1) as u64) << 32)
}

#[inline]
pub fn least(names: Names) -> u32 {
    names.iter().map(|&n| (n as u32).min((n >> 32) as u32)).min().unwrap()
}

pub fn follow<const N: usize>(a: &[u8; N], turn: &[u8; N]) -> [u8; N] {
    std::array::from_fn(|i| a[turn[i] as usize])
}

pub struct Walk<const N: usize> {
    pub ids: HashMap<[u8; N], u16>,
    pub to: Vec<Vec<u16>>,
    pub left: Vec<u8>,
}

impl<const N: usize> Walk<N> {
    pub fn new(solved: [u8; N], turns: &[[u8; N]], seen_as: impl Fn([u8; N]) -> [u8; N]) -> Self {
        let solved = seen_as(solved);
        let mut ids = HashMap::from([(solved, 0)]);
        let mut all = vec![solved];
        let mut left = vec![0];
        let mut to = Vec::new();
        while to.len() < all.len() {
            let from = to.len();
            let one = |turn| {
                let next = seen_as(follow(&all[from], turn));
                *ids.entry(next).or_insert_with(|| {
                    all.push(next);
                    left.push(left[from] + 1);
                    all.len() as u16 - 1
                })
            };
            to.push(turns.iter().map(one).collect());
        }
        Self { ids, to, left }
    }

    pub fn size(&self) -> usize {
        self.to.len()
    }

    pub fn with(&self, other: &Self) -> Vec<u8> {
        let wide = other.size();
        distances(self.size() * wide, &[0], UNSEEN, |n, see| {
            for (a, b) in self.to[n / wide].iter().zip(&other.to[n % wide]) {
                see(*a as usize * wide + *b as usize);
            }
        })
    }
}
