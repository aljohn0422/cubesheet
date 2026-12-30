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

pub fn product<const T: usize>(rows: &[[u16; T]], columns: &[[u16; T]], goal: usize) -> Vec<u8> {
    let width = columns.len();
    let mut dist = vec![UNSEEN; rows.len() * width];
    dist[goal] = 0;
    let mut left = dist.len() - 1;
    for depth in 0.. {
        let forward = left * 2 > dist.len();
        let before = left;
        for (r, row) in rows.iter().enumerate() {
            for c in 0..width {
                let here = r * width + c;
                if forward && dist[here] == depth {
                    for t in 0..T {
                        let to = row[t] as usize * width + columns[c][t] as usize;
                        if dist[to] == UNSEEN {
                            dist[to] = depth + 1;
                            left -= 1;
                        }
                    }
                } else if !forward && dist[here] == UNSEEN {
                    for t in 0..T {
                        if dist[row[t] as usize * width + columns[c][t] as usize] == depth {
                            dist[here] = depth + 1;
                            left -= 1;
                            break;
                        }
                    }
                }
            }
        }
        if left == 0 || left == before {
            break;
        }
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
