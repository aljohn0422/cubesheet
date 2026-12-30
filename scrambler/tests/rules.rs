use scrambler::cube::{Cube, Turns, compose, odd};
use scrambler::cube4::FourSolver;
use scrambler::random::{Random, Seeded};
use scrambler::scramble::{Scrambler, same_puzzle, turn_whole_cube, write};
use scrambler::three::ThreeSolver;

fn chi_square(seen: &[usize], expected: f64) -> f64 {
    seen.iter().map(|&n| (n as f64 - expected).powi(2) / expected).sum()
}

fn play_on_three(turns: &Turns, path: &[u8]) -> Cube {
    path.iter().fold(Cube::solved(), |c, &t| c.then(&turns.turn_on_three[t as usize]))
}

#[test]
fn turns_have_the_right_order() {
    let turns = Turns::new();
    for quarter in turns.turn.iter().step_by(3) {
        let twice = quarter.then(quarter);
        assert_ne!(twice, Cube::solved());
        assert_eq!(twice.then(&twice), Cube::solved());
    }
    let sexy = turns.play(Cube::solved(), &[3, 0, 5, 2]);
    let six = (0..6).fold(Cube::solved(), |c, _| c.then(&sexy));
    assert_eq!((six.corners, six.wings), (Cube::solved().corners, Cube::solved().wings));
}

#[test]
fn whole_cube_has_24_rotations() {
    let turns = Turns::new();
    for (i, a) in turns.rotation.iter().enumerate() {
        assert!(turns.rotation[..i].iter().all(|b| a != b));
    }
    assert_eq!(turns.rotation.len(), 24);
}

#[test]
fn scrambles_reach_the_state_that_was_drawn() {
    let mut rng = Seeded(11);
    let mut scrambler = Scrambler::new();
    for _ in 0..40 {
        let state = ThreeSolver::random_state(&mut rng);
        let path = scrambler.reach_three(&state);
        let reached = play_on_three(&scrambler.turns, &path);
        assert_eq!((reached.corners, reached.wings), (state.corners, state.wings));
        assert!(path.len() <= 24);
    }
    for _ in 0..10 {
        let state = FourSolver::random_state(&mut rng);
        let path = scrambler.reach_four(&state);
        assert!(same_puzzle(&scrambler.turns, &scrambler.turns.play(Cube::solved(), &path), &state));
        assert!(path.len() <= 56, "{}", write(&path));
    }
}

#[test]
fn hard_states_are_reached_too() {
    let mut scrambler = Scrambler::new();
    for path in [&[][..], &[0], &[21], &[21, 0, 24], &[22, 1, 22, 19, 22, 19], &[3, 0, 5, 2]] {
        let state = scrambler.turns.play(Cube::solved(), path);
        scrambler.reach_four(&state);
    }
    let mut swapped = Cube::solved();
    swapped.wings.swap(0, 1);
    scrambler.reach_four(&swapped);
}

#[test]
fn every_state_is_equally_likely() {
    const DRAWS: usize = 48_000;
    let mut rng = Seeded(5);
    let mut corners = vec![0; 8 * 24];
    let mut wings = vec![0; 24 * 24];
    let mut edges = vec![0; 12 * 24];
    let mut centers = vec![0; 24 * 24];
    for _ in 0..DRAWS {
        let four = FourSolver::random_state(&mut rng);
        let three = ThreeSolver::random_state(&mut rng);
        assert_eq!(odd(&three.corner_pieces()), odd(&three.edge_pieces()));
        assert_eq!(three.corners.iter().step_by(3).map(|c| c % 3).sum::<u8>() % 3, 0);
        assert_eq!(three.wings.iter().step_by(2).map(|e| e % 2).sum::<u8>() % 2, 0);
        for at in 0..8 {
            corners[at * 24 + four.corners[3 * at] as usize] += 1;
        }
        for at in 0..12 {
            edges[at * 24 + three.wings[2 * at] as usize] += 1;
        }
        for at in 0..24 {
            wings[at * 24 + four.wings[at] as usize] += 1;
            centers[at * 24 + four.centers[at] as usize] += 1;
        }
    }
    let expected = DRAWS as f64 / 24.0;
    for (name, seen, freedom) in
        [("wings", &wings, 529.0_f64), ("centers", &centers, 529.0), ("corners", &corners, 177.0), ("edges", &edges, 265.0)]
    {
        let chi = chi_square(seen, expected);
        assert!(chi < freedom + 4.0 * (2.0 * freedom).sqrt(), "{name}: {chi}");
    }
}

#[test]
fn states_one_turn_from_solved_are_refused() {
    let turns = Turns::new();
    assert!(turns.near_solved(&Cube::solved()));
    for r in &turns.rotation {
        for t in &turns.turn {
            assert!(turns.near_solved(&t.then(r)));
        }
    }
    assert!(!turns.near_solved(&turns.play(Cube::solved(), &[3, 0])));
}

#[test]
fn blindfolded_scrambles_turn_the_cube_every_way() {
    let turns = Turns::new();
    let mut rng = Seeded(3);
    let mut seen = [0; 24];
    let base = play_on_three(&turns, &[3, 1, 8]);
    for _ in 0..24_000 {
        let mut path = vec![3, 1, 8];
        turn_whole_cube(&mut path, &mut rng);
        assert!(path.windows(2).all(|w| w[0] / 3 != w[1] / 3));
        let core = |c: &Cube| compose(&c.centers, &Cube::solved().centers).map(|x| x / 4);
        let spun = play_on_three(&turns, &path);
        let up = turns.rotation.iter().position(|r| core(&base.then(r)) == core(&spun));
        seen[up.unwrap()] += 1;
    }
    assert!(chi_square(&seen, 1000.0) < 60.0, "{seen:?}");

    let mut merged = Vec::new();
    for _ in 0..200 {
        let mut path = vec![0, 21];
        turn_whole_cube(&mut path, &mut rng);
        assert!(path.windows(2).all(|w| w[0] / 3 != w[1] / 3), "{path:?}");
        merged.push(path);
    }
    assert!(merged.contains(&vec![0]));
}

#[test]
fn numbers_are_drawn_evenly() {
    let mut rng = Seeded(1);
    let mut seen = [0; 7];
    for _ in 0..70_000 {
        seen[rng.below(7) as usize] += 1;
    }
    assert!(chi_square(&seen, 10_000.0) < 25.0);
}
