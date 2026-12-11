#!/bin/bash
cd "$(dirname "$0")/../.."
L=tools/img/.cache
while pgrep -f run_all.sh >/dev/null; do sleep 20; done
python3 -u tools/img/people.py tools/img/lists/food.txt food > $L/food.log 2>&1
python3 -u tools/img/people.py tools/img/lists/landmarks.txt landmarks > $L/landmarks.log 2>&1
echo MOREDONE >> $L/food.log
