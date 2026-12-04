#!/bin/bash
# Builds agent dex + two signed APKs (armeabi-v7a, arm64-v8a).
set -e

SDK=/opt/android-sdk
BT=$SDK/build-tools/34.0.0
NDK=$SDK/ndk/26.3.11579264
JAR=$SDK/platforms/android-33/android.jar
export JAVA_HOME=${JAVA_HOME:-/usr/lib/jvm/java-17-openjdk-amd64}
PATH=$JAVA_HOME/bin:$PATH
HERE=$(cd "$(dirname "$0")" && pwd)
OUT=$HERE/out
rm -rf "$OUT"; mkdir -p "$OUT"

# ---- agent dex ----------------------------------------------------------
rm -rf "$HERE/.abuild"; mkdir -p "$HERE/.abuild" "$OUT/dex"
javac -nowarn -source 8 -target 8 -classpath "$JAR" -d "$HERE/.abuild" \
    $(find "$HERE/agent" -name '*.java')
"$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT/dex" \
    $(find "$HERE/.abuild" -name '*.class')
(cd "$OUT/dex" && zip -q -X "$OUT/agent.jar" classes.dex)
mkdir -p "$HERE/agent"
cp "$OUT/agent.jar" "$HERE/agent/agent.jar"
ls -l "$HERE/agent/agent.jar"

# ---- native stub so both ABIs get a real split --------------------------
cat > "$OUT/stub.c" <<'EOF'
int bsremote_abi(void) { return 1; }
EOF
mkdir -p "$OUT/lib"
for abi in armeabi-v7a arm64-v8a; do
    case $abi in
        armeabi-v7a) T=armv7a-linux-androideabi26-clang ;;
        arm64-v8a)   T=aarch64-linux-android26-clang ;;
    esac
    mkdir -p "$OUT/lib/$abi"
    "$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/$T" -shared -O2 -fPIC \
        -o "$OUT/lib/$abi/libbsremote.so" "$OUT/stub.c"
    "$NDK/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip" \
        "$OUT/lib/$abi/libbsremote.so"
done

# ---- app ----------------------------------------------------------------
rm -rf "$HERE/.build" "$OUT/gen" "$OUT/res.zip" "$OUT/base.apk"
mkdir -p "$HERE/.build" "$OUT/gen"
"$BT/aapt2" compile --dir "$HERE/app/res" -o "$OUT/res.zip"
"$BT/aapt2" link -o "$OUT/base.apk" --manifest "$HERE/app/AndroidManifest.xml" \
    -I "$JAR" -R "$OUT/res.zip" --java "$OUT/gen" \
    --min-sdk-version 24 --target-sdk-version 33
javac -nowarn -source 8 -target 8 -classpath "$JAR" -d "$HERE/.build" \
    $(find "$HERE/app/src" -name '*.java') $(find "$OUT/gen" -name 'R.java')

for abi in armeabi-v7a arm64-v8a; do
    ABI=$abi
    rm -rf "$OUT/$ABI"; mkdir -p "$OUT/$ABI"
    cp "$OUT/base.apk" "$OUT/$ABI/base.apk"
    "$BT/d8" --release --min-api 24 --lib "$JAR" --output "$OUT/$ABI" \
        $(find "$HERE/.build" -name '*.class')
    (cd "$OUT/$ABI" && zip -q -X base.apk classes.dex)
    (cd "$OUT/lib" && zip -q -X -r "$OUT/$ABI/base.apk" "$ABI")
    "$BT/zipalign" -f -p 4 "$OUT/$ABI/base.apk" "$OUT/$ABI/al.apk"
    "$BT/apksigner" sign --ks "$HERE/keys/mod.jks" --ks-pass pass:modpass \
        --key-pass pass:modpass --ks-key-alias mod --out "$OUT/bsremote-$ABI.apk" \
        "$OUT/$ABI/al.apk"
    "$BT/apksigner" verify --print-certs "$OUT/bsremote-$ABI.apk" | head -3
    ls -l "$OUT/bsremote-$ABI.apk"
done

echo OK
