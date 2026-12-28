let context: AudioContext | null = null;

export function allowSound() {
    context ??= new AudioContext();
    context.resume().catch(() => {});
}

export function restSound() {
    context?.suspend().catch(() => {});
}

function note(frequency: number, at: number, length: number, volume: number, type: OscillatorType = "sine") {
    if (!context || context.state !== "running") return;
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
}

export function playRight() {
    note(880, 0, 0.09, 0.12);
}

export function playWrong() {
    note(262, 0, 0.2, 0.3, "triangle");
    note(196, 0.16, 0.34, 0.3, "triangle");
}

export function playFinished() {
    [523, 659, 784, 1047].forEach((frequency, i) => note(frequency, i * 0.09, 0.35, 0.18));
}
