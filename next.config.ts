import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Every IPv4 address this Mac currently has on the LAN. Computed at dev-server
// start instead of hardcoded, because the Wi-Fi IP changes between networks/
// DHCP leases (it moved from .4 to .77) - and a stale entry silently blocks
// the dev JS bundle, leaving the page unhydrated (compatibility checks never
// run). Restart `next dev` after switching networks.
const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((iface) => iface && iface.family === "IPv4" && !iface.internal)
  .map((iface) => iface!.address);

const nextConfig: NextConfig = {
  // Lets hot-reload work when testing over LAN from a phone (see
  // src/app/ar-demo/page.tsx) - camera/WebGL/orientation APIs require a
  // secure context, so phone testing goes through the Mac's LAN IP via
  // `next dev --experimental-https` rather than localhost.
  allowedDevOrigins: lanAddresses,
  // On the deployed site (Vercel sets VERCEL=1) the development test pages are
  // not reachable: they create throwaway participants and expose debug tools.
  // They stay available on the local dev server.
  async redirects() {
    if (!process.env.VERCEL) return [];
    return ["/ar-demo", "/gaze-spike", "/debug-chroma", "/preload-demo"].map((source) => ({
      source,
      destination: "/experiment",
      permanent: false,
    }));
  },
};

export default nextConfig;
