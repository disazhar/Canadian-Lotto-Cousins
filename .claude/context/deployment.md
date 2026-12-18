# Deployment
- Local: `node scripts/serve.mjs`, then http://127.0.0.1:8080
- Publish: push to `main`; `.github/workflows/update-and-deploy.yml` tests and deploys `site/`.
- One-time: repository Settings > Pages > Source = GitHub Actions. Secret `RAPIDAPI_KEY` for automatic results; optional variables `RAPIDAPI_HOST`, `LOTTIZEN_API_URL`.
- Rollback: `git revert` and push.
