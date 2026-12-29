# AquaVision

**Fixes underwater photos and video on a normal CPU.** Water swallows red light and adds haze. AquaVision works out what went wrong with a photo and repairs that.

[Live demo](https://huggingface.co/spaces/mark2423432/AquaVision)

[![CI](https://github.com/thribhuvan003/AquaVision-Web/actions/workflows/ci.yml/badge.svg)](https://github.com/thribhuvan003/AquaVision-Web/actions/workflows/ci.yml)

![AquaVision home page with a before and after slider](docs/screenshot.png)

No account, GPU or paid AI service is needed.

## What it does

- **Photos:** pick a photo or a sample, compare before and after, switch between three strengths, and download as JPG, PNG or TIFF.
- **Video:** frame-by-frame repair with a progress bar.
- **Batch:** several photos in, one ZIP out.
- **API:** `POST /api/v1/enhance`. The docs are at `/api_docs` in the running app.

## How it works

![AquaVision architecture](docs/architecture.svg)

1. A small MobileNetV2 model sorts the photo into one of nine problems, such as blue tint, haze, low light or blur.
2. OpenCV and NumPy steps matched to that problem restore colour, contrast and detail.
3. If the first pass barely changed the photo, a second one runs.

## Results

| Metric | Photos | Before | After |
| --- | --- | --- | --- |
| UCIQE, colour and contrast | 14 real | 18.81 | **30.70** |
| UIQM, overall underwater quality | 14 real | **1.96** | 1.69 |
| PSNR against the clean original | 12 simulated | 9.97 dB | **13.55 dB** |
| SSIM against the clean original | 12 simulated | 0.705 | **0.751** |

Higher is better. UIQM falls, so the two no-reference scores disagree. The simulated set compares against a known clean photo, and there both scores improve. Run it yourself with `python -m benchmark.run`; the photos are in [`benchmark/images`](benchmark/images).

## Run locally

Python 3.10 or newer.

```bash
git clone https://github.com/thribhuvan003/AquaVision-Web.git
cd AquaVision-Web
python -m venv .venv
source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env           # set SECRET_KEY
python app.py
```

Open `http://127.0.0.1:5000`. For the tests, run `pip install -r requirements-dev.txt` and then `pytest`.

## Repository layout

| Path | Contents |
| --- | --- |
| [`app.py`](app.py) | Flask routes and the repair pipeline |
| [`templates`](templates), [`static`](static) | Pages, styles and scripts |
| [`benchmark`](benchmark) | Photos, metrics and results |
| [`tests`](tests) | Route, pipeline and editor tests |
| [`research`](research) | Deep learning models tried earlier. The app does not use them |
| [`scripts`](scripts) | Hugging Face deploy |

[MIT License](LICENSE)
