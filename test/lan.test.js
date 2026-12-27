'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isIPv4,
  isPrivateIPv4,
  isLinkLocal,
  isLoopback,
  isVirtualInterface,
  isPhysicalInterface,
  scoreInterface,
  listLanCandidates,
  detectLanAddress,
} = require('../src/lan');

describe('lan classification helpers', () => {
  it('validates IPv4 octets strictly', () => {
    assert.equal(isIPv4('192.168.1.42'), true);
    assert.equal(isIPv4('0.0.0.0'), true);
    assert.equal(isIPv4('255.255.255.255'), true);
    assert.equal(isIPv4('256.0.0.1'), false);
    assert.equal(isIPv4('01.2.3.4'), false);
    assert.equal(isIPv4('192.168.1'), false);
    assert.equal(isIPv4('localhost'), false);
  });

  it('detects private IPv4 ranges', () => {
    assert.equal(isPrivateIPv4('192.168.1.42'), true);
    assert.equal(isPrivateIPv4('10.0.0.5'), true);
    assert.equal(isPrivateIPv4('172.16.0.1'), true);
    assert.equal(isPrivateIPv4('172.31.255.255'), true);
    assert.equal(isPrivateIPv4('172.15.0.1'), false);
    assert.equal(isPrivateIPv4('172.32.0.1'), false);
    assert.equal(isPrivateIPv4('8.8.8.8'), false);
    assert.equal(isPrivateIPv4('127.0.0.1'), false);
    assert.equal(isPrivateIPv4('169.254.10.20'), false);
  });

  it('detects loopback and link-local', () => {
    assert.equal(isLoopback('127.0.0.1'), true);
    assert.equal(isLoopback('127.1.2.3'), true);
    assert.equal(isLinkLocal('169.254.1.1'), true);
    assert.equal(isLinkLocal('192.168.1.1'), false);
  });

  it('classifies virtual vs physical interface names', () => {
    assert.equal(isVirtualInterface('docker0'), true);
    assert.equal(isVirtualInterface('vethabc123'), true);
    assert.equal(isVirtualInterface('vEthernet (WSL)'), true);
    assert.equal(isVirtualInterface('utun3'), true);
    assert.equal(isVirtualInterface('wg0'), true);
    assert.equal(isVirtualInterface('tailscale0'), true);
    assert.equal(isVirtualInterface('zt0'), true);
    assert.equal(isVirtualInterface('lo'), true);
    assert.equal(isVirtualInterface('br-1234abcd'), true);
    assert.equal(isVirtualInterface('VirtualBox Host-Only Network'), true);
    assert.equal(isVirtualInterface('vboxnet0'), true);

    assert.equal(isPhysicalInterface('en0'), true);
    assert.equal(isPhysicalInterface('eth0'), true);
    assert.equal(isPhysicalInterface('wlan0'), true);
    assert.equal(isPhysicalInterface('wlp2s0'), true);
    assert.equal(isPhysicalInterface('Wi-Fi'), true);
    assert.equal(isPhysicalInterface('Ethernet'), true);
    assert.equal(isPhysicalInterface('docker0'), false);
  });
});

describe('lan scoring and selection', () => {
  it('scores physical private LAN higher than docker/vpn/loopback', () => {
    const wifi = scoreInterface({ name: 'Wi-Fi', address: '192.168.1.42' });
    const ethernet = scoreInterface({ name: 'eth0', address: '10.0.0.2' });
    const docker = scoreInterface({ name: 'docker0', address: '172.17.0.1' });
    const utun = scoreInterface({ name: 'utun0', address: '10.10.10.2' });
    const loopback = scoreInterface({ name: 'lo', address: '127.0.0.1', internal: true });
    const linkLocal = scoreInterface({ name: 'eth1', address: '169.254.12.34' });
    const vbox = scoreInterface({
      name: 'VirtualBox Host-Only Network',
      address: '192.168.56.1',
    });

    assert.ok(wifi > docker);
    assert.ok(ethernet > utun);
    assert.ok(wifi > vbox);
    assert.ok(wifi > 0);
    assert.ok(loopback < 0);
    assert.ok(linkLocal < 0);
  });

  it('ranks real Wi-Fi/Ethernet above virtual adapters', () => {
    const interfaces = {
      lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      docker0: [{ address: '172.17.0.1', family: 'IPv4', internal: false }],
      'vEthernet (WSL)': [{ address: '172.28.80.1', family: 'IPv4', internal: false }],
      utun2: [{ address: '10.8.0.2', family: 'IPv4', internal: false }],
      tailscale0: [{ address: '100.64.1.2', family: 'IPv4', internal: false }],
      'Wi-Fi': [{ address: '192.168.1.42', family: 'IPv4', internal: false }],
      eth0: [{ address: '10.0.0.5', family: 'IPv4', internal: false }],
      en0: [
        { address: 'fe80::1', family: 'IPv6', internal: false },
        { address: '192.168.0.10', family: 'IPv4', internal: false },
      ],
    };

    const ranked = listLanCandidates(interfaces);
    assert.ok(ranked.length >= 2);
    assert.equal(ranked[0].address, '192.168.1.42');
    assert.ok(!ranked.some((c) => c.address === '127.0.0.1'));
    assert.ok(!ranked.some((c) => c.address.startsWith('169.254.')));
    assert.ok(!ranked.some((c) => c.address === '100.64.1.2'));

    const addresses = ranked.map((c) => c.address);
    assert.ok(addresses.indexOf('192.168.1.42') < addresses.indexOf('172.17.0.1'));
    assert.ok(addresses.indexOf('192.168.0.10') < addresses.indexOf('10.8.0.2'));

    assert.equal(detectLanAddress(interfaces), '192.168.1.42');
  });

  it('returns null when no private LAN address exists', () => {
    const interfaces = {
      lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      eth0: [{ address: '8.8.8.8', family: 'IPv4', internal: false }],
    };
    assert.equal(detectLanAddress(interfaces), null);
    assert.deepEqual(listLanCandidates(interfaces), []);
  });

  it('supports numeric family values from Node', () => {
    const interfaces = {
      en0: [{ address: '192.168.2.2', family: 4, internal: false }],
    };
    assert.equal(detectLanAddress(interfaces), '192.168.2.2');
  });

  it('falls back to virtual private adapters only when nothing better exists', () => {
    const interfaces = {
      docker0: [{ address: '172.17.0.1', family: 'IPv4', internal: false }],
    };
    assert.equal(detectLanAddress(interfaces), '172.17.0.1');
  });
});
