'use strict';

const os = require('os');

/** @typedef {{ name: string, address: string, family: string, internal: boolean, score: number }} LanCandidate */

const VIRTUAL_INTERFACE_PATTERNS = [
  /^lo\b/i,
  /^loopback/i,
  /^docker/i,
  /^br-/i,
  /^veth/i,
  /^cni/i,
  /^flannel/i,
  /^virbr/i,
  /^vmnet/i,
  /^vboxnet/i,
  /virtualbox/i,
  /^vethernet/i,
  /^hyper-v/i,
  /^wsl/i,
  /^utun/i,
  /^tun\d*$/i,
  /^tap\d*$/i,
  /^wg/i,
  /^wireguard/i,
  /^tailscale/i,
  /^zt/i,
  /^zerotier/i,
  /^awdl/i,
  /^llw/i,
  /^bridge\d*$/i,
  /^ap\d*$/i,
  /^bluetooth/i,
  /^ham\d*$/i,
  /^npcap/i,
  /^nordlynx/i,
  /^proton/i,
  /^openvpn/i,
  /^ppp\d*$/i,
];

const PHYSICAL_INTERFACE_PATTERNS = [
  /^en\d+$/i, // macOS Ethernet/Wi-Fi
  /^eth\d+$/i, // Linux Ethernet
  /^wlan\d+$/i, // Linux Wi-Fi
  /^wlp/i, // Linux predictable Wi-Fi
  /^enp/i, // Linux predictable Ethernet
  /^eno\d+$/i, // Linux onboard Ethernet
  /^wi-?fi/i, // Windows Wi-Fi
  /^ethernet/i, // Windows Ethernet
  /^local area connection/i,
  /^wireless/i,
];

/**
 * @param {string} address
 * @returns {boolean}
 */
function isIPv4(address) {
  if (typeof address !== 'string' || !/^\d{1,3}(?:\.\d{1,3}){3}$/.test(address)) {
    return false;
  }
  return address.split('.').every((part) => {
    const value = Number(part);
    return Number.isInteger(value) && value >= 0 && value <= 255 && String(value) === part;
  });
}

/**
 * @param {string} address
 * @returns {boolean}
 */
function isLoopback(address) {
  return address === '127.0.0.1' || address.startsWith('127.');
}

/**
 * @param {string} address
 * @returns {boolean}
 */
function isLinkLocal(address) {
  return address.startsWith('169.254.');
}

/**
 * RFC1918 private ranges: 10/8, 172.16/12, 192.168/16
 * @param {string} address
 * @returns {boolean}
 */
function isPrivateIPv4(address) {
  if (!isIPv4(address) || isLoopback(address) || isLinkLocal(address)) {
    return false;
  }

  const parts = address.split('.').map(Number);
  const [a, b] = parts;
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

/**
 * @param {string} name
 * @returns {boolean}
 */
function isVirtualInterface(name) {
  const normalized = String(name || '').trim();
  return VIRTUAL_INTERFACE_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * @param {string} name
 * @returns {boolean}
 */
function isPhysicalInterface(name) {
  const normalized = String(name || '').trim();
  return PHYSICAL_INTERFACE_PATTERNS.some((pattern) => pattern.test(normalized));
}

/**
 * Higher is better.
 * @param {{ name: string, address: string, internal?: boolean }} iface
 * @returns {number}
 */
function scoreInterface(iface) {
  const { name, address, internal = false } = iface;

  if (!isIPv4(address) || isLoopback(address) || internal) {
    return -1000;
  }

  if (isLinkLocal(address)) {
    return -500;
  }

  if (!isPrivateIPv4(address)) {
    return -100;
  }

  let score = 100;

  // Prefer common home/office LAN ranges slightly.
  if (address.startsWith('192.168.')) score += 30;
  else if (address.startsWith('10.')) score += 20;
  else score += 10; // 172.16–31

  if (isPhysicalInterface(name)) score += 50;
  if (isVirtualInterface(name)) score -= 80;

  // Mild preference for Wi-Fi-ish names when present.
  if (/wi-?fi|wlan|wlp|wireless/i.test(name)) score += 5;
  if (/ethernet|eth\d+|enp|eno|local area connection/i.test(name)) score += 3;

  return score;
}

/**
 * Collect and rank private LAN IPv4 candidates from os.networkInterfaces().
 * @param {NodeJS.Dict<os.NetworkInterfaceInfo[]> | null | undefined} [networkInterfaces]
 * @returns {LanCandidate[]}
 */
function listLanCandidates(networkInterfaces = os.networkInterfaces()) {
  /** @type {LanCandidate[]} */
  const candidates = [];
  const interfaces = networkInterfaces || {};

  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      const family = String(entry.family);
      const isV4 = family === 'IPv4' || family === '4';
      if (!isV4) continue;

      const score = scoreInterface({
        name,
        address: entry.address,
        internal: Boolean(entry.internal),
      });

      if (score < 0) continue;

      candidates.push({
        name,
        address: entry.address,
        family: 'IPv4',
        internal: Boolean(entry.internal),
        score,
      });
    }
  }

  return candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.address.localeCompare(b.address);
  });
}

/**
 * @param {NodeJS.Dict<os.NetworkInterfaceInfo[]> | null | undefined} [networkInterfaces]
 * @returns {string | null}
 */
function detectLanAddress(networkInterfaces = os.networkInterfaces()) {
  const [best] = listLanCandidates(networkInterfaces);
  return best ? best.address : null;
}

module.exports = {
  VIRTUAL_INTERFACE_PATTERNS,
  PHYSICAL_INTERFACE_PATTERNS,
  isIPv4,
  isLoopback,
  isLinkLocal,
  isPrivateIPv4,
  isVirtualInterface,
  isPhysicalInterface,
  scoreInterface,
  listLanCandidates,
  detectLanAddress,
};
