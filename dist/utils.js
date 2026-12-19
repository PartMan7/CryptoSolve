"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.decrypt = exports.encrypt = exports.decryptSym = exports.encryptSym = exports.decryptAsymm = exports.encryptAsymm = exports.deriveKeySym = exports.generateKeySym = exports.generateKeysAsymm = exports.generateIv = exports.getNormalizer = exports.VERSION = void 0;
exports.VERSION = '2.0';
function getNormalizer(type) {
    switch (type) {
        case 'id':
            return (str) => str.toLowerCase().replace(/[^a-z0-9]/g, '');
        case 'trim':
            return (str) => str.trim();
        case 'alphanumeric':
            return (str) => str.replace(/[^a-zA-Z0-9]/g, '');
        case 'showdown':
            return (str) => str
                .normalize('NFD')
                .toLowerCase()
                .replace(/[^a-z0-9]/g, '');
        case 'custom':
            return null;
        default:
            throw new Error('Missing normalizer');
    }
}
exports.getNormalizer = getNormalizer;
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PBKDF2_ITERATIONS = 100000;
function bytesToBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000)
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(bin);
}
function base64ToBytes(base64) {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++)
        bytes[i] = bin.charCodeAt(i);
    return bytes;
}
function randomBytes(length) {
    return crypto.getRandomValues(new Uint8Array(length));
}
// WebCrypto cannot export a passphrase-encrypted private key, so readKey is
// the pkcs8 bytes wrapped with an AES-GCM key derived from the passphrase:
// base64(salt).base64(iv).base64(ciphertext)
function deriveWrapKey(passphrase, salt) {
    return __awaiter(this, void 0, void 0, function* () {
        const baseKey = yield crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: new Uint8Array(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, baseKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
}
function importPrivateKey(wrappedKey, passphrase) {
    return __awaiter(this, void 0, void 0, function* () {
        const [salt, iv, ciphertext] = wrappedKey.split('.').map(part => base64ToBytes(part));
        const wrapKey = yield deriveWrapKey(passphrase, salt);
        const pkcs8 = yield crypto.subtle.decrypt({ name: 'AES-GCM', iv }, wrapKey, ciphertext);
        return crypto.subtle.importKey('pkcs8', pkcs8, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
    });
}
function generateIv() {
    return bytesToBase64(randomBytes(16));
}
exports.generateIv = generateIv;
function generateKeysAsymm(passphrase) {
    return __awaiter(this, void 0, void 0, function* () {
        const keyPair = yield crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt']);
        const [spki, pkcs8] = yield Promise.all([
            crypto.subtle.exportKey('spki', keyPair.publicKey),
            crypto.subtle.exportKey('pkcs8', keyPair.privateKey),
        ]);
        const salt = randomBytes(16);
        const iv = randomBytes(12);
        const wrapKey = yield deriveWrapKey(passphrase, salt);
        const wrapped = yield crypto.subtle.encrypt({ name: 'AES-GCM', iv }, wrapKey, new Uint8Array(pkcs8));
        const readKey = [salt, iv, new Uint8Array(wrapped)].map(bytesToBase64).join('.');
        return { readKey, writeKey: bytesToBase64(new Uint8Array(spki)) };
    });
}
exports.generateKeysAsymm = generateKeysAsymm;
function generateKeySym() {
    return bytesToBase64(randomBytes(32));
}
exports.generateKeySym = generateKeySym;
function deriveKeySym(passphrase, salt) {
    return __awaiter(this, void 0, void 0, function* () {
        const baseKey = yield crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveBits']);
        const bits = yield crypto.subtle.deriveBits({ name: 'PBKDF2', salt: base64ToBytes(salt), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' }, baseKey, 256);
        return bytesToBase64(new Uint8Array(bits));
    });
}
exports.deriveKeySym = deriveKeySym;
function encryptAsymm(string, key) {
    return __awaiter(this, void 0, void 0, function* () {
        const publicKey = yield crypto.subtle.importKey('spki', base64ToBytes(key), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, [
            'encrypt',
        ]);
        const ciphertext = yield crypto.subtle.encrypt({ name: 'RSA-OAEP' }, publicKey, encoder.encode(string));
        return bytesToBase64(new Uint8Array(ciphertext));
    });
}
exports.encryptAsymm = encryptAsymm;
function decryptAsymm(string, key, passphrase) {
    return __awaiter(this, void 0, void 0, function* () {
        const privateKey = yield importPrivateKey(key, passphrase);
        const plaintext = yield crypto.subtle.decrypt({ name: 'RSA-OAEP' }, privateKey, base64ToBytes(string));
        return decoder.decode(plaintext);
    });
}
exports.decryptAsymm = decryptAsymm;
function encryptSym(string, key, iv) {
    return __awaiter(this, void 0, void 0, function* () {
        const symKey = yield crypto.subtle.importKey('raw', base64ToBytes(key), { name: 'AES-CBC' }, false, ['encrypt']);
        const ciphertext = yield crypto.subtle.encrypt({ name: 'AES-CBC', iv: base64ToBytes(iv) }, symKey, encoder.encode(string));
        return bytesToBase64(new Uint8Array(ciphertext));
    });
}
exports.encryptSym = encryptSym;
function decryptSym(string, key, iv) {
    return __awaiter(this, void 0, void 0, function* () {
        const symKey = yield crypto.subtle.importKey('raw', base64ToBytes(key), { name: 'AES-CBC' }, false, ['decrypt']);
        const plaintext = yield crypto.subtle.decrypt({ name: 'AES-CBC', iv: base64ToBytes(iv) }, symKey, base64ToBytes(string));
        return decoder.decode(plaintext);
    });
}
exports.decryptSym = decryptSym;
function encrypt(text, keyAsymm, iv) {
    return __awaiter(this, void 0, void 0, function* () {
        const keySym = generateKeySym();
        const encryptedSym = yield encryptSym(text, keySym, iv);
        return JSON.stringify({
            content: encryptedSym,
            key: yield encryptAsymm(keySym, keyAsymm),
        });
    });
}
exports.encrypt = encrypt;
function decrypt(text, keyAsymm, passphrase, iv) {
    return __awaiter(this, void 0, void 0, function* () {
        const { key: encryptedKeySym, content: encryptedSym } = JSON.parse(text);
        const keySym = yield decryptAsymm(encryptedKeySym, keyAsymm, passphrase);
        return decryptSym(encryptedSym, keySym, iv);
    });
}
exports.decrypt = decrypt;
