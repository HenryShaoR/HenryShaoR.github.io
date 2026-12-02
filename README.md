# ruihengshao.com

Personal website and project showcase, including three live, sandboxed project demos.

| Part | Stack | Path |
|---|---|---|
| Site | React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7 | `frontend/` |
| Demo backend | FastAPI, Docker CLI, ONNX Runtime | `backend/` |
| Deploy | GitHub Actions → Oracle VM (rsync + docker compose) | `.github/workflows/deploy.yml` |

## Frontend layout (`frontend/src`)

```
config/site.ts        site name, navigation and social links (single source)
data/                 projects, education, skills, hobbies (content only)
pages/                top-level routes, thin and data-driven
components/
  layout/             Navbar, Footer
  ui/                 PageContainer, links, Switch, Button, Notice
  demo/               DemoPage shell, Modal, TerminalWindow, CommandGroupList
demos/
  registry.ts         slug → lazily loaded demo; routes are generated from it
  citadels/           xterm terminal for the Citadels Java CLI
  comp2017/           multi-tab terminals for the PointerPro C server/clients
  fungi/              live camera (browser Lite ONNX) + server XL analysis
lib/                  framework-free helpers: DemoSocket, date, fungi/*, ...
```

Each demo follows the same shape: `protocol.ts` (typed messages), a `use…Session`
hook that owns transport and state, and presentational components.

**To add a demo:** create `demos/<name>/<Name>Demo.tsx`, register it in
`demos/registry.ts`, and point the project's `demoUrl` at `/projects/<slug>/demo`.

## Backend layout (`backend/app`)

```
main.py               create_app(): mounts every demo module + /api/health
core/                 shared building blocks
  pty_process.py      PtyProcess: subprocess on a PTY with async output
  sandbox.py          DockerSandbox / ContainerLimits: Docker CLI wrapper
  ws.py               WsChannel (locked JSON sends), MessageRouter (type → handler)
  registry.py         SessionRegistry: capacity-limited live sessions
  validation.py       SafeFilename whitelist validator
demos/
  citadels/           CitadelsDemo → CitadelsSession (+ SaveStore)
  comp2017/           Comp2017Demo → Comp2017Session → TerminalTab, Comp2017Workspace, media helpers
  fungi/              FungiDemo → FungiAnalyzer (CapDetector, SpeciesClassifier, EdibilityLrm)
```

Each demo is a class that owns its `APIRouter`, config dataclass and session registry.

## Local development

```bash
# Backend (needs Docker and the runner images for the terminal demos)
cd backend
python -m venv .venv && .venv/bin/pip install -r requirements-dev.txt
.venv/bin/uvicorn app.main:app --reload        # http://localhost:8000
.venv/bin/python -m pytest                     # no Docker needed

# Frontend (proxies /api and /ws to :8000)
cd frontend
npm ci
npm run dev
npm run lint && npm test && npm run build
```

### Tests

- **Backend (`backend/tests`, pytest).** Covers the core building blocks, including a real PTY. Demo sessions run against fake sandbox, PTY and channel objects from `conftest.py`. HTTP and WebSocket contracts go through `TestClient`. Parity tests check constants that are duplicated in the frontend. Every bug fix ships with a regression test. A known but unfixed bug can be pinned with a strict `xfail` test: `xfail_strict = true` makes the suite fail once the bug is fixed, as a reminder to remove the marker.
- **Frontend (`*.test.ts` next to the code, Vitest).** Covers pure logic: date, ARGB and save-file helpers, NMS/decoding, the COMP2017 session reducer and tab layout, and the API clients with a mocked `fetch`. `DemoSocket` is tested with a fake WebSocket and fake timers. Data-integrity checks include one that each demo in the registry matches its project's `demoUrl`.

The fungi XL models are read from `backend/models/` (or `$FUNGI_MODELS_DIR`). The runner
images (`citadels-runner`, `comp2017-runner`) are built from private repositories in CI;
see `.github/workflows/deploy.yml`.
