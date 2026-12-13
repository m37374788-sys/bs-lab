# OpenCode.MD — виртуальный Android-телефон (redroid) в GitHub Actions

Универсальная инструкция для ИИ-агента. Самодостаточная: всё нужное — команды, YAML workflow
и вспомогательный скрипт — находится внутри этого файла. Никаких файлов с конкретной машины
не требуется. Можно передать агенту этот `.md` как есть.

Проверено на живом прогоне: workflow `phone.yml` поднял Android 14, установил APK, запустил
активность, нашёл кнопку по тексту, тапнул, снял скриншоты и диагностику (run `49117511806`).

---

## 0. Как агенту пользоваться этим файлом

1. Прочитать разделы 1–3.
2. Выполнить «Быстрый старт» (раздел 3) — этого достаточно для первого запуска.
3. Дальше — разделы 5–8: управление экраном, диагностика, адаптация под своё приложение.
4. Если что-то упало — раздел 7, затем повторить.
5. Всё, что нужно создать на новой машине, перечислено в разделе 2.

Никакой локальный Android SDK, Docker или KVM агенту не нужны: телефон живёт на раннере GitHub.

---

## 1. Что такое этот «телефон»

- **redroid** — полноценный Android 14 в Docker-контейнере.
- Запускается на GitHub-раннере `ubuntu-24.04-arm` (настоящий ARM + KVM).
- Управление — обычный `adb` по `127.0.0.1:5555`. adb выполняется **внутри того же job**,
  поэтому контейнер доступен по loopback.
- Экрана нет: изображение получаем через `adb exec-out screencap -p`, действия —
  через `adb shell input ...`.
- Экран по умолчанию: **720×1280, dpi 240** (при повороте 1280×720).
- Живёт только пока идёт job (лимит job — 25 минут, у GitHub — 30).

### Почему не на локальной машине

На обычной boxd-VM нет KVM и модуля `binder_linux`:
`modprobe: Module binder_linux not found`, `mount: unknown filesystem type 'binder'`.
Локальный AVD и локальный redroid там не работают. Не тратить на это время — только GitHub Actions.

---

## 2. Что нужно на новой машине

| Нужно | Проверка / установка |
|---|---|
| GitHub-аккаунт и репозиторий | публичный репозиторий проще: ARM-раннеры и минуты бесплатны |
| `gh` CLI, авторизованный | `gh auth status` → если нет: `gh auth login` |
| `git` | `git --version` |
| Интернет | всё остальное делает раннер |

Больше ничего. Локально Docker, adb и Android SDK не нужны.

В этом проекте уже есть готовый репозиторий и workflow:

- репозиторий: `m37374788-sys/bs-lab` (публичный)
- workflow: `.github/workflows/phone.yml`
- тестовый APK (пример): `https://github.com/m37374788-sys/bs-lab/releases/download/ft-kit/FloatTube.apk`

Если нужен свой репозиторий:

```bash
gh repo create my-phone-lab --public --clone
cd my-phone-lab
mkdir -p .github/workflows
# вставить содержимое Приложения A в .github/workflows/phone.yml
git add .github/workflows/phone.yml
git commit -m "phone workflow"
git push -u origin HEAD
```

---

## 3. Быстрый старт (полный цикл)

```bash
gh auth status || gh auth login

git clone https://github.com/m37374788-sys/bs-lab.git
cd bs-lab

gh workflow run phone.yml \
  -f apk_url="https://github.com/m37374788-sys/bs-lab/releases/download/ft-kit/FloatTube.apk" \
  -f package="com.boxd.floatube" \
  -f activity="com.boxd.floatube/.MainActivity" \
  -f tap_text="Запустить YouTube" \
  -f overlay=true \
  -f wait_after_tap=20

sleep 6
ID=$(gh run list --workflow=phone.yml --limit 1 --json databaseId -q '.[0].databaseId')
echo "run=$ID"

for i in $(seq 1 55); do
  s=$(gh run view "$ID" --json status,conclusion -q '"\(.status) \(.conclusion)"' 2>/dev/null)
  case "$s" in completed*) echo "$s"; break;; esac
  sleep 15
done

gh run view "$ID" --json jobs -q '.jobs[0].steps[] | "\(.conclusion) \(.name)"'
gh run download "$ID" -n phone -D ./phone-out
ls -l ./phone-out
```

