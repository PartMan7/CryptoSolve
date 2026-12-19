import type { NormalizerStrType as NormalizerType } from './utils.js';
type Normalizer = NormalizerType | ((str: string) => string);
export type Hunt = {
    /** The data to encrypt */
    d: string[];
    /** The read keys, one per acceptable answer */
    k: string[];
    /** The IV */
    i: string;
    /** The normalizer type */
    n: NormalizerType;
    /** The hunt version */
    v: string;
};
export type BaseQuestion = {
    /** The question */
    q: string;
    /** The read keys, one per acceptable answer */
    k: string[];
    /** The acceptable answers to the previous question */
    a?: string[];
};
export type FinalResult = {
    a: string[];
    o?: string;
};
export type Question = BaseQuestion | FinalResult;
export declare function createShareable(pairs: [string, string | string[]][], output?: string, normalize?: Normalizer): Promise<string>;
export {};
