import io
import struct

import pytest
from fastapi import HTTPException
from PIL import Image

from app.demos.comp2017.media import (
    image_bytes_to_bmpv5,
    sanitize_sprite_filename,
    sanitize_users_txt,
    video_response,
)


def _png(size, color=(10, 20, 30, 40)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGBA", size, color).save(buf, "PNG")
    return buf.getvalue()


# ── BMPv5 encoder ───────────────────────────────────────────────────────


def test_bmpv5_headers_and_pixels():
    data, w, h = image_bytes_to_bmpv5(_png((3, 2), (0x11, 0x22, 0x33, 0x44)))
    assert (w, h) == (3, 2)
    magic, file_size, _, _, offset = struct.unpack_from("<2sIHHI", data, 0)
    assert magic == b"BM" and offset == 138 and file_size == len(data) == 138 + 3 * 2 * 4
    hdr = struct.unpack_from("<3I2H11I", data, 14)
    size, width, height, planes, bpp, compression = hdr[:6]
    assert (size, width, height, planes, bpp, compression) == (124, 3, 2, 1, 32, 3)
    r_mask, g_mask, b_mask, a_mask, cs_type = hdr[11:16]
    assert (r_mask, g_mask, b_mask, a_mask) == (0x00FF0000, 0x0000FF00, 0x000000FF, 0xFF000000)
    assert cs_type == 0x73524742
    (first_pixel,) = struct.unpack_from("<I", data, 138)
    assert first_pixel == 0x44112233  # little-endian BGRA == 0xAARRGGBB


def test_bmpv5_rows_are_bottom_up():
    img = Image.new("RGBA", (1, 2))
    img.putpixel((0, 0), (255, 0, 0, 255))  # top: red
    img.putpixel((0, 1), (0, 0, 255, 255))  # bottom: blue
    buf = io.BytesIO()
    img.save(buf, "PNG")
    data, _, _ = image_bytes_to_bmpv5(buf.getvalue())
    first, second = struct.unpack_from("<2I", data, 138)
    assert first == 0xFF0000FF and second == 0xFFFF0000


def test_bmpv5_downscales_large_images_keeping_aspect():
    _, w, h = image_bytes_to_bmpv5(_png((300, 200)))
    assert (w, h) == (128, 85)


def test_bmpv5_rejects_non_images():
    with pytest.raises(Exception):
        image_bytes_to_bmpv5(b"not an image")


# ── users.txt / sprite names ────────────────────────────────────────────


def test_users_txt_keeps_valid_lines_and_truncates_names():
    raw = "alice 100\n  bob   -5 \nbad line here\ncarol x\n" + "z" * 40 + " 7\n"
    assert sanitize_users_txt(raw).decode() == "alice 100\nbob -5\n" + "z" * 32 + " 7\n"


def test_users_txt_falls_back_to_defaults_and_caps_count():
    assert sanitize_users_txt("garbage").decode() == "alice 100\nbob 50\ncharlie 25\nguest 0\n"
    many = "\n".join(f"u{i} {i}" for i in range(100))
    assert sanitize_users_txt(many).decode().count("\n") == 64


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("my sprite.png", "my_sprite.bmp"),
        ("../../etc/passwd", "passwd.bmp"),
        ("", "sprite.bmp"),
        ("...", "sprite.bmp"),
        ("$(rm -rf).jpg", "rm_-rf.bmp"),
        ("a" * 80 + ".png", "a" * 48 + ".bmp"),
    ],
)
def test_sprite_filename_sanitiser(raw, expected):
    assert sanitize_sprite_filename(raw) == expected


# ── MP4 responses / byte ranges ─────────────────────────────────────────

DATA = bytes(range(100))


def test_video_full_inline_and_download():
    r = video_response(DATA, "a.mp4", download=False, range_header=None)
    assert r.status_code == 200 and r.body == DATA
    assert r.headers["content-disposition"] == 'inline; filename="a.mp4"'
    assert r.headers["accept-ranges"] == "bytes" and r.headers["cache-control"] == "no-store"
    d = video_response(DATA, "a.mp4", download=True, range_header="bytes=0-9")
    assert d.status_code == 200 and d.headers["content-disposition"].startswith("attachment")


@pytest.mark.parametrize(
    ("header", "start", "end"),
    [("bytes=0-9", 0, 9), ("bytes=90-", 90, 99), ("bytes=-", 0, 99), ("bytes=95-500", 95, 99),
     ("bytes=10-19, 30-39", 10, 19)],
)
def test_video_partial_ranges(header, start, end):
    r = video_response(DATA, "a.mp4", download=False, range_header=header)
    assert r.status_code == 206
    assert r.body == DATA[start : end + 1]
    assert r.headers["content-range"] == f"bytes {start}-{end}/100"


@pytest.mark.parametrize("header", ["bytes=abc-", "bytes=100-", "bytes=50-10", "bytes=-5-"])
def test_video_unsatisfiable_ranges(header):
    with pytest.raises(HTTPException) as exc:
        video_response(DATA, "a.mp4", download=False, range_header=header)
    assert exc.value.status_code == 416


def test_video_empty_file_range():
    with pytest.raises(HTTPException):
        video_response(b"", "a.mp4", download=False, range_header="bytes=0-")
