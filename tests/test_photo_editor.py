"""Strength, download format and orientation reach the saved photo."""
import base64
import io
import re

import numpy as np
import pytest
from PIL import Image

from conftest import upload

STRENGTHS = ("mild", "standard", "strong")
FORMATS = {
    "jpg": ("JPEG", "image/jpeg"),
    "png": ("PNG", "image/png"),
    "tiff": ("TIFF", "image/tiff"),
}


def enhance(client, data, **form):
    r = client.post("/prediction", data={**upload(data), **form},
                    content_type="multipart/form-data")
    return re.search(rb"/download/([\w.]+)", r.data).group(1).decode()


def download(client, name, fmt):
    return client.get(f"/download/{name}?format={fmt}")


def pixels(data):
    return np.asarray(Image.open(io.BytesIO(data)).convert("RGB"), dtype=float)


def test_photo_uses_selected_strength(client, image_bytes):
    out = [pixels(download(client, enhance(client, image_bytes, strength=s), "png").data)
           for s in STRENGTHS]
    assert np.abs(out[0] - out[1]).mean() > 1
    assert np.abs(out[1] - out[2]).mean() > 1


def test_preview_uses_selected_strength(client, image_bytes):
    out = []
    for s in STRENGTHS:
        r = client.post("/api/preview", data={**upload(image_bytes), "strength": s},
                        content_type="multipart/form-data")
        out.append(pixels(base64.b64decode(r.get_json()["enhanced_image_base64"])))
    assert np.abs(out[0] - out[1]).mean() > 1
    assert np.abs(out[1] - out[2]).mean() > 1


@pytest.mark.parametrize("fmt", FORMATS)
def test_download_is_the_chosen_format(client, image_bytes, fmt):
    pil_format, mime = FORMATS[fmt]
    r = download(client, enhance(client, image_bytes), fmt)
    img = Image.open(io.BytesIO(r.data))
    assert img.format == pil_format
    assert img.size == Image.open(io.BytesIO(image_bytes)).size
    assert r.mimetype == mime
    assert f".{fmt}" in r.headers["Content-Disposition"]


def test_download_rejects_unknown_format(client, image_bytes):
    assert download(client, enhance(client, image_bytes), "exe").status_code == 400


def test_rotated_phone_photo_stays_upright(client, image_bytes):
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    exif = Image.Exif()
    exif[0x0112] = 6  # camera held sideways
    buf = io.BytesIO()
    img.save(buf, "JPEG", exif=exif)
    r = download(client, enhance(client, buf.getvalue()), "png")
    assert Image.open(io.BytesIO(r.data)).size == (img.height, img.width)


def test_strengths_are_ordered(client, aqua_app, image_bytes):
    """Mild always changes a photo less than standard."""
    img = aqua_app.open_photo(io.BytesIO(image_bytes))
    before = np.asarray(img, dtype=float)
    for kind in aqua_app.CLASSES:
        mild, standard = (np.abs(np.asarray(aqua_app.enhance_photo(img, kind, s)) - before).mean()
                          for s in ("mild", "standard"))
        assert mild < standard, kind


def test_any_photo_is_enhanced(client):
    grey = np.full((120, 160, 3), 128, np.uint8)
    grey[30:90, 40:120] = (150, 140, 120)
    buf = io.BytesIO()
    Image.fromarray(grey).save(buf, "PNG")
    r = client.post("/prediction", data=upload(buf.getvalue(), name="a.png"),
                    content_type="multipart/form-data")
    assert b"/download/" in r.data


def test_one_preview_request_returns_every_strength(client, image_bytes):
    r = client.post("/api/preview", data={**upload(image_bytes), "strength": "all"},
                    content_type="multipart/form-data")
    previews = r.get_json()["previews"]
    assert set(previews) == set(STRENGTHS)
    assert len(set(previews.values())) == 3
