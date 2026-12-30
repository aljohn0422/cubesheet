use scrambler::cube::Turns;
use scrambler::cube4::{Effort, FourSolver, pair_classes};
use scrambler::random::{Random, Seeded};

const PAIRS: usize = 276;
const CENTER_STEPS: usize = 14;
const LONGEST_WALK: u32 = 16;
const LESSONS: usize = 300_000;

fn least_squares(rows: &[(Vec<usize>, f64)], n: usize) -> Vec<f64> {
    let mut a = vec![0f64; n * n];
    let mut b = vec![0f64; n];
    for (features, y) in rows {
        for &i in features {
            b[i] += y;
            for &j in features {
                a[i * n + j] += 1.0;
            }
        }
    }
    for i in 0..n {
        a[i * n + i] += 1.0;
    }
    for j in 0..n {
        for i in j..n {
            let s = a[i * n + j] - (0..j).map(|k| a[i * n + k] * a[j * n + k]).sum::<f64>();
            a[i * n + j] = if i == j { s.sqrt() } else { s / a[j * n + j] };
        }
    }
    for i in 0..n {
        b[i] = (b[i] - (0..i).map(|k| a[i * n + k] * b[k]).sum::<f64>()) / a[i * n + i];
    }
    for i in (0..n).rev() {
        b[i] = (b[i] - (i + 1..n).map(|k| a[k * n + i] * b[k]).sum::<f64>()) / a[i * n + i];
    }
    b
}

fn main() {
    let turns = Turns::new();
    let solver = FourSolver::new(&turns, Effort { ball: 1, ..Effort::default() });
    let (classes, count) = pair_classes(&turns);
    let mut rng = Seeded(7);
    let rows: Vec<(Vec<usize>, f64)> = (0..LESSONS)
        .map(|_| {
            let steps = 1 + rng.below(LONGEST_WALK) as usize;
            let (pairs, centers) = solver.lesson(&mut rng, steps);
            let mut features = vec![count + centers];
            for i in 0..12 {
                for j in 0..i {
                    features.push(classes[pairs[i] as usize * PAIRS + pairs[j] as usize] as usize);
                }
            }
            (features, steps as f64)
        })
        .collect();
    let learned = least_squares(&rows, count + CENTER_STEPS);
    let least = learned[..count].iter().copied().fold(f64::MAX, f64::min);
    let bytes: Vec<u8> = learned[..count].iter().map(|v| ((v - least) * 100.0).round().min(255.0) as u8).collect();
    std::fs::write("src/pair_cost.bin", bytes).unwrap();
    println!("{count} pair costs; center steps {:.2?}", &learned[count..]);
}
