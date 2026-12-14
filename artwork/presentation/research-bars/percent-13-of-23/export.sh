#!/bin/sh
set -eu
cd "$(dirname "$0")"
out=../../../../deliverables/presentation/research-bars/percent-13-of-23
mkdir -p "$out/columns" "$out/columns-with-counts"

# Сохраняем исходную шкалу по 12 пикселей на процентный пункт.
column() {
  source=$1
  crop=$2
  width=$3
  height=$(($4 * 12))
  ffmpeg -n -loglevel error -nostdin -i "$source" \
    -vf "format=rgba,crop=$crop,scale=$width:$((height + 20)):flags=lanczos+accurate_rnd,pad=560:$((height + 32)):(ow-iw)/2:6:color=black@0,setsar=1" \
    -frames:v 1 -pix_fmt rgba -compression_level 7 "$out/$5/$4.png"
}

column percent.png 540:721:13:200 534 57 columns
cp -n "$out/../columns/65.png" "$out/../columns/74.png" "$out/columns/"
column percent-counts.png 540:726:12:197 532 57 columns-with-counts
column percent-counts.png 540:810:578:113 528 65 columns-with-counts
column percent-counts.png 540:920:1141:4 528 74 columns-with-counts

for suffix in '' '-with-counts'
do
  d="$out/columns$suffix"
  ffmpeg -n -loglevel error -nostdin -i "$d/57.png" -i "$d/65.png" -i "$d/74.png" \
    -filter_complex "[0:v]pad=560:920:0:oh-ih:color=black@0[a];[1:v]pad=560:920:0:oh-ih:color=black@0[b];[a][b][2:v]hstack=inputs=3" \
    -frames:v 1 -pix_fmt rgba -compression_level 7 "$out/bars-57-65-74$suffix.png"
done
