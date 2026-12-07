"""Synthesise the site's sounds as real audio files (so phones play them like music).

- assets/audio/music-box.mp3  music-box "Happy Birthday" (public-domain melody) with
                              waltz accompaniment and a soft room reverb, loops seamlessly
- assets/audio/chime.mp3      little bell arpeggio for blowing out the candles
- assets/audio/pop.mp3        balloon pop

Usage:  python tools/make_audio.py   (needs numpy and ffmpeg with libmp3lame)
"""
from __future__ import annotations

import os
import subprocess
import tempfile
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "audio")
SR = 44100
RNG = np.random.default_rng(11)

NOTES = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def freq(name: str) -> float:
    """'C5', 'Bb3', 'F#4' -> Hz"""
    letter, rest = name[0], name[1:]
    semis = NOTES[letter]
    if rest.startswith("#"):
        semis, rest = semis + 1, rest[1:]
    elif rest.startswith("b"):
        semis, rest = semis - 1, rest[1:]
    midi = 12 * (int(rest) + 1) + semis
    return 440.0 * 2 ** ((midi - 69) / 12)


def tine(f: float, dur: float, vol: float, bright: float = 1.0) -> np.ndarray:
    """Music-box tine: a few partials, quick attack, higher partials die away faster."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    partials = [(1.0, 1.0, 1.0), (2.0, 0.38 * bright, 0.55), (3.0, 0.14 * bright, 0.35),
                (4.16, 0.07 * bright, 0.25), (5.43, 0.035 * bright, 0.18)]
    out = np.zeros(n)
    for mult, amp, decay in partials:
        if f * mult > SR / 2.2:
            continue
        tau = 1.05 * decay * (523.0 / f) ** 0.25
        out += amp * np.sin(2 * np.pi * f * mult * t + RNG.uniform(0, 6.28)) * np.exp(-t / tau)
    attack = np.minimum(1.0, t / 0.003)
    return vol * out * attack


def soft(f: float, dur: float, vol: float) -> np.ndarray:
    """Warm, rounder tone for the accompaniment (audible on phone speakers via the 2nd/3rd harmonic)."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    out = (np.sin(2 * np.pi * f * t) + 0.45 * np.sin(2 * np.pi * 2 * f * t) + 0.18 * np.sin(2 * np.pi * 3 * f * t))
    env = np.minimum(1.0, t / 0.012) * np.exp(-t / 0.9)
    return vol * out * env


def place(buf: np.ndarray, sig: np.ndarray, at: float, pan: float = 0.0, wrap: bool = True) -> None:
    start = int(at * SR)
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    idx = (np.arange(len(sig)) + start)
    if wrap:
        idx %= buf.shape[0]
    else:
        keep = idx < buf.shape[0]
        idx, sig = idx[keep], sig[keep]
    np.add.at(buf[:, 0], idx, sig * l * 1.41)
    np.add.at(buf[:, 1], idx, sig * r * 1.41)


def reverb(dry: np.ndarray, seconds: float = 2.0, wet: float = 0.24, circular: bool = True) -> np.ndarray:
    n = int(SR * seconds)
    t = np.arange(n) / SR
    out = np.zeros_like(dry)
    for ch in range(2):
        ir = RNG.standard_normal(n) * np.exp(-t / (seconds / 5.5))
        ir = np.convolve(ir, np.ones(24) / 24, mode="same")  # darken the tail
        ir[: int(0.012 * SR)] = 0  # pre-delay
        ir /= np.sqrt(np.sum(ir ** 2))
        if circular:  # wrap the tail around so the loop point is seamless
            size = dry.shape[0]
            irp = np.zeros(size)
            irp[: min(n, size)] = ir[: min(n, size)]
            out[:, ch] = np.real(np.fft.ifft(np.fft.fft(dry[:, ch]) * np.fft.fft(irp)))
        else:
            size = dry.shape[0] + n
            out_full = np.real(np.fft.ifft(np.fft.fft(dry[:, ch], size) * np.fft.fft(ir, size)))
            out[:, ch] = out_full[: dry.shape[0]]
    return dry * (1 - wet * 0.5) + out * wet * 2.2


def highpass(buf: np.ndarray, fc: float = 110.0) -> np.ndarray:
    """Gentle 2nd-order high-pass in the frequency domain (circular, so loops stay seamless).
    Phone speakers can't play the deep bass anyway; removing it leaves more headroom for the tune."""
    f = np.fft.rfftfreq(buf.shape[0], 1 / SR)
    h = 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** 4)
    return np.stack([np.fft.irfft(np.fft.rfft(buf[:, c]) * h, n=buf.shape[0]) for c in range(2)], axis=1)


