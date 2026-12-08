# Install the profile

1. Open the public `Nitinnovate/Nitinnovate` repository. Copy the contents of the extracted `Nitinnovate` folder into the repository root, including `.github` and `assets`. The new `README.md` belongs beside those directories. Review and commit the changes to the default branch.
2. Open **Actions → Refresh profile artwork → Run workflow**. Select the default branch and click **Run workflow**. Committing the workflow to `main` also starts the first run automatically.
3. Once the run turns green, select the `output` branch in the repository. It should contain `overview.svg`, `activity.svg`, `github-contribution-grid-snake.svg`, and `github-contribution-grid-snake-dark.svg` at the root. Refresh the profile. GitHub can cache images for a few minutes.

The workflow refreshes the four images daily at **03:17 UTC (08:47 IST)**. GitHub may queue scheduled runs. It uses the temporary token GitHub issues for the job. The workflow requests the repository write permission it needs to publish to `output`. If your repository has rules for that branch, they must allow the workflow to create or update it.

## Artwork and data

- `assets/projects/` contains six self-contained SVG cards. Each background draws on the corresponding project’s landing page. Plant Paradise links to its source, and the project index also links to the live shop.
- `assets/tech-stack.svg` displays HTML, CSS, JavaScript, React, Node.js and Python. This panel ships with the README.
- `assets/snapshot/` contains the initial dashboard and both snake images built from the public calendar on 8 December 2026. Open these files directly for an offline preview. On GitHub, the profile's picture elements select the published `output` URLs. Those URLs become available after the first successful run.
- `.github/scripts/dashboard.mjs` uses GitHub’s REST and GraphQL APIs with Node’s built-in libraries. A failed API or snake generation step leaves the previous successful output intact.
- Platane/snk generates the daily light and dark snakes. GitHub serves the remaining illustrations directly from your repository. The stack icons come from Skill Icons.
- The contact links come from the public portfolio. The optional Instagram slot is an HTML comment in `README.md`.
