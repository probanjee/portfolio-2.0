# Prosun Banerjee — AI Security Startup × Premium Systems Portfolio

[![React](https://img.shields.io/badge/React-18.3.1-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://reactjs.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4.11-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4.15-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion](https://img.shields.io/badge/Framer_Motion-11.11.17-0055FF?style=for-the-badge&logo=framer&logoColor=white)](https://framer.com/motion)
[![Vitest](https://img.shields.io/badge/Vitest-1.6.0-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)](https://vitest.dev/)

A modern, security-focused developer portfolio for **Prosun Banerjee** — Computer Science Engineering undergraduate specializing in **C/C++ systems engineering, full-stack web applications, API design, and cybersecurity telemetry**.

---

## ✨ Recent Updates

- **Projects Showcase & Live Preview Thumbnails**
  - Added clickable `16:9` preview thumbnails in `ProjectCard.jsx` opening each project's live deployment (`demoLink`) in a new tab (or its Case Study page when no live URL exists) with a `Live Preview` hover overlay.
  - Rearranged the Projects grid into a balanced **2 + 2 + 1** layout (`SQLSense` & `APIFORGE` on row 1, `VIGILANCE` & `Secure Cryptographic File Engine` on row 2, `KINETIQ` centered on row 3 at matching card width).
  - Added project slogans rendered directly below card titles and case study hero headings.
  - Replaced the **SQLSense** thumbnail with the clean SQL Examples screenshot (`sqlsense-preview.jpg`), added **APIFORGE** (`apiforge-preview.jpg`), **Secure Cryptographic File Engine** (`file-encryption-preview.png`), and **KINETIQ** (`kinetiq-preview.jpg`).
- **KINETIQ — Full Tech Stack & Simulated Architecture Walkthrough**
  - Renamed `Heuristic Adaptive Workout App` → **`KINETIQ - Adaptive fitness Application`** with slogan *"veni, vidi, vici"*.
  - Replaced outdated Python / `Win10toast` / `JSON DB` descriptions, tags, and metrics across `portfolioData.js`, `ProjectDetails.jsx`, and `ProsenjitChatbot.jsx` with the actual stack (React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, tRPC 11, Express 4, Neon Serverless PostgreSQL, Drizzle ORM 0.44, `jose` 6 JWT, OWASP `scrypt`, Cloudflare Turnstile, Nodemailer 11, Gemini / AI Gateway, Web Speech API, Service Worker PWA, Vitest 2, GitHub Actions CI, Vercel).
  - Added a **`05 / Tech Stack Breakdown`** table inside the KINETIQ Case Study and labeled the interactive concept selector as illustrative.
  - Added **`KinetiqArchitectureVideo.jsx`** — an interactive, video-style animated SVG packet-flow walkthrough of the KINETIQ system architecture (8 scenes, glowing data packets, play/pause/previous/next/replay, draggable timeline scrubber, `0.75x`/`1x`/`1.5x` speed, loop toggle, clickable chapter chips, dark/light theme support, and `prefers-reduced-motion` awareness).
- **Project Branding Updates**
  - Renamed `Dynamic API Middleware Generator` → **`APIFORGE`** with slogan *"Design API specs and generate verified backends"*.
  - Added **`SQLSense`** slogan *"Read any SELECT query in plain English"*.
- **Certification Section**
  - Filterable Credentials grid (`All`, `AI & Cloud`, `Cybersecurity & IP`, `Programming & Data`) with a dynamic count pill and multi-page **`CertificateLightbox`** modal.
  - Added the **OpenAI · GeeksforGeeks — Build with Codex** certificate (`openai-gfg-build-with-codex.jpg`, `1206×863`).
- **Contact Delivery Pipeline**
  - Keeps server-side `/api/contact` as primary (Resend API primary, Gmail/SMTP fallback via Nodemailer) with validation, honeypot protection, origin checks, and rate limiting.
  - Added automatic **Web3Forms** `FormData` fallback (`contactClient.js`) when `/api/contact` is unconfigured (`503`) or unavailable (`500`/`404`/network error), while never bypassing `400`/`403`/`422`/`429` rejections.
  - Fixed fallback error masking so real Web3Forms rejection/network errors surface cleanly, updated `vercel.json` CSP (`connect-src`) for `https://api.web3forms.com`, and added a one-click **Open in Gmail** web compose link alongside `mailto:` on failure.
- **Floating Vinyl Music Player**
  - Bundled full-length MP3 tracks in `public/assets/music/` (*Loser*, *Starboy*, *Gone, Gone, Gone*) with Web Audio ambient synth fallback, play/pause/seek/shuffle/repeat/mute controls, and an expandable queue drawer (removed the runtime file-upload button).
- **Achievements & Social Links**
  - Live **GitHub** and **LeetCode** contribution heatmaps (`/api/leetcode` + service fallbacks), verified badges, and **GitLab** profile integration across the portfolio and chatbot.

---

## 🌟 Key Highlights & Architecture

### 🤖 P.A.I. (Partial Automated Intelligence) Assistant
Built-in interactive AI assistant (`ProsenjitChatbot.jsx`) featuring:
- **Liquid Glass Widget UI**: Translucent glass modal (`backdrop-blur-xl`) with custom scroll controls (`data-lenis-prevent`).
- **Syntax-Highlighted Code View** and interactive action links to live demos, case studies, profiles, and CV download.
- **Dynamic Portfolio Knowledge**: Reads projects, slogans, tech stacks, certifications, and links directly from `portfolioData.js`.
- **Utilities**: Math evaluator, real-time clock, live regional weather, session name memory, and conversational responses.

### 🛡️ Featured Projects
1. **SQLSense — Understand SQL Instantly** — *"Read any SELECT query in plain English"*
   - Full-stack SQL AST query explainer with clause-by-clause visual breakdowns (Next.js, React, TypeScript, Tailwind CSS, Supabase, PostgreSQL, Zod, Vitest).
2. **APIFORGE** — *"Design API specs and generate verified backends"*
   - Schema-driven API tooling that scaffolds modular Node.js/Express endpoints and download bundles.
3. **VIGILANCE Enterprise Honeypot Platform**
   - Dual-honeypot deception setup (`Nowhere Esports Portal`, `Admin Nowhere Console`) and central `Vigilance SOC Radar` dashboard with FastAPI, Pandas, Apache Kafka, and Slack/Discord webhook alerts.
4. **Secure Cryptographic File Engine**
   - Modern C++17 stream cipher engine using RAII chunked memory buffers and SHA-256 integrity checks.
5. **KINETIQ - Adaptive fitness Application** — *"veni, vidi, vici"*
   - Full-stack TypeScript fitness PWA with an interactive simulated system architecture walkthrough and verified 10-layer tech stack breakdown.

### 📜 Certifications & Achievements
- **16 verified certification entries** (with 19 image files in `public/assets/certificates/`, including internship certificates and the Nasscom scorecard).
- Live **GitHub** & **LeetCode** activity heatmaps and badge showcase.

---

## 🛠️ Tech Stack

- **Frontend**: React 18, Vite 5, React Router 6, Tailwind CSS 3, Framer Motion 11, Lucide Icons, Lenis Smooth Scroll.
- **Backend / Serverless**: Express 5 (`server.js`), Vercel Serverless Functions (`api/contact.js`, `api/leetcode.js`), Nodemailer 9, Resend API, Web3Forms (`FormData` fallback).
- **Testing & Quality**: Vitest 1.6 (`npm test`), ESLint 8 (`npm run lint`), Playwright (visual verification).

---

## 🚀 Quick Start & Local Setup

### Prerequisites
- [Node.js](https://nodejs.org/) v18 or higher

### Installation & Commands

```bash
# 1. Clone the repository
git clone https://github.com/probanjee/portfolio-2.0.git

# 2. Navigate into the project folder
cd portfolio-2.0

# 3. Install dependencies
npm install

# 4. (Optional) Configure local server-side email delivery
cp .env.example .env

# 5. Start frontend (Vite on :5173) + local contact API (Express on :5000)
npm run dev
```

Other scripts:

```bash
npm test          # Run Vitest unit test suite
npm run lint      # Run ESLint across src/
npm run build     # Build production bundle into dist/
npm run preview   # Preview dist/ locally
npm start         # Run standalone Express contact API (server.js)
```

### Environment Variables (Optional for `/api/contact`)
See [`.env.example`](.env.example). Never prefix secret keys with `VITE_`:
- `RESEND_API_KEY` & `EMAIL_TO` (primary server-side provider; optional `RESEND_FROM`)
- `EMAIL_USER` & `EMAIL_PASS` (optional Gmail/SMTP 16-char App Password fallback)
- `VITE_WEB3FORMS_ACCESS_KEY` (optional override for the public client-side Web3Forms fallback key)

---

## 📁 Directory Structure

```text
portfolio-2.0/
├── api/
│   ├── contact.js             # Vercel serverless contact endpoint
│   └── leetcode.js            # Vercel serverless LeetCode proxy
├── lib/
│   └── contactService.js      # Shared validation, CORS, Resend & SMTP mailer
├── public/
│   ├── assets/
│   │   ├── badges/            # GitHub & LeetCode badge images (4 files)
│   │   ├── certificates/      # Verified certificate images (19 files)
│   │   ├── music/             # Bundled full-length MP3 tracks & README
│   │   ├── projects/          # SQLSense, APIFORGE, FileVault & KINETIQ previews
│   │   └── Prosun_Banerjee_CV.pdf
│   └── theme-init.js          # Pre-mount theme bootstrap script
├── src/
│   ├── components/
│   │   ├── background/        # CyberBackground & ambient effects
│   │   ├── chatbot/           # P.A.I. assistant widget & logic
│   │   ├── loader/            # Cinematic intro loader
│   │   ├── navigation/        # Floating glass Navbar
│   │   ├── projects/          # ProjectCard & KinetiqArchitectureVideo
│   │   ├── sections/          # Hero, SongPlayer, About, Experience, Projects,
│   │   │                      # Achievements, Skills, Education, Certification, Contact
│   │   └── ui/                # Button, Card, CertificateLightbox, Icons, ThemeToggle
│   ├── data/
│   │   ├── portfolioData.js   # Projects, tech stacks, certs, playlist, profile data
│   │   ├── simulationEngine.js# Interactive case-study simulation steps
│   │   └── __tests__/         # Simulation engine schema tests
│   ├── hooks/                 # Custom React hooks
│   ├── pages/                 # Home & ProjectDetails (case studies)
│   ├── services/              # Contact, GitHub, LeetCode, Music & Weather clients + tests
│   ├── App.jsx                # HashRouter routes & layout shell
│   ├── index.css              # Design tokens, glass surfaces & animations
│   └── main.jsx               # React DOM entry point
├── server.js                  # Local / standalone Express contact API server
├── vercel.json                # Security headers & Content-Security-Policy
├── tailwind.config.js         # Tailwind configuration
├── vite.config.js             # Vite config & /api dev proxy
└── package.json               # Scripts & dependencies
```

---

## ✉️ Contact & Connect

- **Developer**: Prosun Banerjee
- **Email**: [prosunbanerjee8@gmail.com](mailto:prosunbanerjee8@gmail.com)
- **Phone**: +91-8653184011
- **LeetCode**: [Prosun01](https://leetcode.com/u/Prosun01/)
- **GitHub**: [@probanjee](https://github.com/probanjee)
- **GitLab**: [@probanjee](https://gitlab.com/probanjee)
- **LinkedIn**: [Prosun Banerjee](https://linkedin.com/in/prosun-banerjee-545942293)

---

*Designed & Engineered by Prosun Banerjee*
