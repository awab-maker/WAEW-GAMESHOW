#!/bin/bash
cd "$(dirname "$0")/../.."
L=tools/img/.cache
P="python3 -u tools/img/people.py"
python3 -u tools/img/clubs.py tools/img/lists/clubs.txt > $L/clubs.log 2>&1
$P tools/img/lists/footballers.txt footballers footballer > $L/footballers.log 2>&1
$P tools/img/lists/celebs.txt celebs > $L/celebs.log 2>&1
$P tools/img/lists/food.txt food > $L/food.log 2>&1
$P tools/img/lists/landmarks.txt landmarks > $L/landmarks.log 2>&1
$P tools/img/lists/arabStars.txt arabStars > $L/arabStars.log 2>&1
echo ALL > $L/done.txt