**Если шаг `redroid` упал, а остальные `skipped`** — это флака раннера, а не код:

```bash
gh run rerun "$ID"
```

Повторный запуск лечит примерно половину случаев. Не переписывать workflow из-за этого.

**Если упал `install`** — смотреть лог шага:

```bash
gh run view "$ID" --log 2>/dev/null | awk -F'\t' '$2=="install"' | tail -30
```

**Если упал `run`** — артефакт всё равно скачается (`if: always()`), смотреть `logcat.txt`,
`crash.txt` и скриншоты.

---

## 4. Как устроен workflow

### 4.1 `deps` — хост

```bash
sudo apt-get update -qq
sudo apt-get install -y -qq android-tools-adb unzip python3
sudo modprobe binder_linux
sudo mkdir -p /dev/binderfs
sudo mount -t binder binder /dev/binderfs
```

Без `binderfs` контейнер падает с кодом 129.

### 4.2 `redroid` — запуск Android с 6 попытками

```bash
docker run -d --name redroid --privileged -v /dev/binderfs:/dev/binderfs \
  -p 127.0.0.1:5555:5555 --memory 6g redroid/redroid:14.0.0-latest \
  androidboot.redroid_gpu_mode=guest \
  androidboot.redroid_width=720 androidboot.redroid_height=1280 \
  androidboot.redroid_dpi=240 androidboot.use_memfd=true
```

- Ждать `getprop sys.boot_completed = 1`, а не просто «контейнер запущен».
- 6 попыток; между чётными — повторный `docker pull` и `docker image prune`.
- Если все 6 раз `-- died` — `gh run rerun`, а не правка кода.

### 4.3 `helper` — поиск координат по UI-дампу

Создаёт `/tmp/cx.py` (полный код — Приложение B). Скрипт читает `/tmp/ui.xml`,
ищет подстроку (текст или `content-desc`) и печатает центр `X Y` из `bounds`.

### 4.4 `install` — подготовка и установка

```bash
A="timeout 120 adb -s 127.0.0.1:5555"
adb connect 127.0.0.1:5555
$A wait-for-device
$A shell 'svc power stayon true'
$A shell 'settings put system screen_off_timeout 2147483647'
$A shell 'settings put global window_animation_scale 0'
$A shell 'settings put global transition_animation_scale 0'
$A shell 'settings put global animator_duration_scale 0'
$A shell input keyevent 82
curl -sfL -o /tmp/app.apk "$APK_URL"
$A install -r -g /tmp/app.apk
$A shell appops set "$PKG" SYSTEM_ALERT_WINDOW allow    # только если OVERLAY=true; без --uid!
$A shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS
```

- `install -r -g` сохраняет данные и сразу выдаёт runtime-разрешения.
- `appops ... --uid` **не работает** — только форма без `--uid`.
- Анимации выключаются, чтобы координаты и скриншоты были стабильны.
- `keyevent 82` разблокирует экран.

### 4.5 `run` — сценарий и сбор данных (шаг с `if: always()`)

```bash
A="timeout 120 adb -s 127.0.0.1:5555"
mkdir -p out
shot() { $A exec-out screencap -p > "out/$1.png" 2>/dev/null || true; echo "shot $1 $(stat -c%s "out/$1.png")"; }
dump() { timeout 60 $A exec-out uiautomator dump /dev/tty 2>/dev/null > /tmp/ui.xml || true; cp /tmp/ui.xml "out/ui_$1.xml" 2>/dev/null || true; }

$A logcat -c
$A shell am start -W -n "$ACT"
sleep 10
shot 01_home
dump home

# необязательный тап по тексту/описанию
read X Y <<<"$(python3 /tmp/cx.py "$TAP_TEXT")"
[ -n "${X:-}" ] && $A shell input tap "$X" "$Y"
sleep "$WAIT"
shot 02_after_tap
dump after_tap

# фон
$A shell input keyevent KEYCODE_HOME
sleep 15
shot 04_background
```

