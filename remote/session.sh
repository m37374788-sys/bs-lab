#!/bin/bash
# Starts a phone session and prints the address to connect to.
#   ./session.sh [minutes] [slot] [game 0|1]
set -e
MIN=${1:-60}
SLOT=${2:-1}
GAME=${3:-1}
case $SLOT in
    1) PUB=42118 ;;
    2) PUB=56164 ;;
    *) echo "slot must be 1 or 2"; exit 1 ;;
esac
cd "$(dirname "$0")"
gh workflow run phone.yml -f slot="$SLOT" -f minutes="$MIN" -f game="$GAME" >/dev/null
sleep 6
RID=$(gh run list --workflow=phone.yml --limit 1 --json databaseId -q '.[0].databaseId')
echo "run: $RID"
echo "адрес: weak-elm.boxd.sh:$PUB  (слот $SLOT, $MIN мин, игра=$GAME)"
echo "статус: gh run view $RID"
echo "клиент: /home/boxd/srv/bsremote-arm64-v8a.apk (или -armeabi-v7a.apk)"
