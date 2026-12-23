import numpy as np, subprocess

fs = 24000
for k, roots in enumerate([[50, 46, 53, 48], [45, 41, 38, 40], [43, 50, 46, 41]]):
    step = [0.48, 0.72, 0.56][k]
    out = np.zeros(int(round(64 * step * fs)))

    def voice(midi, start, dur, plucked, vol):
        f = 440 * 2 ** ((midi - 69) / 12)
        t = np.arange(int(dur * fs)) / fs
        envelope = (
            (1 - np.exp(-t * (165 if plucked else 1.7)))
            * np.exp(-t * (2 if plucked else 0.17))
            * np.minimum(1, (dur - t) * 2)
        )
        sig = np.zeros(len(t))
        for j, v in enumerate([1, 0.38, 0.18, 0.06, 0.04] if plucked else [1, 0.27, 0.13, 0.05]):
            sig += (
                v
                * np.sin(2 * np.pi * (j + 1) * f * t + 0.15 * np.sin(15 * t))
                * np.exp(-j * t * (1.25 if plucked else 0.27))
            )
        for delay, g in [(0, 1), (0.24, 0.22), (0.53, 0.13), (0.99, 0.09)]:
            idx = (int((start + delay) * fs) + np.arange(len(t))) % len(out)
            out[idx] += sig * vol * envelope * g

    for bar, base in enumerate(roots * 2):
        scale = [0, 7, 12, 15 if bar % 4 == 0 or k == 1 else 16, 19, 24]
        voice(base - 12, step * 8 * bar, step * 12, False, 0.38)
        voice(base + 7, step * 8 * bar, step * 11, False, 0.21)
        for i, j in enumerate(
            [[0, 1, 2, 3, 4, 2, 3, 1], [0, 2, 1, 3, 4, 3, 1, 2], [0, 2, 4, 3, 5, 4, 3, 1]][k]
        ):
            if k == 1 and i % 2:
                continue
            voice(base + scale[j], step * (8 * bar + i), step * 6, True, 0.5 if i % 4 else 0.72)
            if i % 4 == 0:
                voice(base + scale[4 + (bar % 2)], step * (8 * bar + i), step * 7, False, 0.14)
    out = out * 0.65 / max(abs(out))
    subprocess.run(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "f32le",
            "-ar",
            str(fs),
            "-ac",
            "1",
            "-i",
            "-",
            "-c:a",
            "libvorbis",
            "-q:a",
            "2",
            f"studio/assets/music{k}.ogg",
        ],
        input=out.astype("float32").tobytes(),
        check=True,
    )