### 4.6 Артефакт

```yaml
- uses: actions/upload-artifact@v4
  if: always()
  with:
    name: phone
    path: out/
```

`if: always()` — скриншоты и логи собираются даже при падении предыдущих шагов.
Скачивание: `gh run download <ID> -n phone -D ./phone-out`.

---

## 5. Управление экраном

### 5.1 Скриншот

```bash
adb -s 127.0.0.1:5555 exec-out screencap -p > screen.png
```

Всегда `exec-out`, не `adb shell screencap`: через `shell` в файл попадает `\r` и PNG ломается.
Альтернатива: `adb shell screencap -p /sdcard/s.png && adb pull /sdcard/s.png`.

Посмотреть картинку:

```bash
# агент открывает файл инструментом read
# увеличить/обрезать:
convert 09_bubble.png -crop 300x300+220+500 +repage -resize 200% zoom.png
```

### 5.2 UI-дамп и поиск координат

```bash
adb exec-out uiautomator dump /dev/tty > /tmp/ui.xml
python3 /tmp/cx.py 'Запустить YouTube'        # → "385 980"
python3 /tmp/cx.py 'content-desc="Закрыть"'   # → центр кнопки
```

Запасной вариант, если `/dev/tty` не сработал:

```bash
adb shell uiautomator dump /sdcard/u.xml
adb pull /sdcard/u.xml /tmp/ui.xml
```

Правило: не тапать вслепую. Сначала `dump`, затем `cx`, затем `input tap`.
Если `cx` ничего не вывел — элемента нет на экране или он внутри WebView; тогда координаты
берутся из скриншота.

### 5.3 Ввод

```bash
adb shell input tap 360 550
adb shell input swipe 200 400 320 620 900        # перетаскивание (длительность обязательна)
adb shell input swipe 630 1200 630 1100 260      # удержание/лёгкий свайп
adb shell input text "lofi"                      # только ASCII; пробел = %s
adb shell input keyevent 66                      # Enter
adb shell input keyevent 4                       # Назад
adb shell input keyevent KEYCODE_HOME            # Домой
adb shell 'for i in $(seq 1 24); do input keyevent 67; done'   # очистить поле
```

`input text` не поддерживает кириллицу. Для русского текста: ADBKeyBoard, буфер обмена
или латинский запрос. Для проверки клавиатуры достаточно ASCII.

### 5.4 Разрешения и overlay

```bash
adb shell appops set <package> SYSTEM_ALERT_WINDOW allow   # без --uid
adb shell appops get <package> SYSTEM_ALERT_WINDOW
adb shell pm grant <package> android.permission.POST_NOTIFICATIONS
```

### 5.5 Запуск активности и deep link

```bash
adb shell am start -W -n com.example.app/.MainActivity
adb shell am start -W -a android.intent.action.VIEW -d "https://example.com" com.example.app
adb shell am start-foreground-service -n com.example.app/.MyService \
  -a com.example.app.START -e url "https://example.com"
```

Закрытие плавающего окна — **тапом по кнопке закрытия** (`content-desc="Закрыть"`).
Отправка `CLOSE`-интента уже запущенному сервису окно не гасит (проверено).

---

## 6. Диагностика

```bash
A="timeout 120 adb -s 127.0.0.1:5555"
$A shell "pidof $PKG" > out/pid.txt
$A shell 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"' > out/focus.txt
$A shell "dumpsys activity services $PKG" > out/services.txt
$A shell "dumpsys meminfo $PKG" > out/meminfo.txt
$A shell "dumpsys notification --noredact | grep -B2 -A6 $PKG" > out/notif.txt
$A shell 'dumpsys audio | grep -iE "player|focus" | head -20' > out/audio.txt
$A logcat -d -v threadtime > out/logcat.txt
$A shell 'dumpsys dropbox --print data_app_crash' > out/crash.txt
$A shell 'cat /proc/meminfo | head -3' > out/sysmem.txt
```

