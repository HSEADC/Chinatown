"""Pack the independently rendered poses as 10 fps WebM and MP4 loops."""

import argparse
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
import json
from math import atan2, degrees, tau
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw

from render import CENTER, FIGURES, FRAME_COUNT, FRAME_SCALE, pose_at, rotate, step_phase

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parents[3]
FPS = 10
ASSET_PREFIX = "picker-circle-v2"
KEYS = range(0, FRAME_COUNT, 10)


def run(*arguments):
    subprocess.run(arguments, check=True)


def asset_info(path, source):
    with Image.open(path) as image:
        width, height = image.size
    return dict(file=str(path.relative_to(source)), width=width, height=height,
                bytes=path.stat().st_size, sha256=sha256(path.read_bytes()).hexdigest())


def make_contact_sheet(frames, output):
    sheet = Image.new("RGB", (1080, 752), "white")
    captions = ImageDraw.Draw(sheet)
    for position, index in enumerate(KEYS):
        with Image.open(frames[index]) as image:
            preview = image.resize((344, 344), Image.Resampling.LANCZOS)
        x, y = position % 3 * 360 + 8, position // 3 * 376
        sheet.paste(preview, (x, y))
        captions.text((x + 8, y + 348), f"{index:03d}   {index / FPS:.1f} s   {360 * index / FRAME_COUNT:.0f}°", fill="#0B0A17")
    sheet.save(output / "contact-sheet.jpg", quality=93, subsampling=0)


def choreography(frame):
    turn, joints, poses = pose_at(frame)

    def canvas_point(point):
        return [round(float(value), 4) for value in (rotate(point - CENTER, turn) * FRAME_SCALE / 1254 + .5)]

    cast = []
    for figure, name, (_, paths, hand_joints, _) in zip(FIGURES, ["А", "Б", "В", "Г", "Д"], poses):
        body = paths[0]
        head, hips = paths[1][0, :2], body[-1, :2]
        dx, dy = rotate(head - hips, turn)
        cast.append(dict(figure=name, hips=canvas_point(hips), tiltDegrees=round(degrees(atan2(dx, -dy)), 2),
                         stepPhase=round(step_phase(figure, turn) % tau / tau, 4),
                         contacts=[dict(joint=joint, xy=canvas_point(joints[joint])) for joint in hand_joints]))
    return dict(frame=frame, time=frame / FPS, rotationDegrees=round(degrees(turn)), cast=cast)


def encode(frames, output, size, extension):
    target = output / f"{ASSET_PREFIX}-loop-{size}.{extension}"
    color = ("-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv")
    filter_graph = f"scale={size}:{size}:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709"
    if extension == "webm":
        codec = ("-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "28", "-row-mt", "1",
                 "-deadline", "good", "-cpu-used", "3")
    else:
        codec = ("-c:v", "libx264", "-preset", "slow", "-crf", "21", "-bf", "0", "-movflags", "+faststart")
    run("ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-framerate", str(FPS),
        "-start_number", "0", "-i", str(frames / "%03d.png"), "-frames:v", str(FRAME_COUNT),
        "-an", "-vf", filter_graph, "-pix_fmt", "yuv420p", "-g", str(FRAME_COUNT), *color, *codec, str(target))
    return dict(file=str(target.relative_to(PROJECT)), width=size, height=size, bytes=target.stat().st_size)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=PROJECT / "deliverables/home-picker-motion-v2")
    args = parser.parse_args()
    source = args.source.resolve()
    frames = source / "frames"
    web = PROJECT / "public/assets/home"
    paths = [frames / f"{index:03d}.png" for index in range(FRAME_COUNT)]
    if not all(path.is_file() for path in paths):
        parser.error(f"Expected {FRAME_COUNT} numbered PNGs in {frames}")
    make_contact_sheet(paths, source)
    timeline = {"origin": "upper-left", "coordinates": "normalized to the square, x right, y down",
                "tilt": "clockwise degrees from up", "keyPoses": [choreography(index) for index in KEYS]}
    (source / "choreography.json").write_text(json.dumps(timeline, ensure_ascii=False, indent=2) + "\n")

    exports = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for size in (640, 960):
            for format_name in ("webm", "mp4"):
                exports.append(pool.submit(encode, frames, web, size, format_name))
        videos = [job.result() for job in exports]

    posters = []
    for size, quality in [(640, 82), (960, 79)]:
        path = web / f"{ASSET_PREFIX}-poster-{size}.webp"
        run(sys.executable, str(PROJECT / "scripts/export-clay-web.py"), str(paths[0]), str(path),
            "--width", str(size), "--quality", str(quality))
        posters.append(asset_info(path, PROJECT))

    manifest = {
        "reference": str((HERE / "detailed-reference.png").relative_to(PROJECT)),
        "referencePrompt": str((HERE / "detailed-reference-prompt.txt").relative_to(PROJECT)),
        "model": str((HERE / "render.py").relative_to(PROJECT)),
        "fps": FPS,
        "duration": FRAME_COUNT / FPS,
        "keyPoses": list(KEYS),
        "frames": [dict(index=index, time=index / FPS, duration=1 / FPS, **asset_info(path, source))
                   for index, path in enumerate(paths)],
        "web": [*posters, *videos],
    }
    (source / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    for asset in manifest["web"]:
        print(f'{asset["file"]}: {asset["bytes"]} B')


if __name__ == "__main__":
    main()
