pub mod cube;
pub mod cube4;
pub mod near;
pub mod octahedron;
pub mod random;
pub mod scramble;
pub mod small;
pub mod square1;
pub mod tables;
pub mod three;
pub mod walk;

pub const EVENTS: [&str; 16] = [
    "333", "222", "444", "555", "666", "777", "333bf", "333oh", "clock", "minx", "pyram", "skewb", "sq1", "444bf", "555bf",
    "fto",
];

#[cfg(target_arch = "wasm32")]
mod browser {
    use std::cell::RefCell;

    use crate::EVENTS;
    use crate::random::Random;
    use crate::scramble::Scrambler;

    #[link(wasm_import_module = "browser")]
    unsafe extern "C" {
        fn random() -> u32;
    }

    struct Browser;

    impl Random for Browser {
        fn next(&mut self) -> u32 {
            unsafe { random() }
        }
    }

    thread_local! {
        static SCRAMBLER: RefCell<Option<Scrambler>> = const { RefCell::new(None) };
        static TEXT: RefCell<String> = const { RefCell::new(String::new()) };
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn scramble(event: usize) -> usize {
        let text = SCRAMBLER.with_borrow_mut(|s| s.get_or_insert_with(Scrambler::new).scramble(EVENTS[event], &mut Browser));
        TEXT.with_borrow_mut(|t| {
            *t = text;
            t.len()
        })
    }

    #[unsafe(no_mangle)]
    pub extern "C" fn text() -> *const u8 {
        TEXT.with_borrow(|t| t.as_ptr())
    }
}