Как читать:

- `pid.txt` — pid до и после HOME. Тот же ⇒ процесс жив в фоне.
- `focus.txt` — `mCurrentFocus=...<package>` значит окно/активность на переднем плане;
  `mFocusedApp=...launcher3` при этом — окно поверх Launcher.
- `services.txt` / `services_closed.txt` — `(nothing)` после закрытия значит сервис остановлен.
- `meminfo.txt` — `TOTAL PSS`; для WebView-приложений 150–250 МБ — норма, это не код приложения.
- `crash.txt` — `(No entries found.)` ⇒ крашей нет.
- `notif.txt` — наличие `NotificationRecord ... <package>` подтверждает foreground-сервис.
- `logcat.txt` — искать `FATAL EXCEPTION`, `AndroidRuntime`, `<package>`.

**Признак «ничего не изменилось»:** два скриншота одинакового размера и одинакового хэша —
тап не сработал или экран не обновился. Сверять `stat -c%s` и `sha256sum`.

Логи шага целиком:

```bash
gh run view <ID> --log 2>/dev/null | awk -F'\t' '$2=="run"' | grep -E 'tap=|shot '
gh run view <ID> --log 2>/dev/null | awk -F'\t' '$2=="redroid"' | grep -E 'attempt|died|booted'
```

---

## 7. Типовые ошибки

| Симптом | Причина | Решение |
|---|---|---|
| `failure redroid`, `died` 6 раз, код 129/OOM | флака раннера, битый слой, не смонтирован binderfs | `gh run rerun <ID>`; workflow уже делает 6 попыток |
| `INSTALL_FAILED_INVALID_APK: Scanning Failed` | в ZIP путь `dex/classes.dex` вместо `classes.dex` | собирать dex внутрь APK из его папки: `(cd build/dex && zip ../app.apk classes.dex)` |
| `adb offline` / `failed to connect` | попытка подключиться к внешнему адресу | только `127.0.0.1:5555` внутри job, всегда `-s` |
| `appops` не применяется | указан `--uid` | убрать `--uid` |
| `input text` не вводит русский | adb умеет только ASCII | латиница, ADBKeyBoard или буфер обмена |
| скриншоты одинаковые | тап мимо / нет фокуса | `dump` + `cx`, проверить `focus.txt` |
| сайт показывает капчу/«not a bot» | датацентровый IP раннера | не баг приложения; проверить на мобильной сети или войти в аккаунт |
| `ubuntu-24.04-arm` недоступен | ограничение тарифа/репозитория | заменить на `ubuntu-24.04` (x86_64); для 32-битных APK добавить `ndk_translation`-флаги redroid |
| job не успел | лимит 25 минут | сократить сценарий, убрать длинные `sleep` |

---

## 8. Адаптация под своё приложение

Workflow принимает параметры:

| Параметр | Смысл | Пример |
|---|---|---|
| `apk_url` | публичная ссылка на APK | GitHub Release asset |
| `package` | package name | `com.example.app` |
| `activity` | стартовая активность | `com.example.app/.MainActivity` |
| `tap_text` | текст или `content-desc` элемента для тапа | `Войти`, `content-desc="Закрыть"` |
| `wait_after_tap` | пауза после тапа, сек | `20` |
| `overlay` | выдать `SYSTEM_ALERT_WINDOW` | `true` |
| `deep_link` | открыть URL через `ACTION_VIEW` | `https://example.com` |

Как выложить свой APK в GitHub Release:

```bash
gh release create myapp-v1 ./app.apk -t "myapp v1" -n "test build"
# URL: https://github.com/<owner>/<repo>/releases/download/myapp-v1/app.apk
```

Как добавить второй тап/поле ввода — продублировать блок в шаге `run`:

```bash
dump step2
read X Y <<<"$(python3 /tmp/cx.py 'Поиск')"
$A shell input tap "$X" "$Y"
$A shell input text "test"
$A shell input keyevent 66
sleep 10
shot 03_search
```

Особенности:

