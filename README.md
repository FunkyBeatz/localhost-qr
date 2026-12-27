# localhost-qr

Zero-tunnel, LAN-only terminal QR codes for your local dev server.

Scan a compact UTF-8 QR from your terminal and open `http://192.168.x.x:PORT` on your phone — same Wi-Fi, no tunnels, no cloud relays, no logins, no telemetry.

```bash
npx localhost-qr 3000
```

## Quickstart

```bash
# With an explicit port
npx localhost-qr 3000

# Auto-detect a common listening local-dev port
npx localhost-qr

# Path + https + manual host
npx localhost-qr 5173 --path /dashboard --https --host 192.168.1.42
```

Example output:

```text
█████████████████████████████
█████████████████████████████
████ ▄▄▄▄▄ █▀▄█▀ █ ▄▄▄▄▄ ████
████ █   █ █▄▀▄▀ █ █   █ ████
████ █▄▄▄█ █ ▀██ █ █▄▄▄█ ████
...

http://192.168.1.42:3000

Same Wi-Fi required. If unreachable, bind the server to 0.0.0.0 / --host.
```

## Flags

| Flag | Description |
| --- | --- |
| `[port]` | Local port. If omitted, common listening ports are auto-detected. |
| `-p, --path <route>` | Append a route path (leading slash normalized). |
| `--https` | Use `https://` instead of `http://`. |
| `--host <ip>` | Override auto-detected LAN IPv4 address. |
| `-h, --help` | Show help. |
| `-v, --version` | Show version. |

## How LAN detection works

`localhost-qr` inspects local network interfaces and prefers real Wi-Fi / Ethernet private IPv4 addresses:

- Kept: `192.168.x.x`, `10.x.x.x`, `172.16.x.x`–`172.31.x.x`
- Deprioritized / skipped: loopback (`127.0.0.1`), link-local (`169.254.x.x`), Docker / bridge / WSL / Hyper-V / VPN-style adapters (`docker0`, `veth*`, `vEthernet`, `utun*`, `wg*`, `tailscale*`, …)

## Port auto-detection

When `[port]` is omitted, the CLI looks for common local-dev listening ports (e.g. `3000`, `5173`, `8080`, `4200`) using OS tools available on your machine:

- Linux: `ss`, then `lsof`, then `netstat`
- macOS: `lsof` / `netstat` (and `ss` when present)
- Windows: `netstat`

Missing OS commands are ignored gracefully. If several candidates are found, an interactive picker is offered in a TTY; otherwise the highest-priority port is chosen with a clear message.

## Make the page reachable from your phone

Your phone and computer must be on the **same Wi-Fi**.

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

Firewall note: allow inbound TCP on your chosen port for Private / LAN networks if the OS prompts you.

## Install / develop

```bash
npm install
npm test
node bin/localhost-qr.js 3000 --host 192.168.1.42
```

Requirements: Node.js **18+**.

## Privacy

100% local. No tunnels, no accounts, no analytics, no outbound network calls.

## License

MIT © FunkyBeatz
