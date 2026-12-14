"""Render individual clay-relief poses and keep the light fixed over the paper."""

import argparse
from concurrent.futures import ProcessPoolExecutor
from math import cos, sin, tau
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.ndimage import gaussian_filter, map_coordinates, shift

HERE = Path(__file__).resolve().parent
CENTER = np.array([627, 627], dtype=np.float32)
FRAME_COUNT = 60

# Each figure has its own head, neck-to-hips profile, and four limb paths.
# Measurements use the 1254 px detailed design reference as a drawing surface.
FIGURES = [
    dict(color=(240, 113, 127), phase=0.25, cadence=7,
         head=(614, 60, 39),
         body=[(614, 95, 17), (611, 140, 46), (608, 172, 44), (608, 205, 34), (618, 233, 44)],
         arms=[[(574, 129, 25), (450, 155, 20), (396, 198, 17)],
               [(650, 132, 25), (756, 180, 22), (831, 225, 18)]],
         legs=[[(593, 227, 29), (468, 243, 26), (507, 307, 17), (450, 339, 16)],
               [(638, 233, 29), (688, 304, 25), (764, 263, 16), (790, 303, 14)]]),
    dict(color=(64, 174, 160), phase=1.6, cadence=7,
         head=(935, 386, 39),
         body=[(970, 406, 17), (1011, 441, 43), (1049, 475, 45), (1069, 518, 34), (1060, 566, 43)],
         arms=[[(1023, 417, 25), (1035, 347, 21), (972, 316, 17)],
               [(996, 455, 23), (954, 548, 20), (968, 667, 18), (990, 759, 16)]],
         legs=[[(1042, 559, 30), (1048, 641, 24), (1110, 696, 18), (1082, 743, 14)],
               [(1085, 565, 29), (1175, 590, 25), (1208, 645, 17), (1235, 612, 15)]]),
    dict(color=(244, 179, 28), phase=3.0, cadence=6,
         head=(753, 912, 38),
         body=[(791, 927, 17), (839, 950, 42), (879, 975, 43), (913, 1003, 33), (951, 1038, 43)],
         arms=[[(861, 926, 25), (936, 903, 20), (979, 871, 17)],
               [(827, 969, 25), (740, 1022, 21), (672, 1064, 17)]],
         legs=[[(935, 1033, 29), (805, 1080, 25), (817, 1155, 17), (763, 1177, 15)],
               [(966, 1050, 28), (949, 1131, 24), (1040, 1167, 17), (1006, 1192, 14)]]),
    dict(color=(171, 151, 184), phase=4.3, cadence=7,
         head=(365, 835, 38),
         body=[(340, 867, 17), (306, 904, 41), (281, 947, 42), (267, 983, 32), (265, 1025, 44)],
         arms=[[(324, 922, 24), (431, 974, 21), (529, 1047, 17)],
               [(282, 895, 24), (207, 880, 20), (211, 843, 16)]],
         legs=[[(243, 1021, 29), (177, 1100, 25), (127, 1182, 17), (187, 1200, 15)],
               [(284, 1041, 30), (399, 1065, 25), (371, 1146, 17), (424, 1146, 15)]]),
    dict(color=(129, 173, 60), phase=5.1, cadence=6,
         head=(263, 387, 39),
         body=[(231, 412, 17), (195, 449, 41), (166, 478, 41), (153, 511, 32), (157, 549, 42)],
         arms=[[(159, 445, 25), (68, 549, 21), (91, 650, 19), (169, 749, 17)],
               [(179, 427, 25), (212, 344, 20), (282, 309, 17)]],
         legs=[[(137, 548, 28), (155, 633, 24), (192, 683, 17), (228, 709, 14)],
               [(177, 544, 28), (283, 536, 25), (262, 608, 17), (318, 631, 15)]]),
]

# Shared contacts, clockwise, from coral–teal through green–coral.
JOINTS = np.array([(901, 287), (996, 815), (594, 1071), (213, 793), (344, 285)], dtype=np.float32)
WIDTHS = (17, 16, 17, 17, 17)
FRAME_SCALE = 0.824
# The same irregular surface follows each figure through the turn.
CLAY_MARKS = gaussian_filter(np.random.default_rng(42).standard_normal((176, 176)).astype(np.float32), 1.2)


def rotate(points, angle):
    matrix = np.array([[cos(angle), -sin(angle)], [sin(angle), cos(angle)]], dtype=np.float32)
    return points @ matrix.T


def unit(vector):
    return vector / np.linalg.norm(vector)


def leave_paper_at_the_edge(path):
    relative = path[:, :2] - CENTER
    radius = np.linalg.norm(relative, axis=1)
    reach = np.maximum(0, radius + path[:, 2] - 678)
    path[:, :2] -= relative * (reach / radius)[:, None]
    return path


def step_phase(figure, turn):
    return figure["phase"] + figure["cadence"] * turn


