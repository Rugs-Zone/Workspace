#!/bin/bash
# runs every server/test-*.mjs, one line each: name PASS/FAIL exit
out=$1; : > $out
for f in server/test-*.mjs; do
  timeout 180 node $f > .tmp/_t.out 2>&1; c=$?
  echo "$(basename $f) $c $(grep -a -E '^[0-9]+ PASS' .tmp/_t.out | tail -1)" >> $out
done
echo FINISHED >> $out
