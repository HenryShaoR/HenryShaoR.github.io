"""Pure helpers for COMP2017 workspace media: sprites, users.txt and MP4 streaming."""

from __future__ import annotations

import io
import os
import re
import struct

from fastapi import HTTPException
from fastapi.responses import Response
from PIL import Image, ImageOps

from app.core.validation import SafeFilename

VIDEO_FILENAME = SafeFilename("mp4")
BMP_FILENAME = SafeFilename("bmp")

MAX_SPRITE_DIM = 128
MAX_USERS_TXT_BYTES = 16 * 1024
MAX_USERS = 64
MAX_USERNAME_LEN = 32
DEFAULT_USERS = ("alice 100", "bob 50", "charlie 25", "guest 0")

_UNSAFE_STEM_CHARS = re.compile(r"[^A-Za-z0-9._-]+")

# ── Sprites ─────────────────────────────────────────────────────────────

_BMP_FILE_HEADER_SIZE = 14
_BMP_V5_HEADER_SIZE = 124


def image_bytes_to_bmpv5(raw_bytes: bytes) -> tuple[bytes, int, int]:
    """Convert an uploaded image to the 138-byte header ARGB32 BMPv5 format for libanimate."""
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(raw_bytes))).convert("RGBA")
    if img.width > MAX_SPRITE_DIM or img.height > MAX_SPRITE_DIM:
        img.thumbnail((MAX_SPRITE_DIM, MAX_SPRITE_DIM), Image.Resampling.LANCZOS)

    w, h = img.size
    if w <= 0 or h <= 0:
        raise ValueError("Image has zero dimensions")

    # Pillow outputs top-to-bottom BGRA; libanimate reads bottom-to-top 0xAARRGGBB uint32 pixels.
    flipped = img.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    pixel_bytes = flipped.tobytes("raw", "BGRA")
    img_size = len(pixel_bytes)
    header_size = _BMP_FILE_HEADER_SIZE + _BMP_V5_HEADER_SIZE

    bitmap_header = struct.pack(
        "<2sIHHI",
        b"BM",
        header_size + img_size,
        0,
        0,
        header_size,
    )
    v5_header = struct.pack(
        "<3I2H11I36s4I",
        _BMP_V5_HEADER_SIZE,  # bV5Size
        w,             # bV5Width
        h,             # bV5Height
        1,             # bV5Planes
        32,            # bV5BitCount
        3,             # bV5Compression (BI_BITFIELDS)
        img_size,      # bV5SizeImage
        0,             # bV5XPelsPerMeter
        0,             # bV5YPelsPerMeter
        0,             # bV5ClrUsed
        0,             # bV5ClrImportant
        0x00FF0000,    # bV5RedMask
        0x0000FF00,    # bV5GreenMask
        0x000000FF,    # bV5BlueMask
        0xFF000000,    # bV5AlphaMask
        0x73524742,    # bV5CSType ('sRGB')
        b"\x00" * 36,  # bV5Endpoints
        0,             # bV5GammaRed
        0,             # bV5GammaGreen
        0,             # bV5GammaBlue
        0,             # bV5Intent
    )
    # Append the remaining 3 fields (bV5ProfileData, bV5ProfileSize, bV5Reserved) = 12 bytes
    v5_tail = struct.pack("<3I", 0, 0, 0)
    return bitmap_header + v5_header + v5_tail + pixel_bytes, w, h


def sanitize_sprite_filename(raw_name: str) -> str:
    """Derive a safe ``<stem>.bmp`` workspace filename from an uploaded file's name."""
    stem = os.path.splitext(os.path.basename(raw_name or "sprite"))[0]
    cleaned = _UNSAFE_STEM_CHARS.sub("_", stem).strip("._-")
    if not cleaned:
        cleaned = "sprite"
    cleaned = cleaned[:48]
    return f"{cleaned}.bmp"


# ── users.txt ───────────────────────────────────────────────────────────


def sanitize_users_txt(raw_text: str) -> bytes:
    """Keep only well-formed ``username balance`` lines (falls back to the default users)."""
    lines: list[str] = []
    for raw_line in raw_text.splitlines():
        parts = raw_line.strip().split()
        if len(parts) != 2:
            continue
        username, balance_str = parts
        if len(username) > MAX_USERNAME_LEN:
            username = username[:MAX_USERNAME_LEN]
        try:
            int(balance_str)
        except ValueError:
            continue
        lines.append(f"{username} {balance_str}")
        if len(lines) >= MAX_USERS:
            break

    if not lines:
        lines = list(DEFAULT_USERS)
    encoded = ("\n".join(lines) + "\n").encode("utf-8")
    return encoded[:MAX_USERS_TXT_BYTES]


# ── Video responses ─────────────────────────────────────────────────────


def video_response(data: bytes, filename: str, *, download: bool, range_header: str | None) -> Response:
    """Serve MP4 bytes inline or as an attachment, honouring a single ``bytes=`` range."""
    total_len = len(data)
    disposition = f'attachment; filename="{filename}"' if download else f'inline; filename="{filename}"'
    base_headers = {
        "Content-Disposition": disposition,
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-store",
    }

    if not download and range_header and range_header.startswith("bytes="):
        start, end = _parse_byte_range(range_header, total_len)
        chunk = data[start : end + 1]
        return Response(
            content=chunk,
            status_code=206,
            media_type="video/mp4",
            headers={
                **base_headers,
                "Content-Range": f"bytes {start}-{end}/{total_len}",
                "Content-Length": str(len(chunk)),
            },
        )

    return Response(
        content=data,
        media_type="video/mp4",
        headers={
            **base_headers,
            "Content-Length": str(total_len),
        },
    )


def _parse_byte_range(range_header: str, total_len: int) -> tuple[int, int]:
    """Parse the first range of a ``bytes=start-end`` header (raises HTTP 416 if invalid)."""
    spec = range_header[6:].split(",", 1)[0].strip()
    start_str, _, end_str = spec.partition("-")
    try:
        start = int(start_str) if start_str else 0
        end = int(end_str) if end_str else total_len - 1
    except ValueError:
        raise HTTPException(status_code=416, detail="Invalid byte range.") from None
    if total_len == 0 or start < 0 or start >= total_len:
        raise HTTPException(status_code=416, detail="Requested range not satisfiable.")
    end = min(end, total_len - 1)
    if end < start:
        raise HTTPException(status_code=416, detail="Requested range not satisfiable.")
    return start, end
