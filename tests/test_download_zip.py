"""The batch ZIP only ever contains enhanced images."""
import io
import os
import zipfile

import pytest


def names(client, urls):
    r = client.post("/api/v1/download_zip", json={"files": urls})
    return zipfile.ZipFile(io.BytesIO(r.data)).namelist()


@pytest.mark.parametrize("url", [
    "/static/../app.py",
    "/static/../database.db",
    "/static/css/product.css",
    "/static/enhanced/../../app.py",
    "/static/enhanced/..\\..\\app.py",
])
def test_other_files_are_left_out(client, url):
    assert names(client, [url]) == []


def test_enhanced_image_is_included(client, aqua_app, image_bytes):
    path = os.path.join(aqua_app.app.config["ENHANCED_FOLDER"], "e_ziptest.jpg")
    with open(path, "wb") as f:
        f.write(image_bytes)
    try:
        assert names(client, ["/static/enhanced/e_ziptest.jpg"]) == ["e_ziptest.jpg"]
    finally:
        os.remove(path)