- **WebView**: `uiautomator` видит не все внутренние узлы. Если `cx` пуст — берите координаты
  со скриншота (например, поле поиска по центру окна).
- **Плавающие окна**: перед тестом `overlay=true`; окно может перекрывать координаты —
  снимайте скриншот после каждого шага.
- **Сервисы**: запускайте через `am start-foreground-service`, иначе Android 14 ограничит фон.
- **Клавиатура**: после тапа по полю подождите 3–5 с, затем `input text`; приложение само
  поднимет окно над IME, если это реализовано.
- **Поворот**: не менять ориентацию в сценарии — координаты станут другими.

---

## 9. Если APK нужно собрать (необязательно)

На чистой машине нужен Android SDK. Минимальный набор:

```bash
sdkmanager "platform-tools" "build-tools;34.0.0" "platforms;android-34" "ndk;26.3.11579264"
```

Пайплайн без Gradle:

```bash
aapt2 compile --dir res -o res.zip
aapt2 link -o base.apk -I android.jar --manifest AndroidManifest.xml -R res.zip \
  --java gen --min-sdk-version 24 --target-sdk-version 34
javac -source 11 -target 11 -classpath android.jar -d classes $(find src gen -name '*.java')
d8 --min-api 24 --lib android.jar --output dex classes.jar
# ... добавить classes.dex и lib/<abi>/*.so в base.apk ...
zipalign -p -f 4 unsigned.apk aligned.apk
apksigner sign --ks key.jks --out app.apk aligned.apk
```

Правила упаковки, которые ломали установку:

- `classes.dex` должен лежать **в корне** APK, а не в `dex/classes.dex`.
- `lib/<abi>/lib*.so` — только для реально поддерживаемых ABI.
- Всегда `zipalign` **до** `apksigner`.
- Обновление поверх старой версии — тот же ключ подписи, иначе `INSTALL_FAILED_UPDATE_INCOMPATIBLE`.

---

## 10. Правила для агента

1. Телефон — только `phone.yml` в GitHub Actions. Не пытаться поднять redroid/AVD локально.
2. Не утверждать «работает» без скриншота и `crash.txt` из артефакта.
3. После `completed failure` сначала смотреть, какой шаг упал; `redroid` — почти всегда `rerun`.
4. Не менять `apk_url`, `package`, `activity` наугад: сверять с APK (`aapt2 dump badging`).
5. Не оставлять секреты и ключи в публичном репозитории.
6. Итог пользователю: ссылка на APK, путь к скриншотам, список реально проверенного,
   отдельно — что не проверено и почему.

---

## Приложение A. Полный workflow (проверен)

Файл `.github/workflows/phone.yml`:

