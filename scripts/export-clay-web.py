#!/usr/bin/env python3
"""Export an alpha WebP from a clay original photographed on white."""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps


def smoothstep(values, start, end):
    weight = np.clip((values - start) / (end - start), 0, 1)
    return weight * weight * (3 - 2 * weight)


def remove_white_matte(image, solid_mask=None):
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    lowest = rgb.min(axis=2)
    chroma = rgb.max(axis=2) - lowest
    darkness = 255 - rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)

    # Keep colored clay and deep neutrals solid. Recover light, near-neutral
    # contact shadows as translucent ink over the paper beneath them.
    color = smoothstep(chroma, 8, 25)
    dark_color = smoothstep(darkness, 44, 90) * smoothstep(chroma, 3, 11)
    solids = np.maximum(np.maximum(color, dark_color), smoothstep(darkness, 94, 135))
    minimum_alpha = (255 - lowest) / 255
    alpha = np.maximum(minimum_alpha, solids)
    shadow = (solids < 0.12) & (chroma < 10)
    alpha[shadow] = np.round(np.maximum(0, darkness[shadow] - 2) / 2) * (2 / 255)
    alpha[(darkness < 4) & (chroma < 8)] = 0
    if solid_mask is not None:
        mask_alpha = np.asarray(solid_mask, dtype=np.float32) / 255
        shadow &= mask_alpha <= alpha
        alpha = np.maximum(alpha, mask_alpha)

    # Invert the original blend over white so the edges have no white fringe.
    # Keep finer alpha steps in the shadow ramp. On the colored edge the
    # inverse blend below preserves the original tones through quantization.
    alpha[~shadow] = np.ceil(alpha[~shadow] * 51) / 51
    inverse_blend = 255 - (255 - rgb) / np.maximum(alpha[:, :, None], 1 / 255)
    inverse_blend[shadow] = 0
    rgba = np.dstack((inverse_blend, alpha * 255)).clip(0, 255).round().astype(np.uint8)
    return Image.fromarray(rgba)


def apply_silhouette(image, mask):
    """Keep the masked clay opaque and recover a neutral shadow outside it."""
    rgb = np.asarray(image.convert("RGB"), dtype=np.float32)
    clay = np.asarray(mask, dtype=np.float32) / 255
    luminance = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    shadow = np.clip((253 - luminance) / 253, 0, 1)
    shadow[shadow < 2 / 255] = 0
    alpha = clay + (1 - clay) * shadow
    # Unpremultiply the overlap of the coloured edge and its black shadow.
    color = rgb * clay[:, :, None] / np.maximum(alpha[:, :, None], 1 / 255)
    rgba = np.dstack((color, alpha * 255)).clip(0, 255).round().astype(np.uint8)
    return Image.fromarray(rgba)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--width", type=int, help="maximum output width in pixels")
    parser.add_argument("--quality", type=int, choices=range(101), metavar="0–100", default=80)
    masks = parser.add_mutually_exclusive_group()
    masks.add_argument("--solid-mask", type=Path, help="grayscale matte protecting pale clay in the original")
    masks.add_argument("--silhouette-mask", type=Path, help="full clay silhouette, white for clay and black for paper and cast shadows")
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error("keep the original and the WebP export in separate files")
    if args.output.suffix.lower() != ".webp":
        parser.error("the output must have a .webp extension")
    if args.width is not None and args.width < 1:
        parser.error("the output width must be positive")

    with Image.open(args.source) as source:
        image = ImageOps.exif_transpose(source)
        if image.convert("RGBA").getchannel("A").getextrema()[0] == 255:
            mask = None
            mask_path = args.silhouette_mask or args.solid_mask
            if mask_path:
                with Image.open(mask_path) as mask_file:
                    mask = mask_file.convert("L")
                if mask.size != image.size:
                    parser.error("the mask must have the dimensions of the source")
            image = apply_silhouette(image, mask) if args.silhouette_mask else remove_white_matte(image, mask)
        else:
            image = image.convert("RGBA")

    if args.width and args.width < image.width:
        height = round(image.height * args.width / image.width)
        image = image.resize((args.width, height), Image.Resampling.LANCZOS)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    image.save(args.output, format="WEBP", quality=args.quality, alpha_quality=100, method=6)


if __name__ == "__main__":
    main()
