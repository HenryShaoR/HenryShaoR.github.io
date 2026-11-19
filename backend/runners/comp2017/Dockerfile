FROM debian:bookworm-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libc6-dev \
    make \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /src
COPY . .

RUN rm -rf libanimate/lib libanimate/animate.o \
    && make clean \
    && make default

FROM debian:bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --shell /usr/sbin/nologin sandbox

# Single-pass ffmpeg wrapper: converts hardcoded yuv444p to browser-compatible yuv420p,
# handles odd canvas dimensions via even padding, and compresses with libx264 veryfast.
RUN cat <<'EOF' > /usr/local/bin/ffmpeg
#!/bin/bash
set -euo pipefail
args=()
for a in "$@"; do
  if [[ "$a" == "yuv444p" ]]; then
    args+=("yuv420p" "-preset" "veryfast" "-crf" "28" "-threads" "2" "-filter_threads" "1" "-vf" "pad=ceil(iw/2)*2:ceil(ih/2)*2" "-movflags" "+faststart")
  else
    args+=("$a")
  fi
done
exec /usr/bin/ffmpeg "${args[@]}"
EOF
RUN chmod 755 /usr/local/bin/ffmpeg

WORKDIR /workspace
COPY --from=builder /src/animate_server /workspace/animate_server
COPY --from=builder /src/animate_client /workspace/animate_client
RUN printf 'alice 100\nbob 50\ncharlie 25\nguest 0\n' > /workspace/users.txt \
    && chown -R sandbox:sandbox /workspace \
    && chmod 755 /workspace/animate_server /workspace/animate_client

USER sandbox
CMD ["sleep", "infinity"]
