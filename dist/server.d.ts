import type { NormalizerStrType as NormalizerType } from './utils';
type Normalizer = NormalizerType | ((str: string) => string);
export type Hunt = {
    /** The data to encrypt */
    d: string[];
    /** The read key */
    k: string;
    /** The IV */
    i: string;
    /** The normalizer type */
    n: NormalizerType;
};
export type BaseQuestion = {
    /** The question */
    q: string;
    /** The read key */
    k: string;
    /** The answer */
    a?: string;
};
export type FinalResult = {
    a: string;
    o?: string;
};
export type Question = BaseQuestion | FinalResult;
export declare function createShareable(pairs: [string, string][], output?: string, normalize?: Normalizer): Promise<string>;
export {};
