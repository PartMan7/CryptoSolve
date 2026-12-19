import { deriveKeySym, encryptSym, generateIv, generateKeySym, getNormalizer, VERSION } from './utils.js';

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

export async function createShareable(pairs: [string, string | string[]][], output?: string, normalize: Normalizer = 'id') {
	const normalizer = typeof normalize === 'function' ? normalize : getNormalizer(normalize)!;
	const nStr = typeof normalize === 'function' ? 'custom' : normalize;
	const answerLists = pairs.map(([, a]) => (Array.isArray(a) ? a : [a]));

	const data: string[] = [];
	const iv = generateIv();
	let trueKey = generateKeySym();
	const startKey = trueKey;

	async function encryptTrueKey(key: string, answers: string[]) {
		const aks: string[] = [];
		for (const answer of answers) {
			const symKey = await deriveKeySym(normalizer!(answer), iv);
			aks.push(await encryptSym(key, symKey, iv));
		}
		while (aks.length < 5) aks.push(await encryptSym(generateKeySym(), generateKeySym(), iv));
		for (let i = aks.length - 1; i > 0; i--) {
			const j = Math.floor(Math.random() * (i + 1));
			[aks[i], aks[j]] = [aks[j], aks[i]];
		}
		return aks;
	}

	for (let i = 0; i < pairs.length; i++) {
		const [q] = pairs[i];
		const nextKey = generateKeySym();
		const dataToEncrypt: BaseQuestion = { q, k: await encryptTrueKey(nextKey, answerLists[i]) };
		if (pairs[i - 1]) dataToEncrypt.a = answerLists[i - 1];
		data.push(await encryptSym(JSON.stringify(dataToEncrypt), trueKey, iv));
		trueKey = nextKey;
	}

	const finalTerm: FinalResult = { a: answerLists.at(-1)! };
	if (output) finalTerm.o = output;
	data.push(await encryptSym(JSON.stringify(finalTerm), trueKey, iv));

	const hunt: Hunt = { d: data, k: await encryptTrueKey(startKey, ['init']), i: iv, n: nStr, v: VERSION };
	const huntJSON = JSON.stringify(hunt);

	return huntJSON;
}
