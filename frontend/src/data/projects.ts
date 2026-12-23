import { sortKey, yearOf, type YearMonth } from '../lib/date';

export type Project = {
  slug: string;
  name: string;
  startDate: YearMonth;
  endDate: YearMonth;
  isSchool: boolean;
  tags: string[];
  shortDescription: string;
  fullDescription: string;
  role?: string;
  githubUrl?: string;
  demoUrl?: string;
};

export const projects: Project[] = [
  {
    slug: 'ai-race-engineer',
    name: 'AI Race Engineer',
    startDate: '2026.11',
    endDate: '2026.12',
    isSchool: false,
    tags: [
      'Python',
      'SQLite',
      'Gemini',
      'OpenAI',
      'UDP',
      'React',
      'TypeScript',
      'WebSockets',
      'Win32 Shared Memory',
      'uPlot',
    ],
    shortDescription:
      'A local real-time AI voice race engineer for sim racing featuring multi-sim telemetry ingestion, Gemini Live / OpenAI Realtime push-to-talk radio, deterministic safety callouts, and a live telemetry web dashboard.',
    fullDescription: `**AI Race Engineer** is a local, low-latency voice race engineer for Windows sim racing that ingests live telemetry at 20 Hz, proactively calls out track hazards, flags, penalties, fuel margins, and tyre wear over the radio, and answers mid-race strategy questions via push-to-talk across **F1 25 / F1 26**, **Assetto Corsa**, **Assetto Corsa Competizione**, **rFactor 2**, **Le Mans Ultimate**, and **Automobilista 2**.

### Multi-Process Telemetry & Canonical Data Pipeline
- **Two-Process SQLite WAL Architecture**: Decouples the 20 Hz \`sampler\` process from the \`app\` (voice engineer and tool harness) process across a shared **SQLite (WAL)** database with strict per-process table ownership, isolating telemetry capture from audio and LLM latency so either process can restart mid-race without dropping samples.
- **Multi-Transport Game Ingestion**: Pluggable \`TelemetryBuffer\` implementations supporting **UDP packet streams** (\`UdpBuffer\` for F1 25/26), **Win32 Shared Memory** (\`ShmBuffer\` with per-block consistency checks, torn-read protection, and stalled-block reopening for AC, rF2, LMU, and AMS2), **Composite Transports** (\`CompositeBuffer\` combining shared memory with ACC's UDP Broadcasting API and an embedded Python 3.3 Assetto Corsa companion app), and deterministic binary \`.rec\` **Session Replay** (\`ReplayBuffer\`).
- **Declarative Decoding & Field Provenance**: Data-driven \`FieldMapDecoder\` mappings and composable \`FrameOverride\` trackers normalize heterogeneous game structs into a game-agnostic \`CanonicalFrame\` with explicit per-field provenance (\`native\`, \`derived\`, \`unavailable\`), allowing downstream event rules and LLM tools to automatically adapt to each simulator's telemetry capabilities.

### Real-Time Voice Radio, Tool Calling & Scheduling
- **Dual Voice Architectures (\`VoiceBackend\`)**: Supports low-latency speech-to-speech WebSocket radio via **Google Gemini Live** and **OpenAI Realtime** (\`RealtimeBackend\` with automatic session resync and custom racing vocabulary hints), alongside a modular **Turn-Based Pipeline** (\`TurnBasedBackend\` combining streaming or batch Gemini, OpenAI, or local GPU **Faster-Whisper** STT; Gemini, OpenAI, **Ollama**, or **OpenRouter** tool-calling LLMs; and sentence-chunked Gemini or local **Piper** ONNX TTS).
- **Strategist vs. Spotter Scheduling**: \`TurnScheduler\` and \`EventPolicy\` split time-critical alerts (flags, penalties, low fuel, damage) handled via instant deterministic pre-synthesized audio callouts from strategic judgment calls (pit windows, tyre degradation, pace, rival gaps) answered by the LLM through 15 capability-filtered harness tools (including \`get_race_summary\`, \`get_tyre_status\`, \`get_fuel_status\`, \`get_pit_rejoin_estimate\`, \`get_gap_to\`, \`get_lap_times\`, and live event subscription controls).
- **Native Win32 Audio & Push-to-Talk**: Low-level Win32 \`waveIn\`/\`waveOut\` audio streaming with an in-memory pre-roll ring buffer, tail padding, adaptive cockpit-noise silence gating, global keyboard hotkeys, and DirectInput/WinMM steering-wheel button bindings with mid-speech barge-in cancellation.

### Local Web Dashboard & Architectural Rigor
- **Live Dashboard & Session Explorer (\`racing-gui\`)**: Local **aiohttp** + **React 18**, **TypeScript**, **Zustand**, and **uPlot** web interface supervising sampler and engineer subprocesses, streaming live standings, tyre/fuel telemetry, radio transcripts, event policy decisions, and circuit track maps, with host-enforced read-only LAN viewer mode (\`@viewer_allowed\`) and Origin/Host DNS-rebinding protection for secondary screens and tablets.
- **Enforced Layering & Golden Snapshot Testing**: Automated architecture tests (\`test_architecture.py\`) enforce package boundaries, zero cross-module private access, and simulator isolation, backed by per-simulator synthetic golden session snapshots (\`tests/golden/\`), \`libclang\` C-header struct layout verification (\`racing-layout-check\`), \`mypy\` static type checking, and strict \`ruff\` complexity budgets.`,
    role: 'Architect, Developed with Claude Code',
    githubUrl: 'https://github.com/HenryShaoR/ai-race-engineer',
  },
  {
    slug: 'openworld',
    name: 'OpenWorld',
    startDate: '2026.08',
    endDate: '2026.11',
    isSchool: true,
    tags: [
      'SOFT3888',
      'FastAPI',
      'React 19',
      'TypeScript',
      'Google Gemini AI',
      'PostgreSQL',
      'Redis',
      'Knowledge Graphs',
      'MDX Editor',
      'Docker',
      'S3/R2',
    ],
    shortDescription:
      'An AI-powered collaborative worldbuilding platform featuring dynamic Gemini tool-calling proposals, structured entity knowledge graphs, version snapshot rollback, and rich MDX lore authoring.',
    fullDescription: `**OpenWorld** is an AI-assisted collaborative worldbuilding platform designed for fiction authors, game designers, and tabletop RPG creators to collaboratively build, connect, and expand rich fictional universes.

As Technical Lead and Project Manager, I coordinated technical integration and releases, architected the backend infrastructure, caching, and access-control layer, and led pull-request code reviews across a seven-person team.

### System Architecture
The application is architected around a high-performance **FastAPI** asynchronous backend paired with a **React 19** and **Vite** frontend, using **PostgreSQL** with connection pooling (\`psycopg_pool\`) for relational entity storage and **Redis** for sliding-window session management and multi-tier rate limiting.

### Generative AI Tool-Calling & Review Pipeline
- **Interactive Proposal Engine**: Powered by Google Gemini (\`google-genai\` SDK) using dynamic Function Calling schemas generated directly from Pydantic definitions.
- **Non-Destructive Workflows**: Rather than directly mutating world state, AI actions return structured proposals (\`create_world\`, \`create_entity\`, \`batch_relation_creation\`, \`patch_world\`). Users can inspect, modify in the editor, or accept proposals individually or in batches.
- **Batch Relationship Generation**: Generates 2-50 semantic relations in a single prompt with automated deduplication, directionality checks, and graph validation.

### Knowledge Graphs & Version Control
- **Entity Relationship Graphs**: Models complex, directed and non-directed semantic relationships between characters, factions, locations, and lore artifacts.
- **Full Snapshot Versioning**: Granular snapshot version control across both worlds (\`/worlds/{id}/versions\`) and entities (\`/entities/{id}/versions\`), providing instant one-click rollback (\`/revert\`) and optimistic concurrency tokens.
- **Collaborative Workspaces**: Role-based access control with in-app notifications for collaborator invitations, review requests, and role permissions.

### Technical Implementation
- **Frontend Lore Studio**: Rich Markdown/MDX authoring powered by \`@mdxeditor/editor\` with live preview and interactive UI components.
- **Security & Caching**: Cookie-based session authentication with Redis sliding expiry (3600s), per-IP and per-email rate limiting, and S3-compatible (AWS S3 / Cloudflare R2) media storage with Pillow validation.
- **Automated Testing**: Self-contained test suite with in-memory service fakes for isolated, deterministic execution.

---

### Live Demo & Preset Accounts
Try exploring the two seeded worlds (**The Shattered Isles of Aethelgard** and **Kepler-9 Deep Orbital**), inspecting their entity knowledge graphs, editing lore in the MDX studio, and testing Gemini AI proposals.

- **Creator Account**: \`demo@openworld.com\` / \`Demo1234!\`

*Demo databases reset daily at \`03:00 UTC\`.*`,
    role: 'Technical Lead & Project Manager',
    githubUrl: 'https://github.com/HenryShaoR/soft3888-open-worlds',
    demoUrl: 'https://openworld.ruihengshao.com',
  },
  {
    slug: 'openbooks',
    name: 'OpenBooks',
    startDate: '2026.08',
    endDate: '2026.11',
    isSchool: true,
    tags: [
      'ELEC5619',
      'Java 21',
      'Spring Boot 4',
      'GraphQL',
      'React 19',
      'TypeScript',
      'Gemini AI',
      'OpenAI',
      'EPUB.js',
      'Stripe API',
      'Flyway',
      'Testcontainers',
      'Redis',
    ],
    shortDescription:
      'A modern full-stack bookstore & review hub featuring Spring Boot 4, dual REST & GraphQL APIs, Gemini/OpenAI book discovery chatbots, in-browser EPUB reader, and camera barcode ISBN scanning.',
    fullDescription: `**OpenBooks** is a full-scale online bookstore and literary review hub supporting new, second-hand, and digital e-book commerce, alongside community reviews, book borrowing, and dispute resolution.

As Developer and Testing Lead, I led the backend architecture design, dual AI chatbot integration, Stripe checkout recovery workflows, and automated Testcontainers integration testing.

### System Architecture
The platform is built on **Java 21** and **Spring Boot 4.1.1** (Gradle), offering a multi-paradigm API layer combining traditional **Spring MVC REST** endpoints with a flexible **Spring GraphQL** query service. Relational data is managed via **PostgreSQL** with **Flyway** schema migrations and **Hibernate/JPA**, backed by **Redis** for distributed caching and session state.

### Key Features
- **In-Browser Digital EPUB Reader**: Integrated reader powered by \`epubjs\`, allowing users to read purchased or borrowed e-books directly in the web browser with custom typography and reading controls.
- **Camera-Based ISBN & QR Scanner**: Real-time barcode and QR code recognition via \`html5-qrcode\`, allowing sellers to scan physical book ISBNs for instant catalog autofill.
- **Dual AI Literary Chatbot**: Intelligent book discovery engine integrating both **Google Gemini GenAI SDK** and **OpenAI Java SDK** to recommend books based on natural language queries, reader preferences, and thematic prompts.
- **Comprehensive E-Commerce Flow**: Full shopping cart, order history, book borrowing mechanics, and secure payment processing via **Stripe Java SDK (v34)** with automated webhook transaction recovery.
- **Administrative Ticket System**: Dedicated dispute resolution workflow for return requests, sell approvals, user moderation, and inventory management.

### Testing & Engineering Standards
- **Integration Testing with Testcontainers**: Automated test suite utilizing **Testcontainers PostgreSQL** to run end-to-end database tests against real containerized PostgreSQL instances.
- **Quality Metrics**: Full test automation using JUnit 5 and **JaCoCo** code coverage reporting.
- **Security**: Time-based One-Time Password (TOTP 2FA) multi-factor authentication (\`dev.samstevens.totp\`) and role-based access control.

---

### Live Demo & Preset Accounts
Browse the 6 seeded catalog editions (\`Designing Data-Intensive Applications\`, \`Clean Code\`, \`Dune\`, \`Project Hail Mary\`, \`A Wizard of Earthsea\`, and \`Sapiens\`), query books via REST or GraphQL, read reviews, try the AI book recommendation chatbot, or inspect admin workflows.

- **Reader Account**: \`demo@openbooks.com\` / \`Demo1234!\`
- **Admin Account**: \`admin@openbooks.com\` / \`Demo1234!\`

*Demo databases reset daily at \`03:00 UTC\`.*`,
    role: 'Developer & Testing Lead',
    githubUrl: 'https://github.com/HenryShaoR/elec5619-open-books',
    demoUrl: 'https://openbooks.ruihengshao.com',
  },
  {
    slug: 'unitrade',
    name: 'UniMarket',
    startDate: '2026.08',
    endDate: '2026.11',
    isSchool: true,
    tags: [
      'ELEC3609',
      'Django',
      'Django Channels',
      'Celery',
      'React 19',
      'TypeScript',
      'WebSockets',
      'Redis',
      'Stripe Connect',
      'PostgreSQL',
      'Docker',
      'TOTP 2FA',
      'Nginx',
    ],
    shortDescription:
      'A secure campus second-hand marketplace powered by Django Channels WebSockets, Celery background workers, Stripe Connect escrow payments, and TOTP 2FA.',
    fullDescription: `**UniMarket** is a peer-to-peer campus marketplace designed specifically for university students to securely buy, sell, and trade textbooks, electronics, and dorm essentials.

As Technical Lead and Full-Stack Developer, I initialized the full-stack project architecture, Docker Compose and CI/CD pipelines, Redis-backed OTP authentication, peer-review ticket moderation, and core marketplace workflows.

### System Architecture
Built with a modular **Django** backend organized into nine domain services (\`accounts\`, \`totp\`, \`storage\`, \`catalog\`, \`chat\`, \`core\`, \`payments\`, \`orders\`, \`moderation\`) and a modern **React 19** / **Tailwind CSS v4** frontend.

### Real-Time Chat & Asynchronous Infrastructure
- **Real-Time Messaging**: Built on **Django Channels** and **ASGI (Daphne)** over Redis channel layers (\`CHANNEL_REDIS_URL\`), enabling low-latency buyer-seller chat, live negotiation, and instant offer updates.
- **Background Task Workers**: **Celery** workers backed by Redis handle time-sensitive tasks, including order reservation timeouts, transactional email verification, and automated notification dispatch.
- **Order Reservation State Machine**: Implements automated 120-minute reservation locks on checkout to prevent double-selling while releasing uncompleted inventory automatically via Celery countdown timers.

### Security, Payments & Governance
- **Student Verification & TOTP 2FA**: Strict university email verification (.edu) with timed verification tokens, paired with Time-based One-Time Password (TOTP) two-factor authentication and QR code setup.
- **Stripe Connect Marketplace**: Full integration with Stripe Connect marketplace architecture, managing payment holds, platform application fees, and secure seller balance transfers.
- **Decentralized Community Moderation**: User-driven reporting and dispute appeal mechanism allowing community dispute reviews rather than relying solely on centralized administrators.
- **Production DevOps**: Fully containerized with Docker Compose; production deployment orchestrated with host **Nginx** reverse proxying static assets and proxying WebSocket traffic.

---

### Live Demo & Preset Accounts
Browse 28 seeded campus listings, test real-time buyer–seller WebSocket chat and offers, inspect active/completed order workflows, or vote on open community moderation reports.

- **Student Accounts** (password \`abcd1234\`): \`alice@uni.edu\`, \`bob@uni.edu\`, \`charlie@uni.edu\`, \`diana@uni.edu\`
- **Admin Account** (password \`abcd1234\`): \`admin@uni.edu\`

*Demo databases reset daily at \`03:00 UTC\`.*`,
    role: 'Technical Lead & Full-Stack Developer',
    githubUrl: 'https://github.com/HenryShaoR/elec3609-uni-market',
    demoUrl: 'https://unimarket.ruihengshao.com',
  },
  {
    slug: 'personal-website',
    name: 'Personal Website',
    startDate: '2026.09',
    endDate: 'Present',
    isSchool: false,
    tags: ['React', 'Vite', 'TypeScript', 'Tailwind CSS'],
    shortDescription:
      'This portfolio website — built with a minimalist light aesthetic, glassmorphism effects, and smooth animations.',
    fullDescription: `Welcome to my personal portfolio website! It serves as a central hub showcasing my academic projects, software engineering experience, and personal interests.

### Design Philosophy
The site was designed with a **minimalist light aesthetic**, heavily featuring modern UI trends like glassmorphism effects and smooth, staggered animations. The background features dynamic, floating mesh blobs that give the site an organic feel.

Built from the ground up using **React**, **TypeScript**, **Vite**, and **Tailwind CSS v4**.`,
    role: 'Sole Developer',
    githubUrl: 'https://github.com/HenryShaoR/HenryShaoR.github.io',
    demoUrl: '/',
  },
  {
    slug: 'lima',
    name: 'Lima',
    startDate: '2025.01',
    endDate: '2026.01',
    isSchool: false,
    tags: [
      'Google Gemini Live',
      'OpenAI Realtime',
      'React',
      'TypeScript',
      'Express.js',
      'Supabase',
      'AWS Elastic Beanstalk',
      'Cloudflare Pages',
      'WebAssembly/FFmpeg',
      'SAML 2.0 SSO',
      'Recharts',
      'Redis',
    ],
    shortDescription:
      'An enterprise AI speaking and assessment platform with Gemini Live / OpenAI Realtime voice engines, CEFR examination rubrics, Recharts analytics, and automated rollback CI/CD.',
    fullDescription: `**Lima** is an enterprise AI-assisted language learning and assessment platform delivering real-time interactive spoken dialogue training and CEFR-aligned examinations for international schools and language institutes worldwide.

As Co-Founder and Full-Stack Lead, I architected the real-time AI audio pipeline, CEFR assessment framework, database schema, and automated zero-downtime cloud infrastructure.

### Multimodal Real-Time AI Audio Pipeline
- **Real-Time Conversational AI**: Direct integration with **Google Gemini Live** (\`@google/genai\`) and **OpenAI Realtime API** for low-latency, natural conversational speaking practice with dynamic audio streaming.
- **Client & Server Audio Processing**: In-browser audio capture with \`MixedAudioRecorder\`, WebAssembly-based FFmpeg (\`@ffmpeg/ffmpeg\`) for client-side resampling, and server-side conversion via \`fluent-ffmpeg\`.
- **Interactive 3D Visualizer**: Custom 3D WebGL reactive visualizer orb (\`Orb.tsx\` using \`ogl\`) that dynamically responds to microphone amplitude, user speech cadence, and AI speaking states.

### Examination Engine & Pedagogical Analytics
- **CEFR-Aligned Assessment Hub**: End-to-end examination engine evaluating Speaking, Listening, Reading, and Writing against international CEFR criteria with rubric-driven automated feedback.
- **Teacher Copilot**: AI-assisted lesson planning panel (\`TeacherCopilotPlanningChat\`) that generates personalized curriculum suggestions and homework tasks based on class performance.
- **Visual Analytics Dashboard**: Comprehensive learning metrics visualized via **Recharts**, including CEFR progression trajectories, multi-dimensional skill radars, error taxonomy trends, and cohort score distributions.

### Enterprise Identity, DevOps & Zero-Downtime Rollback
- **Enterprise SAML 2.0 & OAuth**: Single Sign-On integration supporting institutional school federation login via SAML 2.0 (\`@node-saml/passport-saml\`) and Supabase Auth.
- **Internationalization (i18n)**: Native multilingual support across English, Hebrew, Russian, and Chinese (with automated Traditional/Simplified conversion via \`opencc-js\`).
- **Resilient CI/CD Pipeline**: GitHub Actions workflow deploying frontend assets to **Cloudflare Pages** and backend to **AWS Elastic Beanstalk** using AWS OIDC. Features an automated two-tier rollback mechanism that instantly triggers Cloudflare API rollbacks and EB environment version rollbacks if health checks fail.`,
    role: 'Co-Founder & Full-Stack Lead',
    demoUrl: 'https://limalabs.io/',
  },
  {
    slug: 'mushroom-detection',
    name: 'Mushroom Detection',
    startDate: '2025.03',
    endDate: '2025.05',
    isSchool: true,
    tags: [
      'ENGG2112',
      'PyTorch',
      'Ultralytics YOLOv8',
      'Computer Vision',
      'Scikit-learn',
      'OpenCV',
      'Pandas',
      'CUDA',
      'Python',
      'Machine Learning',
    ],
    shortDescription:
      'A three-pillar computer vision and ML pipeline combining fine-tuned YOLOv8 object detection, species classification, and tabular toxicity verification.',
    fullDescription: `**Mushroom Detection & Classification** is an end-to-end machine learning and computer vision pipeline designed to locate wild fungi in natural imagery, classify their species, and verify toxicity through botanical attributes.

As Lead ML Engineer, I architected the three-stage detection, classification, and toxicity verification pipeline, data preprocessing workflows, and pretrained model releases.

### Three-Pillar Machine Learning Pipeline
1. **Object Detection (\`model_det\`)**: Fine-tuned **Ultralytics YOLOv8** detection model (\`det.pt\`) that locates mushroom caps in field photographs. Crucially, the model was trained with negative background sampling (incorporating extensive datasets of tree bark, soil textures, and plant leaves) to suppress false positives in dense woodland environments.
2. **Species Classification (\`model_cls\`)**: Fine-tuned **YOLOv8** classification model (\`cls.pt\`) trained on multi-class fungi imagery to identify specific taxonomic species.
3. **Attribute Edibility Verification (\`model_lr\`)**: Tabular machine learning model built with **scikit-learn** and trained on the UCI Mushroom dataset. Validates non-visible morphological attributes (odor, gill attachment, spore print color, habitat) to provide critical safety verification against toxicity.

### Technical Implementation
- **Deep Learning Frameworks**: Built using **Python 3**, **PyTorch 2.9** with CUDA 13 GPU acceleration, and **Ultralytics YOLOv8**.
- **Data Engineering**: Automated image cleaning, YOLO format bounding box conversion, and feature normalization using **OpenCV (\`opencv-python\`)**, **Pandas**, and **NumPy**.
- **Model Deployment**: Model serialization using Joblib and Cloudpickle, with pretrained weights published via GitHub Releases.

---

### Live Demo
Try the interactive hybrid AI demo directly in your browser using **ONNX Runtime Web** (Lite YOLOv8 detection + 169-species classification on uploaded photos or live camera), or capture a frame for full-resolution **Server XL** inference and 13-feature **Logistic Regression** edibility scoring.`,
    role: 'Lead ML Engineer',
    githubUrl: 'https://github.com/HenryShaoR/mushroom-classification',
    demoUrl: '/projects/mushroom-detection/demo',
  },
  {
    slug: 'oatext',
    name: 'OAText',
    startDate: '2024.10',
    endDate: '2025.02',
    isSchool: false,
    tags: [
      'React',
      'TypeScript',
      'Express.js 5',
      'MongoDB',
      'WebSockets',
      'Tailwind CSS',
      'Jest',
      'Supertest',
      'Zod',
      'Vite',
    ],
    shortDescription:
      'A full-stack reading and publishing platform featuring an authoring studio with client-side image compression, real-time WebSocket chatrooms, and Express 5 REST APIs.',
    fullDescription: `**OAText** is an online reading, writing, and community publishing platform where authors can compose and publish original literature, and readers can bookmark stories and interact via real-time chatrooms.

I built the real-time WebSocket chat system, serialized multi-chapter publishing and reading workflows, account management, and comprehensive API and data dictionary specifications.

### Architecture & System Overview
Built as a decoupled client/server architecture orchestrated via a unified top-level \`Makefile\` (\`make -j2\`), connecting a **React 18** / **TypeScript** frontend with a modern **Express 5.0** and **MongoDB** backend.

### Key Capabilities
- **Authoring Studio**: Dedicated publishing interface (\`WritingPage\`) allowing authors to draft multi-chapter works, categorize by genres, and upload cover artwork with automatic client-side compression via \`browser-image-compression\`.
- **Reader Hub**: Personalized library management (\`LibraryPage\`, \`ReadingPage\`) with saved bookmarks, configurable reading typography, and paginated chapter navigation.
- **Real-Time Community Chat**: Built with native WebSockets (\`ws\` on the backend, custom \`WebSocketContext\` on the frontend) providing persistent chatrooms, instant messaging between readers, and live discussion.
- **Account Security**: Secure authentication flow with custom CAPTCHA verification, email verification tokens, encrypted session cookies (\`crypto-js\`), and Zod schema validation.

### Engineering & Quality Assurance
- **Express 5 REST APIs**: Modular service routing separating articles, chatrooms, user accounts, and email verification.
- **Comprehensive API & Data Dictionaries**: Includes complete system specifications documented in \`OAText API Dictionary.xlsx\` and \`OAText Data Dictionary.xlsx\`.
- **Automated Testing Suite**: Unit and integration test coverage implemented using **Jest 29**, Babel, and **Supertest**.

---

### Live Demo & Preset Accounts
Read the seeded articles (\`Designing Resilient Real-Time Systems\` and \`Welcome to the OAText Author Studio\`), draft and publish new stories in the Authoring Studio, bookmark articles to your library, or open two sessions (\`demo-author\` and \`demo-reader\`) to test live WebSocket chat.

- **Author Account (\`demo-author\`)**: \`demo@oatext.com\` / \`Demo1234!\`
- **Reader Account (\`demo-reader\`)**: \`reader@oatext.com\` / \`Demo1234!\`

*Demo databases reset daily at \`03:00 UTC\`.*`,
    role: 'Full-Stack Developer',
    githubUrl: 'https://github.com/HenryShaoR/oatext',
    demoUrl: 'https://oatext.ruihengshao.com',
  },
  {
    slug: 'citadel-game',
    name: 'Citadel Game',
    startDate: '2025.09',
    endDate: '2025.10',
    isSchool: true,
    tags: [
      'INFO1113',
      'Java',
      'OOP',
      'Design Patterns',
      'JSON Serialization',
      'Game AI',
      'Gradle',
      'UML Modeling',
    ],
    shortDescription:
      'A Java-based Citadels board game featuring polymorphic character & district hierarchies, GameObject JSON state save/load serialization, and heuristic AI players.',
    fullDescription: `**Citadel Game** is a complete Java software implementation of the classic *Citadels* strategy board game, developed with an emphasis on Object-Oriented Programming (OOP) principles, clean software design patterns, and automated testing.

### Software Architecture & Design Patterns
- **\`GameObject\` Serialization Interface**: Implements a uniform state serialization contract (\`exportJSON()\`, \`loadJSON(JSONObject)\`, \`generateStub()\`) across all game entities. Enables full game state saving and restoring to and from structured JSON files, supporting mid-round session persistence.
- **Polymorphic Card Hierarchy**: Abstract \`Card\` superclass extended by:
  - \`DistrictCard\`: Color classifications (Noble, Religious, Trade, Military, Unique), construction gold costs, and unique purple district ability mechanics (such as the Museum with card-tucking counters, Laboratory, and Smithy).
  - \`CharacterCard\`: 8 sequential rank roles with turn abilities (Rank 1 Assassin, Rank 2 Thief, Rank 3 Magician, Rank 4 King, Rank 5 Bishop, Rank 6 Merchant, Rank 7 Architect, Rank 8 Warlord).
- **Polymorphic Player Hierarchy**: Abstract \`Player\` class extended by:
  - \`HumanPlayer\`: Interactive command-line interface handling turn commands (\`build\`, \`action\`, \`info\`, \`end\`).
  - \`ComputerPlayer\`: Autonomous rule-based AI heuristic engine that analyzes player scores, hand sizes, and gold reserves to draft optimal character roles, prioritize district construction, and target leading opponents.

### Rules Engine & Build Automation
- **End-Game Scoring & Rules Engine**: Accurate scoring calculation evaluating base district costs, complete city bonuses (first finisher vs subsequent finishers), and all-five-colors diversity bonuses.
- **Build & Quality Engineering**: Managed via **Gradle** with automated test suites verifying edge-case rule enforcement and character interactions; architectural modeling verified via comprehensive UML class and sequence diagrams.

---

### Live Demo
Play an interactive match against 3–6 heuristic AI opponents directly in the browser via an \`xterm.js\` web terminal backed by an isolated ephemeral Docker container (\`256 MB RAM\`, \`network: none\`), complete with an in-page Help reference for CLI input formats and game rules and live mid-game JSON state serialization (\`save demo.json\` / \`load demo.json\`).`,
    role: 'Sole Developer',
    githubUrl: 'https://github.com/HenryShaoR/info1113-citadels',
    demoUrl: '/projects/citadel-game/demo',
  },
  {
    slug: 'pointerpro-animate-service',
    name: 'PointerPro Animate Service',
    startDate: '2026.04',
    endDate: '2026.06',
    isSchool: true,
    tags: [
      'COMP2017',
      'C',
      'POSIX Threads',
      'IPC / Named Pipes',
      'Thread Pool',
      'Systems Programming',
      'Valgrind',
    ],
    shortDescription:
      'A high-performance concurrent C animation server featuring bidirectional FIFO IPC, custom worker thread pool, custom promise state machine, and libanimate MP4 rendering.',
    fullDescription: `**PointerPro Animate Service** is a high-performance concurrent client-server animation engine written in C, allowing multiple concurrent client processes to collaborate on a shared graphics canvas in real time.

### Low-Level Systems Architecture
- **Bidirectional Inter-Process Communication (IPC)**: Engineered with **Linux Named Pipes (FIFOs)** using custom protocol channels (\`c2s\` client-to-server and \`s2c\` server-to-client) per connected client session, managed through dedicated file descriptor tracking.
- **Custom POSIX Thread Pool**: Built from scratch using \`pthread_mutex_t\` and \`pthread_cond_t\` condition variables to dispatch incoming client drawing operations across worker threads without blocking communication threads.
- **Custom Promise State Machine**: Implements an asynchronous promise state transition system (\`enum promise_state { PENDING, RUNNING, EFFECTIVE, RESOLVED }\`) to handle deferred command execution and cross-client synchronization.

### Graphics Canvas & Synchronization
- **Multi-Layered Shared Canvas**: Thread-safe canvas data structure managing coordinate-based sprite placement, layer reordering, and multi-user modifications.
- **Barrier Synchronization**: Utilizes execution barriers (\`barrier_issued\`) to coordinate atomic frame rendering across concurrent editors, preventing race conditions during canvas modifications.
- **Video Rendering with \`libanimate\`**: Integrates with the \`libanimate\` library to rasterize sprite frames and encode finished animations into MP4 video outputs.

### Systems Rigor & Memory Safety
- **Signal Handling & Graceful Teardown**: Intercepts \`SIGINT\` and \`SIGTERM\` signals via \`server_shutdown.c\` to unlink named pipes, gracefully terminate worker threads, and deallocate all heap structures.
- **Zero Memory Leaks**: Enforces strict memory management with custom doubly linked lists and pointer arithmetic, verified leak-free under **Valgrind** with compilation under \`-Wall -Wextra\`.

---

### Live Demo
Configure \`pool_size\` and \`users.txt\`, run \`animate_server\` alongside multiple concurrent \`animate_client\` terminals inside an isolated Docker sandbox communicating over POSIX signals and named FIFOs, upload custom sprites (auto-converted to ARGB32 BMPv5), and stream generated FFmpeg MP4 animations right in your browser.`,
    role: 'Sole Developer',
    githubUrl: 'https://github.com/HenryShaoR/comp2017-p2',
    demoUrl: '/projects/pointerpro-animate-service/demo',
  },
  {
    slug: 'weed-detection-yolov8',
    name: 'Weed Detection Research (Slim-neck YOLOv8)',
    startDate: '2023.05',
    endDate: '2023.10',
    isSchool: false,
    tags: [
      'YOLOv8',
      'Computer Vision',
      'Object Detection',
      'GSConv',
      'Slim-neck',
      'Data Augmentation',
      'Research Paper',
    ],
    shortDescription:
      'A research project optimizing YOLOv8 with Slim-neck (GSConv & VoV-GSCSP) for real-time agricultural weed detection, achieving 0.959 mAP@0.5 at 1.6 ms inference.',
    fullDescription: `**Weed Detection Research (Slim-neck YOLOv8)** is a computer vision research paper investigating lightweight, high-accuracy real-time weed detection to support mechanized agricultural weed control.

### Research Motivation & Contribution
Manual weeding is labor-intensive and error-prone, while standard deep learning detectors often trade off too much inference speed or model size for field deployment. As a co-author involved across the full research lifecycle—from architecture modification and dataset augmentation to training, benchmarking, and manuscript preparation—we optimized **YOLOv8** using a **Slim-neck** design to improve both detection accuracy and inference efficiency.

### Architecture Optimization (Slim-neck)
- **GSConv Modules**: Replaced standard convolutions in the YOLOv8 neck with **GSConv** (combining standard convolution, depthwise separable convolution, and channel shuffle) to preserve channel-level feature connections while reducing computational complexity.
- **VoV-GSCSP Aggregation**: Integrated **VoV-GSCSP** cross-stage partial neck blocks built on GSConv bottlenecks to streamline feature fusion and accelerate hardware-friendly inference.

### Dataset & Augmentation Pipeline
- **Multi-Condition Dataset**: Curated ~2,500 images across 9 crop and weed classes (weed, corn, sedge, *Chenopodium album*, *Cirsium setosum*, lettuce, radish, beet, and carrot), split 60/20/20 (1,390 train / 595 val / 523 test) across day/night lighting, varied soil backgrounds, and dense multi-plant scenes.
- **Robustness Augmentation**: Applied targeted blur, brightness, saturation, and contrast perturbations to mitigate overfitting and maintain detection reliability under noisy or distorted field conditions.

### Experimental Results & Benchmarking
Evaluated on an NVIDIA GeForce RTX 4090 (640×640 input, 20 epochs, batch size 32) against **YOLOv5**, **YOLOv7**, and baseline **YOLOv8**:
- **Accuracy**: Achieved **0.959 mAP@0.5**, **0.72 mAP@0.5-0.95**, **0.97 Precision**, and **0.904 Recall** on the augmented test benchmark, outperforming all baseline models.
- **Speed**: Reduced inference latency to **1.6 ms** per image (over 2× faster than baseline YOLOv8 at 3.5 ms and over 5× faster than YOLOv5 at 8.9 ms).`,
    role: 'Co-Author',
    demoUrl: 'https://doi.org/10.1109/CAC59555.2023.10452047',
  },
];

/** Returns projects sorted newest-first by start date. */
export function getProjectsSorted(): Project[] {
  return [...projects].sort((a, b) => sortKey(b.startDate) - sortKey(a.startDate));
}

/** Group projects by year of start date, newest year first (input order kept within a year). */
export function groupProjectsByYear(list: Project[]): [string, Project[]][] {
  const map = new Map<string, Project[]>();
  for (const p of list) {
    const year = yearOf(p.startDate);
    if (!map.has(year)) map.set(year, []);
    map.get(year)!.push(p);
  }
  return [...map.entries()].sort(([a], [b]) => Number(b) - Number(a));
}
