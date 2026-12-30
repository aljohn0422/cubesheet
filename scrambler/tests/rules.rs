use std::collections::{HashMap, HashSet};
use std::time::Instant;

use scrambler::cube::{Cube, Turns, axis, odd};
use scrambler::cube4::{FIRST_WIDE, FourSolver, PAIRING_TURNS};
use scrambler::near::{MATCHED, Near};
use scrambler::octahedron::Octahedron;
use scrambler::random::{Random, Seeded};
use scrambler::scramble::{Orientation, Scrambler, same_puzzle, write};
use scrambler::small::Small;
use scrambler::square1::{self, Square1, Turn};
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
        let path = scrambler.reach_three(&state, &Orientation::NONE);
        let reached = play_on_three(&scrambler.turns, &path);
        assert_eq!((reached.corners, reached.wings), (state.corners, state.wings));
        assert!(path.len() <= 21);
    }
    for _ in 0..10 {
        let state = FourSolver::random_state(&mut rng);
        let path = scrambler.reach_four(&state);
        assert!(same_puzzle(&scrambler.turns, &scrambler.turns.play(Cube::solved(), &path), &state));
        assert!(path.len() <= 56, "{}", write(&path));
    }
}

#[test]
fn only_a_cube_held_another_way_is_the_same_puzzle() {
    let turns = Turns::new();
    let state = FourSolver::random_state(&mut Seeded(8));
    for r in &turns.rotation {
        assert!(same_puzzle(&turns, &state.then(r), &state));
        assert_eq!(same_puzzle(&turns, &state.relabelled(r), &state), *r == Cube::solved());
    }
}

#[test]
fn the_table_knows_how_far_pairs_are_from_matched() {
    let turns = Turns::new();
    let near = Near::new(&turns, &PAIRING_TURNS, FIRST_WIDE, 4, 14);
    let mut far = HashMap::from([((MATCHED, false), 0)]);
    let mut edge = vec![(MATCHED, false)];
    for depth in 1..=5 {
        let mut next = Vec::new();
        for (from, odd) in edge {
            for i in 0..PAIRING_TURNS.len() {
                let to = (near.turned(&from, i), odd ^ (i >= FIRST_WIDE));
                far.entry(to).or_insert_with(|| {
                    next.push(to);
                    depth
                });
            }
        }
        edge = next;
    }
    assert!(far.len() > 1000);
    assert!(far.iter().all(|((m, odd), &d)| near.left(m, *odd) == d));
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
    for _ in 0..24_000 {
        let path: Vec<u8> = Orientation::random(&mut rng).turns().map(|t| t as u8).collect();
        let core = |c: &Cube| c.centers.map(|x| x / 4);
        let spun = core(&play_on_three(&turns, &path));
        seen[turns.rotation.iter().position(|r| core(r) == spun).unwrap()] += 1;
    }
    assert!(chi_square(&seen, 1000.0) < 60.0, "{seen:?}");
}

