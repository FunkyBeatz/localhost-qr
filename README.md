# localhost-qr

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-brightgreen)](https://nodejs.org/)
[![Zero Tunnels](https://img.shields.io/badge/Zero%20Tunnels-100%25%20Local-blue)](#is-it-safe)

**Show a QR code in your terminal so your phone can open your local app on the same Wi-Fi.**

Run one command, scan the code, and open your localhost site on your phone. No tunnels, no accounts, no cloud.

## Paste this in your terminal

```bash
npx github:FunkyBeatz/localhost-qr 3000
```

```bash
npx github:FunkyBeatz/localhost-qr
```

No install needed. Just Node.js 18+.
Optional global install: `npm install -g github:FunkyBeatz/localhost-qr`.

## What you need

- Node.js 18 or newer.
- Git installed (`npx github:...` clones this repo with git).
- A local dev server already running (for example on port 3000).
- Your phone on the same Wi-Fi as the computer.

## When you need this

- You built something locally and want to check it on your phone in 10 seconds.
- You are tired of typing long `192.168...` URLs by hand.
- You do not want ngrok, Cloudflare Tunnel, or another login just to preview a page.

## Try it in 30 seconds

1. Start a tiny local server in one terminal:

```bash
python3 -m http.server 3000
```

(or `npx -y http-server -p 3000`)

2. In another terminal, show the QR (use your Wi-Fi IP, or omit `--host` to auto-detect):

```bash
npx github:FunkyBeatz/localhost-qr 3000 --host 192.168.1.42
```

3. You should see a QR code, then:

```text
http://192.168.1.42:3000

Same Wi-Fi required. If unreachable, bind the server to 0.0.0.0 / --host.
```

Scan it with your phone on the same Wi-Fi.

## What you will see

```text
  █▀▀▀▀▀█ ██ █▄▄ █  █▀▀▀▀▀█
  █ ███ █ ▄███ ▀▀▄█ █ ███ █
  █ ▀▀▀ █  █  █▄▀▀▄ █ ▀▀▀ █
  ▀▀▀▀▀▀▀ █ █ █ █ █ ▀▀▀▀▀▀▀
  ...

http://192.168.1.42:3000

Same Wi-Fi required. If unreachable, bind the server to 0.0.0.0 / --host.
```

## The only 3 commands you need

| What you want | Command |
| --- | --- |
| QR for port 3000 | `npx github:FunkyBeatz/localhost-qr 3000` |
| Auto-detect my running app | `npx github:FunkyBeatz/localhost-qr` |
| Open a specific path | `npx github:FunkyBeatz/localhost-qr 5173 --path /dashboard` |

## Is it safe?

- 100% local Wi-Fi / LAN only. Your phone and computer stay on the same network.
- No tunnels, no cloud relays, no outbound network calls.
- No login, no accounts, no tracking, no telemetry.

## If something goes wrong

| What happened | Quick fix |
| --- | --- |
| `npx: command not found` | Install Node.js 18+ from [nodejs.org](https://nodejs.org/), then reopen your terminal. |
| `npm error could not determine executable to run` or `404 Not Found` for `localhost-qr` | Use `npx github:FunkyBeatz/localhost-qr`, not `npx localhost-qr`. This CLI is GitHub-only (not on the npm registry). |
| `npm error syscall spawn git` / `enoent An unknown git error occurred` | Install [Git](https://git-scm.com/), then reopen your terminal. `npx github:...` needs git to clone. |
| `Error: No port provided and no common local dev ports were detected.` | Start your app first, then pass the port: `npx github:FunkyBeatz/localhost-qr 3000`. |
| Phone cannot open the link | Same Wi-Fi (not guest / AP isolation). Allow the Windows Firewall or macOS firewall prompt for your port. If the server is localhost-only, bind all interfaces: Vite `vite --host`, Next.js `next dev -H 0.0.0.0`, CRA `HOST=0.0.0.0 npm start`. |
| Wrong network adapter / QR shows a weird IP | Pass your Wi-Fi IPv4 explicitly: `npx github:FunkyBeatz/localhost-qr 3000 --host <your-wifi-ip>`. |
| Phone and computer feel "offline" to each other | Put both devices on the same Wi-Fi. Guest Wi-Fi / AP isolation often blocks phone-to-computer traffic. |

<details>
<summary><strong>Power user flags &amp; framework bind commands (click to expand)</strong></summary>

### Flags

| Flag | Description |
| --- | --- |
| `[port]` | Local port. If omitted, common listening ports are auto-detected. |
| `-p, --path <route>` | Append a route path (leading slash is normalized). |
| `--https` | Use `https://` instead of `http://`. |
| `--host <ip>` | Override the auto-detected LAN IPv4 address. |
| `-h, --help` | Show help. |
| `-v, --version` | Show version. |

### More examples

```bash
npx github:FunkyBeatz/localhost-qr 5173 --path /dashboard
npx github:FunkyBeatz/localhost-qr --https --host 192.168.1.42 3000
npx github:FunkyBeatz/localhost-qr
```

### LAN detection

Prefers real Wi-Fi / Ethernet private IPv4 addresses:

- Kept: `192.168.x.x`, `10.x.x.x`, `172.16.x.x` to `172.31.x.x`
- Deprioritized / skipped: loopback (`127.0.0.1`), link-local (`169.254.x.x`), Docker / bridge / WSL / Hyper-V / VPN-style adapters (`docker0`, `veth*`, `vEthernet`, `utun*`, `wg*`, `tailscale*`, and similar)

### Port auto-detection

When `[port]` is omitted, common local-dev listening ports are scanned (for example `3000`, `5173`, `8080`, `4200`) using OS tools:

- Linux: `ss`, then `lsof`, then `netstat`
- macOS: `lsof` / `netstat` (and `ss` when present)
- Windows: `netstat`

Missing OS commands are ignored gracefully. If several candidates are found, an interactive picker is offered in a TTY. Otherwise the highest-priority port is chosen with a clear message.

### Framework bind tips

Many frameworks bind to `127.0.0.1` by default, which phones cannot reach. Bind to all interfaces instead:

```bash
# Vite
vite --host
# or
npm run dev -- --host

# Next.js
next dev -H 0.0.0.0

# Create React App / webpack-dev-server
HOST=0.0.0.0 npm start

# Nuxt
nuxi dev --host 0.0.0.0

# Astro
astro dev --host

# Django
python manage.py runserver 0.0.0.0:8000

# Flask
flask run --host=0.0.0.0
```

### Develop this repo

```bash
npm install
npm test
node bin/localhost-qr.js 3000 --host 192.168.1.42
```

</details>

MIT © FunkyBeatz
