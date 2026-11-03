# youtube-3d-pipeline

An experiment for 3D explainer videos.

This repo is a copy of the `youtube-shorts-pipeline` code as it was on the day this repo was created (commit 6175512 in the original repo). It is a starting point for trying 3D explainer videos. Changes made here do not go back to the original repo.

## What is different from the original

- **No schedule.** Nothing runs automatically. Every workflow in `.github/workflows/` is started by hand from the Actions tab (Run workflow).
- **No secrets.** No API keys, YouTube tokens or other secrets are configured in this repo. Any workflow or script that needs them will fail until they are added on purpose.
- **Empty queue.** The `queue/` folders are empty, apart from `.gitkeep` placeholder files and an empty `variation_history.json` (`[]`).
- **Extra render test.** `render_test/` and `.github/workflows/render_test.yml` hold a separate, manual-only test that renders a full 61-second video and uploads it as a workflow artifact.

## Running tests locally

Tests are in `tests/` and use Python's built-in `unittest`. See `references/setup.md` for the Python setup.