#[test]
fn blindfolded_scrambles_are_written_like_the_official_ones() {
    let mut rng = Seeded(4);
    let mut scrambler = Scrambler::new();
    for _ in 0..60 {
        let state = ThreeSolver::random_state(&mut rng);
        let orientation = Orientation::random(&mut rng);
        let path = scrambler.reach_three(&state, &orientation);
        let reached = play_on_three(&scrambler.turns, &path);
        assert_eq!((reached.corners, reached.wings), (state.corners, state.wings));
        assert!(orientation.turns().next().is_none_or(|t| axis(t) != axis(*path.last().unwrap() as usize)));
        assert!(path.len() <= 21);
    }
    let endings: Vec<String> = (0..12)
        .map(|_| {
            let text = scrambler.scramble("444bf", &mut rng);
            let turns: Vec<_> = text.split(' ').skip_while(|t| !t.starts_with(['x', 'y', 'z'])).collect();
            assert!(turns.len() <= 2 && turns.iter().all(|t| t.starts_with(['x', 'y', 'z'])));
            turns.join(" ")
        })
        .collect();
    assert!(endings.iter().any(|e| !e.is_empty()));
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

#[test]
fn no_state_is_called_farther_from_the_square_group_than_it_is() {
    let turns = Turns::new();
    let mut solver = ThreeSolver::new(&turns);
    solver.improve();
    let mut rng = Seeded(12);
    assert_eq!(solver.turns_to_square(&Cube::solved()), 0);
    for _ in 0..20_000 {
        let length = rng.below(8) as usize;
        let cube = (0..length).fold(Cube::solved(), |c, _| c.then(&turns.turn[rng.below(18) as usize]));
        assert!(solver.turns_to_square(&cube.inverse()) <= length);
        assert!(solver.turns_to_square(&cube) <= length);
    }
}

#[test]
fn small_puzzles_have_every_state_and_eleven_turns() {
    let mut rng = Seeded(21);
    let puzzles = [(Small::two(&Turns::new()), 3_674_160, 4), (Small::pyraminx(), 933_120, 6), (Small::skewb(), 3_149_280, 7)];
    for (puzzle, states, nearest) in puzzles {
        assert_eq!(puzzle.parts[0].size() * puzzle.parts[1].size(), states);
        for _ in 0..200 {
            assert_eq!(puzzle.scramble(&mut rng).split(' ').count(), 11);
            let turns: Vec<usize> = (0..nearest - 1).map(|_| rng.below(puzzle.names.len() as u32) as usize).collect();
            assert!(puzzle.near_solved(puzzle.play(turns), 0));
        }
        let far = (0..500).filter(|_| !puzzle.near_solved(puzzle.random_state(&mut rng), 0)).count();
        assert!(far > 450);
    }
}

#[test]
fn square_1_scrambles_reach_the_state_that_was_drawn() {
    let mut rng = Seeded(22);
    let puzzle = Square1::new();
    assert_eq!(puzzle.shapes.len(), 3678);
    for _ in 0..500 {
        let state = puzzle.random_state(&mut rng);
        let path = puzzle.reach(&state, &mut rng);
        assert!(square1::play(&path) == state);
        assert!(!square1::write(&path).contains("/ /"));
        assert!(path.len() <= 16);
    }
    let three = Turn { top: 3, bottom: 0 };
    assert!(puzzle.near_solved(&square1::play(&[three, three, three, three, three])));
}

#[test]
fn octahedron_scrambles_reach_the_state_that_was_drawn() {
    let mut rng = Seeded(23);
    let puzzle = Octahedron::new();
    for _ in 0..60 {
        let path = puzzle.reach(&Octahedron::random_state(&mut rng));
        assert!(path.len() <= 40);
        assert!(path.windows(2).all(|two| two[0] / 2 != two[1] / 2));
    }
    assert!(puzzle.near_solved(&puzzle.play(&[4])));
    assert!(!puzzle.near_solved(&puzzle.play(&[4, 0])));
}

#[test]
fn random_turns_are_written_like_the_official_ones() {
    let mut rng = Seeded(24);
    let mut scrambler = Scrambler::new();
    for (event, length, kinds) in [("555", 60, 12), ("666", 80, 15), ("777", 100, 18)] {
        let mut seen = HashMap::new();
        for _ in 0..300 {
            let text = scrambler.scramble(event, &mut rng);
            let turns: Vec<&str> = text.split(' ').map(|t| t.trim_end_matches(['2', '\''])).collect();
            assert_eq!(turns.len(), length);
            assert!(turns.windows(2).all(|two| two[0] != two[1]));
            turns.iter().for_each(|&t| *seen.entry(t.to_string()).or_insert(0) += 1);
        }
        assert_eq!(seen.len(), kinds);
        let expected = (300 * length / kinds) as f64;
        assert!(chi_square(&seen.into_values().collect::<Vec<_>>(), expected) < 45.0);
    }
    let endings: Vec<String> = (0..600)
        .map(|_| scrambler.scramble("555bf", &mut rng))
        .map(|text| text.split(' ').filter(|t| t.starts_with('3')).collect::<Vec<_>>().join(" "))
        .collect();
    assert_eq!(endings.iter().collect::<HashSet<_>>().len(), 24);
    let clock = scrambler.scramble("clock", &mut rng);
    assert_eq!(clock.split(' ').position(|t| t == "y2"), Some(9));
    assert_eq!(clock.split(' ').count(), 15);
    let megaminx = scrambler.scramble("minx", &mut rng);
    assert_eq!(megaminx.lines().count(), 7);
    assert!(megaminx.lines().all(|line| line.ends_with(if line.contains("-- U'") { "-- U'" } else { "++ U" })));
}

#[test]
fn hard_square_1_states_do_not_stall() {
    let mut scrambler = Scrambler::new();
    scrambler.scramble("sq1", &mut Seeded(1));
    let clock = Instant::now();
    for hard in [3_476, 25_151, 33_650] {
        scrambler.scramble("sq1", &mut Seeded(hard * 1_000_003));
    }
    assert!(cfg!(debug_assertions) || clock.elapsed().as_millis() < 1_000);
}
