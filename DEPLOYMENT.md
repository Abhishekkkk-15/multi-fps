# Deployment Guide - Multi-FPS Game

This guide explains how to deploy and run the browser-based multiplayer FPS game for a LAN or small public playtest.

## 1. Local Development & Quickstart

To run both the server and client concurrently on your local machine:
```bash
# Install dependencies from the monorepo root
npm install

# Start both dev server and client
npm run dev
```

- The client will run at: `http://localhost:5173`
- The WebSocket server will listen on port: `3001`

---

## 2. Deploying for LAN Playtest

If you want to play with friends on the same Local Area Network (LAN):

### Step A: Configure Server Port & Client URL
1. Find your local machine's IP address (e.g., `192.168.1.15`).
   - Windows: Run `ipconfig` in terminal.
   - Mac/Linux: Run `ifconfig` or `ip a`.
2. Update the client code in `client/src/main.ts` to point to the server IP instead of `localhost`:
   ```typescript
   const SERVER_URL = 'ws://<YOUR_LOCAL_IP>:3001';
   ```

### Step B: Open Server Port in Firewall
To allow incoming connections on port `3001`:
- **Windows**: Open **Windows Defender Firewall with Advanced Security** -> click **Inbound Rules** -> **New Rule** -> Select **Port** -> **TCP** -> Specific local ports: **3001** -> Allow the connection.

### Step C: Run the Server and Serve Client
```bash
# Run server
npm run dev -w server

# Run client (and serve it to the network)
npx vite --host
```
Vite will output a local network URL (e.g., `http://192.168.1.15:5173`). Share this URL with your friends on the same Wi-Fi/LAN!

---

## 3. Production Bundling

For optimized assets and best performance:

```bash
# Build shared and client packages
npm run build
```

- The client bundle is generated in `client/dist`.
- You can host `client/dist` using any static file provider (Nginx, Vercel, Netlify, or simple HTTP server).
- Start the server using Node:
  ```bash
  npm run start -w server
  ```
