# LED Lamp

The historical lamp design called for 21 printed parts and eight separate fit coupons. The lamp uses one 15 V input and one LED board.

This repository preserves two scripts alongside the documentation. `enclosure/generate.py` models the enclosure using the earlier Board P geometry. Fit with the current P15 r1 input module remains unverified. `enclosure/verify_exports.py` checks the print and assembly archives.

The repository lacks the Board L and Board P layouts, the board placement checker, the enclosure guide and manifest, and the STL and STEP archives. The scripts alone cannot reproduce or verify the assembly.

SHA-256 checks confirmed that both scripts match the historical source byte for byte. The migration ran neither script and produced no native CAD exports. Assembly fit and production readiness remain unverified.

[Historical source revision](https://github.com/Takazudo/zudo-pd/tree/f700caa21759c2ef99a6296e100664f996eb4b43) · [Repository](https://github.com/Takazudo/zudo-led-lamp)

The reserved documentation origin is `https://zudo-led-lamp.zudolab.dev`. Production deployment is disabled pending reviewed activation.

## Local documentation checks

Use Node 26.15.1 and pnpm 11.5.2.

```sh
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm check
pnpm build
pnpm check:links
node --test scripts/deployment.test.mjs
export GITHUB_SHA="$(git rev-parse HEAD)"
echo "$GITHUB_SHA" > doc/dist/revision.txt
pnpm exec cf deploy ./doc/dist --dry-run --no-provision
node scripts/verify-site.mjs
```

These checks cover local documentation only. Circuit validation and publication review remain separate.

## Documentation deployment

Pull requests and main pushes validate the public build without Cloudflare credentials. Main pushes archive the checked site. Once enabled, the production job verifies the archive checksum, compares every prebuilt asset with the archive contents, checks the current main revision and publishes to `zudo-led-lamp-docs`. Only the publish step reads `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` from `zudo-led-lamp-docs-production`. The custom domain must already be bound. CI never provisions DNS.

Before removing the production guard, confirm the protected environment, domain, Worker identity and API metadata with the operator. A placeholder without a known revision fails closed. Review its exact deployment and version IDs and handle the initial transition in the activation PR. Never override a conflict or traffic split. After publication, CI checks the homepage, project page, assets, missing-page response and `/revision.txt` against the checked files. For rollback, coordinate restoration of the previous verified Worker version with the operator and reconcile remote state before resuming.

## Template provenance

The documentation host adapts the [default template](https://github.com/Takazudo/zudo-circuit-doc/tree/1a1fa15921cb7e6af1da392a58ef82775b356af1/packages/create-zudo-circuit-doc/templates/default). Its MIT notice is preserved in [LICENSE.template](LICENSE.template). This notice covers the template materials only.
