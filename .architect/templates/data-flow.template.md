# Data Flow

Status: Draft | Date: YYYY-MM-DD

## Diagram

```mermaid
flowchart TD
    User(["User"])
    UI["src/ui/App"]
    Core["src/core/domain"]
    Client["src/workers/client"]
    Worker["src/workers/process.worker"]
    Store["src/storage/db (IndexedDB)"]
    Url["src/storage/url-state"]
    FS["File import / export"]

    User -->|"interacts"| UI
    UI -->|"commands"| Core
    Core -->|"heavy task request"| Client
    Client -->|"typed message + transferables"| Worker
    Worker -->|"progress / result"| Client
    Client -->|"promise resolves"| Core
    Core -->|"persist"| Store
    Store -->|"load on start"| Core
    Core -->|"state update"| UI
    UI <-->|"share link"| Url
    User -->|"drop / download"| FS
    FS --> Core
```

## Legend
| Node | Module | Responsibility |
|---|---|---|
| UI | `src/ui/` | Rendering and input only |
| Core | `src/core/` | Pure domain logic and state |
| Client / Worker | `src/workers/` | Off-main-thread compute via typed protocol |
| Store / Url | `src/storage/` | Persistence adapters |

## Offline path (if PWA)
```mermaid
sequenceDiagram
    participant B as Browser
    participant SW as Service Worker
    participant C as Cache API
    B->>SW: fetch asset
    SW->>C: match request
    C-->>SW: cached response
    SW-->>B: response (no network)
```

> Replace the sample nodes with the real modules of this project. Remove sections that do not apply.
