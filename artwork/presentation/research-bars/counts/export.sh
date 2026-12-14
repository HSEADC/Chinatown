#!/bin/sh
# Экспорт из исходника ImageGen. Один ответ соответствует 52 пикселям.
set -eu
cd "$(dirname "$0")"
out=../../../../deliverables/presentation/research-bars/counts
mkdir -p "$out/columns"

column() {
  count=$1
  crop=$2
  width=$3
  height=$((52 * count))
  ffmpeg -n -loglevel error -nostdin -i counts.png \
    -vf "format=rgba,crop=$crop,scale=$width:$((height + 20)):flags=lanczos+accurate_rnd,pad=560:$((height + 36)):(ow-iw)/2:8:color=black@0,setsar=1" \
    -frames:v 1 -pix_fmt rgba -compression_level 7 "$out/columns/$count-of-23.png"
}
column 13 540:721:13:201 530
column 15 540:810:577:112 526
column 17 540:917:1141:5 530

ffmpeg -n -loglevel error -nostdin -i "$out/columns/13-of-23.png" \
  -i "$out/columns/15-of-23.png" -i "$out/columns/17-of-23.png" \
  -filter_complex "[0:v]pad=560:920:0:oh-ih:color=black@0[a];[1:v]pad=560:920:0:oh-ih:color=black@0[b];[a][b][2:v]hstack=inputs=3" \
  -frames:v 1 -pix_fmt rgba -compression_level 7 "$out/bars-13-15-17-of-23.png"
