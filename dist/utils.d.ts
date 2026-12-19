export declare const VERSION = "2.0";
export type NormalizerStrType = 'id' | 'trim' | 'alphanumeric' | 'showdown' | 'custom';
export declare function getNormalizer(type: NormalizerStrType): (str: string) => string;
export declare function generateIv(): string;
export declare function generateKeysAsymm(passphrase: string): Promise<{
    readKey: string;
    writeKey: string;
}>;
export declare function generateKeySym(): string;
export declare function deriveKeySym(passphrase: string, salt: string): Promise<string>;
export declare function encryptAsymm(string: string, key: string): Promise<string>;
export declare function decryptAsymm(string: string, key: string, passphrase: string): Promise<string>;
export declare function encryptSym(string: string, key: string, iv: string): Promise<string>;
export declare function decryptSym(string: string, key: string, iv: string): Promise<string>;
export declare function encrypt(text: string, keyAsymm: string, iv: string): Promise<string>;
export declare function decrypt(text: string, keyAsymm: string, passphrase: string, iv: string): Promise<string>;