def pose_at(frame):
    turn = tau * frame / FRAME_COUNT
    wave = np.arange(5) * tau / 5 + turn * 2
    joints = JOINTS + (5 * np.sin(wave))[:, None] * (JOINTS - CENTER) / 420
    poses = []

    for index, figure in enumerate(FIGURES):
        body = np.asarray(figure["body"], dtype=np.float32)
        hips = body[-1, :2].copy()
        radial = unit(hips - CENTER)
        tangent = np.array([-radial[1], radial[0]], dtype=np.float32)
        phase = step_phase(figure, turn)
        travel = 10 * sin(phase) * tangent + 8 * sin(2 * phase) * radial
        lean = .085 * sin(phase + .3)

        def articulate(points):
            return hips + rotate(points - hips, lean) + travel

        crown = np.asarray(figure["head"], dtype=np.float32)
        chin = crown.copy()
        chin[:2] += 6 * unit(body[0, :2] - crown[:2])
        chin[2] -= 2
        head = np.array([crown, chin])
        head[:, :2] = articulate(head[:, :2])
        body[:, :2] = articulate(body[:, :2])
        arm_joints = ((index - 1) % len(FIGURES), index)
        arms = []
        for hand, (steps, joint) in enumerate(zip(figure["arms"], arm_joints)):
            palm = joints[joint]
            wrist = palm + 24 * unit(np.asarray(steps[-1][:2]) - palm)
            path = np.array([*steps, (*wrist, WIDTHS[joint] - 3.5), (*palm, WIDTHS[joint])], dtype=np.float32)
            path[0, :2] = articulate(path[0, :2])
            path[1, :2] += .32 * travel + (7 * cos(phase + hand * 2 - .3)) * radial
            arms.append(path)

        legs = []
        for side, steps in enumerate(figure["legs"]):
            path = np.array(steps, dtype=np.float32)
            direction = 1 if side == 0 else -1
            gait = direction * sin(phase)
            flex = direction * cos(phase)
            path[:, :2] += travel
            path[1:, :2] += np.array([11, 19, 26])[:, None] * gait * tangent
            path[1:, :2] += np.array([9, 14, 19])[:, None] * flex * radial
            # The knee and toe flex by different amounts. Preserve the leg gap.
            path[1:3, :2] = path[0, :2] + rotate(path[1:3, :2] - path[0, :2], gait * .13)
            legs.append(leave_paper_at_the_edge(path))

        poses.append((figure["color"], [body, head, *arms, *legs], arm_joints, arms))

    # All bodies share the world coordinates at the ten hand ends.
    return turn, joints, poses


def smooth_peak(first, second, width):
    overlap = np.maximum(0, width - np.abs(first - second)) / width
    return np.maximum(first, second) + overlap * overlap * width * .25