```yaml
name: phone
on:
  workflow_dispatch:
    inputs:
      apk_url:
        description: "Public URL of the APK"
        required: true
        default: "https://github.com/m37374788-sys/bs-lab/releases/download/ft-kit/FloatTube.apk"
      package:
        description: "Android package name"
        required: true
        default: "com.boxd.floatube"
      activity:
        description: "Activity to launch (pkg/.Activity)"
        required: true
        default: "com.boxd.floatube/.MainActivity"
      tap_text:
        description: "Optional: tap the element containing this text or content-desc"
        required: false
        default: ""
      wait_after_tap:
        description: "Seconds to wait after the tap"
        required: false
        default: "15"
      overlay:
        description: "Grant SYSTEM_ALERT_WINDOW (true/false)"
        required: false
        default: "false"
      deep_link:
        description: "Optional: open a URL with ACTION_VIEW after launch"
        required: false
        default: ""
jobs:
  phone:
    runs-on: ubuntu-24.04-arm
    timeout-minutes: 25
    env:
      APK_URL: ${{ inputs.apk_url }}
      PKG: ${{ inputs.package }}
      ACT: ${{ inputs.activity }}
      TAP_TEXT: ${{ inputs.tap_text }}
      WAIT: ${{ inputs.wait_after_tap }}
      OVERLAY: ${{ inputs.overlay }}
      DEEP_LINK: ${{ inputs.deep_link }}
    steps:
      - name: deps
        run: |
          sudo apt-get update -qq
          sudo apt-get install -y -qq android-tools-adb unzip python3 >/dev/null
          sudo modprobe binder_linux
          sudo mkdir -p /dev/binderfs
          sudo mount -t binder binder /dev/binderfs
          ls -l /dev/binderfs | head -2
      - name: redroid
        run: |
          docker pull redroid/redroid:14.0.0-latest >/dev/null
          boot() {
            docker rm -f redroid >/dev/null 2>&1
            sudo umount /dev/binderfs 2>/dev/null
            sudo mount -t binder binder /dev/binderfs
            docker run -d --name redroid --privileged -v /dev/binderfs:/dev/binderfs \
              -p 127.0.0.1:5555:5555 --memory 6g redroid/redroid:14.0.0-latest \
              androidboot.redroid_gpu_mode=guest \
              androidboot.redroid_width=720 androidboot.redroid_height=1280 \
              androidboot.redroid_dpi=240 androidboot.use_memfd=true >/tmp/run.out 2>/tmp/run.err || { echo "run failed: $(tail -2 /tmp/run.err)"; return 1; }
            local d=$((SECONDS + 150))
            until [ $SECONDS -ge $d ]; do
              sleep 3
              docker inspect -f '{{.State.Running}}' redroid 2>/dev/null | grep -q true || { echo "-- died"; docker logs redroid 2>&1 | tail -10; return 1; }
              [ "$(timeout 10 docker exec redroid getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ] && return 0
            done
            return 1
          }
          for a in 1 2 3 4 5 6; do
            echo "== attempt $a"
            boot && { echo "booted $a"; exit 0; }
            docker rm -f redroid >/dev/null 2>&1
            if [ $((a % 2)) = 0 ]; then docker pull redroid/redroid:14.0.0-latest >/dev/null 2>&1 || true; docker image prune -f >/dev/null 2>&1; fi
            sleep 6
          done
          echo "no boot"; exit 1
      - name: helper
        run: |
          cat > /tmp/cx.py <<'PY'
          import re,sys
          try:
              x = open('/tmp/ui.xml', encoding='utf-8', errors='ignore').read()
          except Exception:
              raise SystemExit(1)
          p = sys.argv[1]
          for m in re.finditer(r'<node[^>]*>', x):
              t = m.group(0)
              if p in t:
                  b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', t)
                  if b:
                      a = list(map(int, b.groups()))
                      print((a[0] + a[2]) // 2, (a[1] + a[3]) // 2)
                      break
          PY
          head -2 /tmp/cx.py
      - name: install
        run: |
          set -e
          A="timeout 120 adb -s 127.0.0.1:5555"
          timeout 30 adb connect 127.0.0.1:5555 || true
          $A wait-for-device
          $A shell 'svc power stayon true'
          $A shell 'settings put system screen_off_timeout 2147483647'
          $A shell 'settings put global window_animation_scale 0'
          $A shell 'settings put global transition_animation_scale 0'
          $A shell 'settings put global animator_duration_scale 0'
          $A shell input keyevent 82 || true
          curl -sfL -o /tmp/app.apk "$APK_URL"
          unzip -l /tmp/app.apk | grep -E 'lib/|classes.dex' || true
          $A install -r -g /tmp/app.apk
          if [ "$OVERLAY" = "true" ]; then
            $A shell appops set "$PKG" SYSTEM_ALERT_WINDOW allow
            $A shell appops get "$PKG" SYSTEM_ALERT_WINDOW
          fi
          $A shell pm grant "$PKG" android.permission.POST_NOTIFICATIONS || true
          $A shell dumpsys package "$PKG" | grep -E 'versionName|primaryCpuAbi' || true
      - name: run
        if: always()
        run: |
          A="timeout 120 adb -s 127.0.0.1:5555"
          mkdir -p out
          shot() { $A exec-out screencap -p > "out/$1.png" 2>/dev/null || true; echo "shot $1 $(stat -c%s "out/$1.png" 2>/dev/null)"; }
          dump() { timeout 60 $A exec-out uiautomator dump /dev/tty 2>/dev/null > /tmp/ui.xml || true; cp /tmp/ui.xml "out/ui_$1.xml" 2>/dev/null || true; }
          cx() { python3 /tmp/cx.py "$1"; }
          $A logcat -c || true
          $A shell am start -W -n "$ACT"
          sleep 10
          shot 01_home
          dump home
          if [ -n "$TAP_TEXT" ]; then
            dump before_tap
            read X Y <<<"$(cx "$TAP_TEXT")"
            echo "tap=$X,$Y"
            if [ -n "${X:-}" ]; then $A shell input tap "$X" "$Y"; fi
            sleep "${WAIT:-15}"
            shot 02_after_tap
            dump after_tap
          fi
          if [ -n "$DEEP_LINK" ]; then
            $A shell am start -W -a android.intent.action.VIEW -d "$DEEP_LINK" "$PKG" || true
            sleep 15
            shot 03_deep_link
            dump deep_link
          fi
          $A shell input keyevent KEYCODE_HOME
          sleep 15
          shot 04_background
          $A shell "pidof $PKG" > out/pid.txt 2>&1 || true
          $A shell 'dumpsys window | grep -E "mCurrentFocus|mFocusedApp"' > out/focus.txt 2>&1 || true
          $A shell "dumpsys activity services $PKG" > out/services.txt 2>&1 || true
          $A shell "dumpsys meminfo $PKG" > out/meminfo.txt 2>&1 || true
          $A shell "dumpsys notification --noredact | grep -B2 -A6 $PKG" > out/notif.txt 2>&1 || true
          $A shell 'dumpsys audio | grep -iE "player|focus" | head -20' > out/audio.txt 2>&1 || true
          $A logcat -d -v threadtime > out/logcat.txt 2>&1 || true
          $A shell 'dumpsys dropbox --print data_app_crash' > out/crash.txt 2>&1 || true
          $A shell 'cat /proc/meminfo | head -3' > out/sysmem.txt 2>&1 || true
      - uses: actions/upload-artifact@v4
        if: always()
        with:
          name: phone
          path: out/
```

