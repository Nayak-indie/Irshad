# 🛡️ Irshad (إرشاد)

A secure, dark-themed, end-to-end encrypted (E2EE) messenger scaffold designed for a small, trusted group of users. Irshad provides both a responsive web application and a native Windows desktop client powered by **Tauri**, integrating real-time messaging, client-side encryption primitives, rich media attachment support, offline-first sticker packs, and custom installer options.

---

## 🧭 System Architecture & Flow

```mermaid
flowchart TD
    subgraph Client [Client Application (Web / Tauri Desktop)]
        UI[React / Next.js Interface] <--> Core[useMessenger Hook]
        Core <--> Crypto[Crypto Primitives: sealPlaintext / openCiphertext]
        Core <--> Socket[Socket.IO Client]
        Core <--> LocalStorage[Local Storage: Cache & Keys]
    end

    subgraph Realtime [Real-Time Messaging Server]
        SocketServer[Socket.IO Server: server.js]
    end

    subgraph Backend [Next.js Serverless API]
        AuthAPI[Auth API & Session Sync]
        DBClient[Prisma Client]
    end

    subgraph Database [Storage Layer]
        Postgres[(PostgreSQL Database)]
    end

    subgraph External [External Services]
        GIFBridge[Optional Flask GIF Bridge]
        RedditAPI[Reddit API (No-Key GIF Search)]
    end

    %% Connections
    UI <--> Core
    Socket <==> |WebSockets: typing, presence, deliveries| SocketServer
    Core <--> |HTTPS: auth, device keys, registration| AuthAPI
    AuthAPI <--> DBClient
    SocketServer <--> |Database Sync| DBClient
    DBClient <--> Postgres
    Core <--> |Local Network HTTP| GIFBridge
    GIFBridge <--> RedditAPI
```

---

## 🌟 Core Features

### 🔐 Security & Cryptography
*   **Zero-Knowledge Authentication:** Passcode-protected entry gate (`/entry`) that requires a global environment password before exposing the application interface.
*   **Inactivity Session Lock:** Automatically locks the interface and clears active session memory after 15 minutes of user inactivity.
*   **Client-Side Sealing:** Cryptographic wrapper functions (`sealPlaintext` and `openCiphertext`) that isolate data encryption at the client boundary, ensuring only ciphertexts and nonces reach the network and database.
*   **Device-Centric Identity:** Database schema supports multi-device tracking per profile, containing public identity keys and device keys for upcoming Double Ratchet implementations.

### 💬 Real-Time Messaging & UX
*   **Presence Tracking:** Live online/offline user states synchronized across clients via Socket.IO.
*   **Interactive Chat Layout:** Responsive, Discord-inspired dark layout featuring favorites filter, pinned messages filter, and instant message search.
*   **Composer Mode Switcher:** Smooth transition between standard message composition, direct message replies (quotes), and message edits.
*   **Rich Text Parsing:** Inline Markdown parsing support for Bold (`**text**`), Italic (`_text_`), Code (`` `text` ``), Strikethrough (`~~text~~`), and Custom Links (`[text](url)`).
*   **Typing Indicators:** Broadcasts real-time typing events across active channels.
*   **Status Receipts:** Full lifecycle visibility for message transmission (Sent, Delivered, and Read receipts).

### 🎨 Rich Media & Attachments
*   **Sticker Pack System:** Custom, offline-friendly sticker pack compiler featuring a quick-reply sticker drawer and recent stickers log cached in local storage.
*   **API-Keyless GIF Search:** Dual-mode search engine fetching from both a built-in local asset catalog and Reddit's public API.
*   **Optional Desktop GIF Bridge:** A lightweight local Python/Flask server to bypass CORS issues on the desktop client.
*   **Attachment Staging:** Local file attachment manager with automatic MIME-type recognition and file size label formatting.

### 🖥️ Tauri Desktop Client
*   **Native Tray Integration:** System tray menu supporting app minimization, quick reply drawer activation, autostart configurations, and clean exits.
*   **Persistent Window State:** Re-opens the desktop window with its exact prior size and position using Tauri's window-state plugin.
*   **Native OS Notifications:** Triggers clean system banner alerts for incoming messages when the client is minimized or focused elsewhere.
*   **5-Checkbox EULA Installer:** Bundled Windows installer (`setup.exe`) via NSIS featuring a custom, multi-step user agreement flow.