def add_path(path, distance, level, xs, ys, depth, scale):
    knots = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path[:, :2], axis=0), axis=1))]
    samples = np.linspace(0, knots[-1], int(knots[-1] // 10) + 2)
    centerline = CubicSpline(knots, path[:, :2], bc_type="natural")(samples)
    radius = PchipInterpolator(knots, path[:, 2])(samples)
    tube = np.column_stack((centerline, radius))
    field = np.full_like(distance, -40)
    volume = np.zeros_like(level)

    for start, end in zip(tube[:-1], tube[1:]):
        reach = max(start[2], end[2]) + 13
        col0 = np.searchsorted(xs, min(start[0], end[0]) - reach)
        col1 = np.searchsorted(xs, max(start[0], end[0]) + reach)
        row0 = np.searchsorted(ys, min(start[1], end[1]) - reach)
        row1 = np.searchsorted(ys, max(start[1], end[1]) + reach)
        region = np.s_[row0:row1, col0:col1]
        x = xs[None, col0:col1] - start[0]
        y = ys[row0:row1, None] - start[1]
        step = end - start
        slope = step[0] ** 2 + step[1] ** 2 - step[2] ** 2
        t = np.clip((x * step[0] + y * step[1] + start[2] * step[2]) / max(slope, 1), 0, 1)
        radius = start[2] + t * step[2]
        radial = np.hypot(x - t * step[0], y - t * step[1])
        np.maximum(field[region], radius - radial, out=field[region])
        # Each strand has a rounded cross section with a flat back to the paper.
        height = np.sqrt(np.maximum(0, radius ** 2 - radial ** 2)) * depth
        np.maximum(volume[region], height, out=volume[region])

    distance[:] = smooth_peak(distance, field, 8 * scale)
    level[:] = smooth_peak(level, volume, 20 * scale)


def paint_pose(index, size, target):
    turn, joints, figures = pose_at(index)
    scale = FRAME_SCALE * size / 1254
    origin = np.array([size / 2, size / 2], dtype=np.float32)
    fields = np.zeros((size, size), dtype=np.float32)
    scene = np.zeros((size, size, 3), dtype=np.float32)
    coverage = np.zeros((size, size), dtype=np.float32)
    occupied = []

    def transform(points):
        return rotate(points - CENTER, turn) * scale + origin

    for _, _, hand_joints, arms in figures:
        occupied.append({joint: path[-2, :2] for joint, path in zip(hand_joints, arms)})

    for order, (pigment, paths, hand_joints, arms) in enumerate(figures):
        mapped = [np.column_stack((transform(path[:, :2]), path[:, 2] * scale)) for path in paths]
        combined = np.concatenate(mapped)
        bounds = np.r_[np.min(combined[:, :2] - combined[:, 2, None], axis=0) - 25,
                       np.max(combined[:, :2] + combined[:, 2, None], axis=0) + 25]
        x0, y0, x1, y1 = np.clip(bounds, 0, size).astype(int)
        area = np.s_[y0:y1, x0:x1]
        xs, ys = np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32)
        distance = np.full((len(ys), len(xs)), -40, dtype=np.float32)
        level = np.zeros_like(distance)
        for strand, depth in zip(mapped, (.77, 1.03, .76, .76, .81, .81)):
            add_path(strand, distance, level, xs, ys, depth, scale)

        x, y = xs[None, :] - origin[0], ys[:, None] - origin[1]
        u = (cos(turn) * x + sin(turn) * y) / scale
        v = (cos(turn) * y - sin(turn) * x) / scale
        # Wide marks in the material stay attached as each pose turns.
        density = np.clip(distance + .45, 0, 1)
        width = 5 * scale
        by_mass = gaussian_filter(level * density, width) / np.maximum(gaussian_filter(density, width), .01)
        blend = np.clip(distance / (15 * scale), 0, 1) ** .65
        level += (by_mass - level) * blend

        patch = .5 + .5 * np.sin(u * .021 + v * .014 + order * 1.3)
        bump = .87 * np.sin(u * .101 + np.sin(v * .045) * 2.2)
        bump += .65 * np.sin(v * .092 - np.sin(u * .025) * 4.1 + order)
        bump += .55 * np.sin(u * .032 - v * .045)
        marks = map_coordinates(CLAY_MARKS, (v / 3 + order * 17, u / 3 - order * 21), order=1, mode="reflect")
        bump += 1.35 * marks
        head_x, head_y, head_radius = paths[1][0]
        head_surface = np.hypot(u - (head_x - CENTER[0]), v - (head_y - CENTER[1]))
        sculpted_surface = .14 + .86 * np.clip((head_surface - head_radius) / 18, 0, 1)
        level += bump * (patch ** 2) * sculpted_surface * np.clip(distance / 13, 0, 1)

        for joint, arm in zip(hand_joints, arms):
            hand = joints[joint]
            other = next(neighbors[joint] for actor, neighbors in enumerate(occupied)
                         if actor != order and joint in neighbors)
            normal = unit(transform(other) - transform(arm[-2, :2]))
            hx, hy = transform(hand)
            px, py = xs[None, :] - hx, ys[:, None] - hy
            across = -px * normal[1] + py * normal[0]
            seam = px * normal[0] + py * normal[1] + 1.7 * scale * np.sin(across * .17 / scale)
            mask = (px ** 2 + py ** 2) < (31 * scale) ** 2
            # Keep the entire relief for shadows. Assign each half of a joint one pigment.
            density[mask] *= np.clip(.5 - seam[mask], 0, 1)

        dz_y, dz_x = np.gradient(level)
        norm = np.sqrt(1 + dz_x ** 2 + dz_y ** 2)
        lambert = np.maximum(0, (.79 + .61 * dz_y) / norm)
        diffuse = .59 + .47 * lambert
        material = diffuse + .023 * (patch - .5)
        specular = .09 * np.maximum(0, (.95 + .30 * dz_y) / norm) ** 9
        rgb = np.asarray(pigment) * material[:, :, None]
        rgb += (255 - rgb) * specular[:, :, None]
        scene[area] += rgb * density[:, :, None]
        coverage[area] += density
        fields[area] = np.maximum(fields[area], np.clip(distance + .45, 0, 1))

    narrow = shift(gaussian_filter(fields, 3.2 * scale), (5.0 * scale, 0), order=1)
    soft = shift(gaussian_filter(fields, 7.5 * scale), (10.3 * scale, 0), order=1)
    paper = 255 * (1 - .30 * narrow - .14 * soft)
    pixels = scene / np.maximum(coverage, 1)[:, :, None] + paper[:, :, None] * (1 - np.minimum(coverage, 1))[:, :, None]
    Image.fromarray(np.uint8(np.clip(pixels + .5, 0, 255))).save(target / f"{index:03d}.png", compress_level=3)
    return index


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--size", type=int, default=1280)
    parser.add_argument("--output", type=Path, default=HERE / "frames")
    parser.add_argument("--frames", type=int, nargs="+", default=range(FRAME_COUNT))
    parser.add_argument("--jobs", type=int, default=4)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(max_workers=args.jobs) as pool:
        for index in pool.map(paint_pose, args.frames, [args.size] * len(args.frames), [args.output] * len(args.frames)):
            print(f"{index:03d}", end=" ", flush=True)
    print()


if __name__ == "__main__":
    main()