---

## Приложение B. `/tmp/cx.py`

```python
import re, sys

try:
    x = open('/tmp/ui.xml', encoding='utf-8', errors='ignore').read()
except Exception:
    raise SystemExit(1)

p = sys.argv[1]
for m in re.finditer(r'<node[^>]*>', x):
    t = m.group(0)
    if p in t:
        b = re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', t)
        if b:
            a = list(map(int, b.groups()))
            print((a[0] + a[2]) // 2, (a[1] + a[3]) // 2)
            break
```

Использование:

```bash
adb exec-out uiautomator dump /dev/tty > /tmp/ui.xml
python3 /tmp/cx.py 'Войти'                  # → "360 800"
python3 /tmp/cx.py 'content-desc="Назад"'   # → "48 96"
```

---

## Приложение C. Шпаргалка

```bash
# запуск теста
cd bs-lab
gh workflow run phone.yml -f apk_url="<URL>" -f package="<pkg>" \
  -f activity="<pkg>/.MainActivity" -f tap_text="<text>" -f overlay=true
ID=$(gh run list --workflow=phone.yml --limit 1 --json databaseId -q '.[0].databaseId')
gh run watch "$ID" --exit-status || gh run rerun "$ID"
gh run view "$ID" --json jobs -q '.jobs[0].steps[] | "\(.conclusion) \(.name)"'
gh run download "$ID" -n phone -D ./phone-out
```

```bash
# adb внутри job
A="timeout 120 adb -s 127.0.0.1:5555"
$A shell am start -W -n "$ACT"
$A exec-out screencap -p > s.png
$A exec-out uiautomator dump /dev/tty > /tmp/ui.xml
python3 /tmp/cx.py 'Текст'          # X Y
$A shell input tap X Y
$A shell input swipe X Y X2 Y2 900
$A shell input keyevent KEYCODE_HOME
$A shell "pidof $PKG"
$A logcat -d -v threadtime > log.txt
```