---

## 🛠️ Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | Next.js 15 + React 19 + TypeScript | Core application rendering and routing |
| **Styling** | Tailwind CSS + CSS Variables | Fully responsive, highly optimized dark UI theme |
| **Real-time Gateway** | Socket.IO + Node.js runtime | Persistent WebSockets for instant messaging, typing, and presence |
| **Database ORM** | Prisma | Typesafe database client & migrations |
| **Database Engine** | PostgreSQL (Supabase / local) | Encrypted payload, session, and user credentials storage |
| **Desktop Wrapper** | Tauri v2 + Rust | Native OS bindings, system tray, and package installers |
| **Local GIF Server** | Python + Flask | Optional local server bridging CORS-free Reddit GIF requests |

---

## 💾 Database Schema

The database model is defined in [schema.prisma](file:///c:/Users/Vinayak/Downloads/Irshad/prisma/schema.prisma) and maps out the relationships for secure chat structures:

```prisma
model User {
  id           String               @id @default(cuid())
  username     String               @unique
  email        String?              @unique
  passwordHash String
  createdAt    DateTime             @default(now())
  updatedAt    DateTime             @updatedAt
  isActive     Boolean              @default(true)
  devices      Device[]
  memberships  ConversationMember[]
  sentMessages Message[]            @relation("SentMessages")
  receivedMessages Message[]        @relation("ReceivedMessages")
}

model Device {
  id                 String    @id @default(cuid())
  userId             String
  name               String
  identityKeyPublic  String
  deviceKeyPublic    String
  createdAt          DateTime  @default(now())
  lastSeenAt         DateTime?
  revokedAt          DateTime?
  user               User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  sessionsAsSender   Session[] @relation("SenderDevice")
  sessionsAsRecipient Session[] @relation("RecipientDevice")
}

model Conversation {
  id        String               @id @default(cuid())
  type      ConversationType     @default(DIRECT)
  createdAt DateTime             @default(now())
  updatedAt DateTime             @updatedAt
  members   ConversationMember[]
  sessions  Session[]
  messages  Message[]
}

model Session {
  id                String    @id @default(cuid())
  conversationId    String
  senderDeviceId    String
  recipientDeviceId String
  version           Int       @default(1)
  sessionBlob       String
  createdAt         DateTime  @default(now())
  updatedAt         DateTime  @updatedAt
  expiresAt         DateTime?
  conversation      Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  senderDevice      Device       @relation("SenderDevice", fields: [senderDeviceId], references: [id], onDelete: Cascade)
  recipientDevice   Device       @relation("RecipientDevice", fields: [recipientDeviceId], references: [id], onDelete: Cascade)

  @@index([conversationId, senderDeviceId, recipientDeviceId])
}

model Message {
  id             String        @id @default(cuid())
  conversationId String
  senderId       String
  receiverId     String
  senderDeviceId String?
  ciphertext     String
  nonce          String
  status         MessageStatus @default(SENT)
  editedAt       DateTime?
  deletedAt      DateTime?
  sentAt         DateTime      @default(now())
  deliveredAt    DateTime?
  readAt         DateTime?
  sender         User          @relation("SentMessages", fields: [senderId], references: [id], onDelete: Cascade)
  receiver       User          @relation("ReceivedMessages", fields: [receiverId], references: [id], onDelete: Cascade)
  conversation   Conversation  @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, sentAt])
  @@index([receiverId, status])
}
```

---

## ⚙️ Environment Variables

Copy the template from `.env.example` into a new `.env` file at the root:

```ini
# --- Database Connections ---
# Pooled Supabase connection for serverless endpoints
DATABASE_URL="postgresql://postgres:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
# Direct database connection string for migrations and local scripts
DIRECT_URL="postgresql://postgres:[PASSWORD]@aws-0-us-east-1.pooler.supabase.com:5432/postgres"

# --- URLs & Endpoints ---
# The front-end client URL (Vercel deployment or local address)
NEXT_PUBLIC_APP_URL="http://localhost:3000"
# Real-time WebSocket Gateway URL (Railway deployment or local port)
NEXT_PUBLIC_SOCKET_URL="http://localhost:3001"
# (Optional) Desktop client GIF bridge URL to bypass local CORS
NEXT_PUBLIC_GIF_BRIDGE_URL="http://127.0.0.1:8787"

# --- Security Gates ---
# Global password string required to unlock the entry screen (/entry)
NEXT_PUBLIC_ENTRY_PASSWORD="super-secret-workspace-code"
```

---

## 🚀 Setup & Installation Guide

### Prerequisites
*   **Node.js:** v18.x or newer
*   **Package Manager:** `npm` (packaged lockfile is configured for npm)
*   **Rust Toolchain:** (Only needed for compiling Tauri desktop builds) Install via [rustup.rs](https://rustup.rs/)

---

### Step 1: Install Dependencies
Run the installation script to fetch all web and desktop requirements, as well as generate your local Prisma schema client:
```bash
npm install
```

---

### Step 2: Database Setup & Migrations
1. Point `DATABASE_URL` and `DIRECT_URL` in `.env` to your PostgreSQL database.
2. Push your schema and initialize the DB schema using Prisma:
```bash
npx prisma db push
```
3. Optionally run seed scripts if database populates are required.

---

### Step 3: Run the Services Locally

You can run the web app and the real-time server simultaneously in separate terminals:

#### Terminal A: Launch Socket.IO Server
```bash
npm run realtime
```
*Launches the real-time node process on port `3001`.*

#### Terminal B: Launch Next.js Web App
```bash
npm run dev
```
*Runs the hot-reloading web client on [http://localhost:3000](http://localhost:3000).*

---

### Step 4: Run the GIF Bridge (Optional Desktop Helper)
To search and load GIFs on the Tauri desktop app without CORS blockades:
1. Install Python prerequisites:
```bash
pip install flask requests
```
2. Run the bridge:
```bash
python scripts/gif_bridge.py
```
*Listens locally on `http://127.0.0.1:8787`.*

---

## 📦 Desktop Client Commands (Tauri)

### Local Dev Build
To launch the desktop app in development mode with live reload:
```bash
npm run tauri:dev
```
*This command executes `scripts/tauri-dev.js`, compiles Rust bindings, runs a static local server, and triggers the Tauri GUI.*

### Compile and Package (Windows NSIS Setup)
To compile a release-ready Windows installer containing the custom five-checkbox EULA flow:
1. Regenerate desktop branding and icon sets:
```bash
npm run icons
npm run branding
```
2. Build the installer package:
```bash
npm run tauri:build
```
*The installer (`.exe`) is outputted to `src-tauri/target/release/bundle/nsis/`.*

---

## 📋 Comprehensive Script Registry

Here are the scripts defined in [package.json](file:///c:/Users/Vinayak/Downloads/Irshad/package.json):

| Command | Action |
| :--- | :--- |
| `npm run dev` | Starts Next.js development server on port 3000 |
| `npm run build` | Builds the production bundle of the Next.js app |
| `npm run start` | Launches compiled Next.js production server |
| `npm run realtime` | Starts the Socket.IO server (`server.js`) |
| `npm run icons` | Generates required multi-size icon assets |
| `npm run branding` | Updates application shell details and title variables |
| `npm run desktop:frontend` | Compiles front-end assets specifically for Tauri static packaging |
| `npm run tauri:dev` | Launches Tauri GUI window in development mode |
| `npm run tauri:build` | Generates target release binaries and NSIS installer |
| `npm run desktop:package` | Builds release assets and organizes release folders |
| `npm run prisma:generate` | Regenerates Prisma Client client-side database bindings |
| `npm run prisma:migrate` | Runs Prisma DB migrations |

---

## 🗺️ Roadmap & Current Status

- [x] Responsive dark Signal/Discord-style UI mockup.
- [x] Client-side entry gate password verification and session lock timers.
- [x] Core message schemas, User profiles, Device identity key-stores.
- [x] Socket.IO integration for presence, typing statuses, and instant message routing.
- [x] Native Tauri Windows shell integration (notifications, system tray, autostart toggle).
- [x] No-API-key Reddit and local sticker search logic.
- [ ] Migrate `primitives.ts` from placeholder base64/WebCrypto mock to full **Libsodium / Signal Double Ratchet protocol** for session key agreement.
- [ ] Add server-side message status updates for soft deletes and message edits.
- [ ] Support multi-room group conversations (updating `Session` schemas to handle group keys).