def music_box() -> np.ndarray:
    beat = 0.5
    # (note, beats) — pickup on beat 3 of the intro bar
    melody = [
        ("G4", .75), ("G4", .25), ("A4", 1), ("G4", 1), ("C5", 1), ("B4", 2),
        ("G4", .75), ("G4", .25), ("A4", 1), ("G4", 1), ("D5", 1), ("C5", 2),
        ("G4", .75), ("G4", .25), ("G5", 1), ("E5", 1), ("C5", 1), ("B4", 1), ("A4", 1),
        ("F5", .75), ("F5", .25), ("E5", 1), ("C5", 1), ("D5", 1), ("C5", 3),
    ]
    # one chord per bar (bar 0 = intro), bass on 1, chord tones on 2 and 3
    chords = [
        ("C3", ["E4", "G4"]), ("C3", ["E4", "G4"]), ("G2", ["F4", "B4"]), ("G2", ["F4", "B4"]),
        ("C3", ["E4", "G4"]), ("C3", ["E4", "Bb4"]), ("F2", ["F4", "A4"]), ("C3", ["E4", "G4"]),
        ("C3", ["E4", "G4"]), ("C3", ["E4", "G4"]),
    ]
    bars = len(chords)  # intro + 8 bars + 1 breathing bar
    loop_len = bars * 3 * beat
    passes = 2
    buf = np.zeros((int(SR * loop_len * passes), 2))

    for p in range(passes):
        base = p * loop_len
        t = base + 2 * beat  # pickup starts on beat 3 of the intro bar
        for i, (n, b) in enumerate(melody):
            f = freq(n)
            vol = 0.38 if b < 0.5 else 0.46
            place(buf, tine(f, max(1.6, b * beat * 3), vol), t + RNG.uniform(0, 0.006), pan=-0.05)
            if p == 1:  # second time round: sparkle an octave above
                place(buf, tine(f * 2, 1.2, 0.11, bright=0.6), t + 0.004, pan=0.25)
            t += b * beat
        for bar, (bass, tones) in enumerate(chords):
            bt = base + bar * 3 * beat
            last = bar == bars - 1
            place(buf, soft(freq(bass), 1.8, 0.16 if not last else 0.11), bt, pan=-0.2)
            for k in (1, 2):
                for j, tone in enumerate(tones):
                    v = 0.075 if not last else 0.05
                    place(buf, tine(freq(tone), 1.2, v, bright=0.5), bt + k * beat + j * 0.012, pan=0.3 if j else -0.3)
        # a little celesta flourish in the breathing bar
        flourish = ["C6", "G5", "E5", "C5"] if p == 0 else ["E5", "G5", "C6", "E6"]
        for j, n in enumerate(flourish):
            place(buf, tine(freq(n), 1.4, 0.09, bright=0.5), base + (bars - 1) * 3 * beat + 0.75 + j * 0.18, pan=0.35)

    buf = reverb(buf, 2.2, 0.26, circular=True)
    return highpass(buf, 110.0)


def chime() -> np.ndarray:
    buf = np.zeros((int(SR * 2.6), 2))
    for j, n in enumerate(["C5", "E5", "G5", "C6", "E6"]):
        place(buf, tine(freq(n), 2.2, 0.32, bright=0.9), 0.02 + j * 0.09, pan=-0.4 + j * 0.2, wrap=False)
    return reverb(buf, 1.6, 0.22, circular=False)


def pop() -> np.ndarray:
    n = int(SR * 0.32)
    t = np.arange(n) / SR
    noise = RNG.standard_normal(n)
    # crack: bright noise burst; body: low thump sliding down
    crack = np.convolve(noise, np.ones(3) / 3, mode="same") * np.exp(-t / 0.018)
    body = np.sin(2 * np.pi * (180 * np.exp(-t / 0.05)) * t) * np.exp(-t / 0.06)
    air = np.convolve(noise, np.ones(40) / 40, mode="same") * np.exp(-t / 0.09) * 2.5
    sig = 0.9 * crack + 0.6 * body + 0.35 * air
    buf = np.stack([sig, sig * 0.96], axis=1)
    return buf


def write_mp3(name: str, buf: np.ndarray, peak: float = 0.89, bitrate: str = "128k", drive: float = 0.0) -> None:
    buf = buf / (np.max(np.abs(buf)) + 1e-9)
    if drive:  # soft limiter: lifts the quiet parts so it carries on small phone speakers
        buf = np.tanh(drive * buf) / np.tanh(drive)
    buf = buf * peak
    pcm = (np.clip(buf, -1, 1) * 32767).astype("<i2")
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, "x.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        out = os.path.join(OUT, name)
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-codec:a", "libmp3lame",
                        "-b:a", bitrate, "-map_metadata", "-1", out], check=True)
    print(f"{name:16s} {len(buf) / SR:5.1f}s  {os.path.getsize(out) / 1024:6.0f} KB")


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    write_mp3("music-box.mp3", music_box(), bitrate="128k", drive=1.7)
    write_mp3("chime.mp3", chime(), bitrate="96k")
    write_mp3("pop.mp3", pop(), peak=0.8, bitrate="96k")


if __name__ == "__main__":
    main()
