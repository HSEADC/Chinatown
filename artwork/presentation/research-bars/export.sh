#!/bin/sh
# Сборка PNG из созданных в ImageGen столбцов с прозрачным фоном.
set -eu
cd "$(dirname "$0")"
out=../../../deliverables/presentation/research-bars
mkdir -p "$out/columns"

# 12 пикселей на процент. Центрируем столбцы на одинаковых по ширине холстах.
# Сверху и снизу по 16 пикселей под неровную кромку и тень.
column() {
  value=$1
  source=$2
  crop=$3
  width=$4
  height=$((12 * value))
  ffmpeg -n -loglevel error -nostdin -i "$source" \
    -vf "format=rgba,crop=$crop,scale=$width:$((height + 20)):flags=lanczos+accurate_rnd,pad=560:$((height + 32)):(ow-iw)/2:6:color=black@0,setsar=1" \
    -frames:v 1 -pix_fmt rgba -compression_level 7 "$out/columns/$value.png"
}

column 58 bars-58-65-74.png 512:705:59:220 520
column 61 bars-61-65-74.png 514:744:57:180 518
column 65 bars-58-65-74.png 504:788:577:137 528
column 74 bars-58-65-74.png 512:887:1090:38 518

for value in 58 61
do
  ffmpeg -n -loglevel error -nostdin -i "$out/columns/$value.png" \
    -i "$out/columns/65.png" -i "$out/columns/74.png" \
    -filter_complex "[0:v]pad=560:920:0:oh-ih:color=black@0[a];[1:v]pad=560:920:0:oh-ih:color=black@0[b];[a][b][2:v]hstack=inputs=3" \
    -frames:v 1 -pix_fmt rgba -compression_level 7 "$out/bars-$value-65-74.png"
done
