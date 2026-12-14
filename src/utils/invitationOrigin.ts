import { networkInterfaces } from 'node:os';
import { isIP } from 'node:net';

function isPrivateIPv4(address: string): boolean {
  if (isIP(address) !== 4) return false;
  const [first, second] = address.split('.').map(Number);
  return first === 10 || (first === 172 && second >= 16 && second <= 31)
    || (first === 192 && second === 168);
}

export function getInvitationOrigin(requestUrl: string): string | null {
  const url = new URL(requestUrl);
  const local = url.hostname === 'localhost' || url.hostname === '0.0.0.0'
    || url.hostname === '[::1]' || url.hostname.startsWith('127.');
  if (!local) return url.origin;

  const configured = process.env.KIKAMI_NETWORK_HOST;
  if (configured && !isPrivateIPv4(configured)) {
    throw new Error('KIKAMI_NETWORK_HOST must be a private IPv4 address');
  }
  const interfaces = Object.entries(networkInterfaces())
    .filter(([name]) => !/^(docker|br-|veth|virbr|tun|tap|tailscale|wg)/i.test(name))
    .sort(([a], [b]) => Number(!/^(en|eth|wl)/i.test(a)) - Number(!/^(en|eth|wl)/i.test(b)));
  const detected = interfaces.flatMap(([, addresses]) => addresses ?? [])
    .find((address) => !address.internal && address.family === 'IPv4' && isPrivateIPv4(address.address))?.address;
  const host = configured ?? detected;
  if (!host) return null;
  url.hostname = host;
  return url.origin;
}
