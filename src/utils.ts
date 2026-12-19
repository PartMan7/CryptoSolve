export const VERSION = '2.0';

export type NormalizerStrType = 'id' | 'trim' | 'alphanumeric' | 'showdown' | 'custom';

export function getNormalizer(type: NormalizerStrType) {
	switch (type) {
		case 'id':
			return (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, '');
		case 'trim':
			return (str: string) => str.trim();
		case 'alphanumeric':
			return (str: string) => str.replace(/[^a-zA-Z0-9]/g, '');
		case 'showdown':
			return (str: string) =>
				str
					.normalize('NFD')
					.toLowerCase()
					.replace(/[^a-z0-9]/g, '');
		case 'custom':
			return null;
		default:
			throw new Error('Missing normalizer');
	}
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PBKDF2_ITERATIONS = 100_000;

function bytesToBase64(bytes: Uint8Array): string {
	let bin = '';
	for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(bin);
}

function base64ToBytes(base64: string) {
	const bin = atob(base64);
	const bytes = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
	return bytes;
}

function randomBytes(length: number) {
	return crypto.getRandomValues(new Uint8Array(length));
}

// WebCrypto cannot export a passphrase-encrypted private key, so readKey is
// the pkcs8 bytes wrapped with an AES-GCM key derived from the passphrase:
// base64(salt).base64(iv).base64(ciphertext)
async function deriveWrapKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
	const baseKey = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
	return crypto.subtle.deriveKey(
		{ name: 'PBKDF2', salt: new Uint8Array(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['encrypt', 'decrypt']
	);
}

async function importPrivateKey(wrappedKey: string, passphrase: string): Promise<CryptoKey> {
	const [salt, iv, ciphertext] = wrappedKey.split('.').map(part => base64ToBytes(part));
	const wrapKey = await deriveWrapKey(passphrase, salt);
	const pkcs8 = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, wrapKey, ciphertext);
	return crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
}

export function generateIv() {
	return bytesToBase64(randomBytes(16));
}

export async function generateKeysAsymm(passphrase: string) {
	const keyPair = await crypto.subtle.generateKey(
		{ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
		true,
		['encrypt', 'decrypt']
	);
	const [spki, pkcs8] = await Promise.all([
		crypto.subtle.exportKey('spki', keyPair.publicKey),
		crypto.subtle.exportKey('pkcs8', keyPair.privateKey),
	]);
	const salt = randomBytes(16);
	const iv = randomBytes(12);
	const wrapKey = await deriveWrapKey(passphrase, salt);
	const wrapped = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapKey, new Uint8Array(pkcs8));
	const readKey = [salt, iv, new Uint8Array(wrapped)].map(bytesToBase64).join('.');
	return { readKey, writeKey: bytesToBase64(new Uint8Array(spki)) };
}

export function generateKeySym() {
	return bytesToBase64(randomBytes(32));
}

export async function deriveKeySym(passphrase: string, salt: string) {
	const baseKey = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveBits']);
	const bits = await crypto.subtle.deriveBits(
		{ name: 'PBKDF2', salt: base64ToBytes(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
		baseKey,
		256
	);
	return bytesToBase64(new Uint8Array(bits));
}

export async function encryptAsymm(string: string, key: string) {
	const publicKey = await crypto.subtle.importKey('spki', base64ToBytes(key), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, [
		'encrypt',
	]);
	const ciphertext = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, encoder.encode(string));
	return bytesToBase64(new Uint8Array(ciphertext));
}

export async function decryptAsymm(string: string, key: string, passphrase: string) {
	const privateKey = await importPrivateKey(key, passphrase);
	const plaintext = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, base64ToBytes(string));
	return decoder.decode(plaintext);
}

export async function encryptSym(string: string, key: string, iv: string) {
	const symKey = await crypto.subtle.importKey('raw', base64ToBytes(key), { name: 'AES-CBC' }, false, ['encrypt']);
	const ciphertext = await crypto.subtle.encrypt({ name: 'AES-CBC', iv: base64ToBytes(iv) }, symKey, encoder.encode(string));
	return bytesToBase64(new Uint8Array(ciphertext));
}

export async function decryptSym(string: string, key: string, iv: string) {
	const symKey = await crypto.subtle.importKey('raw', base64ToBytes(key), { name: 'AES-CBC' }, false, ['decrypt']);
	const plaintext = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: base64ToBytes(iv) }, symKey, base64ToBytes(string));
	return decoder.decode(plaintext);
}

export async function encrypt(text: string, keyAsymm: string, iv: string) {
	const keySym = generateKeySym();
	const encryptedSym = await encryptSym(text, keySym, iv);
	return JSON.stringify({
		content: encryptedSym,
		key: await encryptAsymm(keySym, keyAsymm),
	});
}

export async function decrypt(text: string, keyAsymm: string, passphrase: string, iv: string) {
	const { key: encryptedKeySym, content: encryptedSym } = JSON.parse(text);
	const keySym = await decryptAsymm(encryptedKeySym, keyAsymm, passphrase);
	return decryptSym(encryptedSym, keySym, iv);
}
