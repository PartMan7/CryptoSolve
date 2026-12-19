import { encrypt, generateIv, generateKeysAsymm, getNormalizer } from 'utils';

import type { NormalizerStrType as NormalizerType } from 'utils';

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

export async function createShareable(pairs: [string, string][], output?: string, normalize: Normalizer = 'id') {
	const normalizer = typeof normalize === 'function' ? normalize : getNormalizer(normalize)!;
	const nStr = typeof normalize === 'function' ? 'custom' : normalize;

	const data = [];
	const iv = generateIv();
	const { readKey: startReadKey, writeKey: startWriteKey } = await generateKeysAsymm(normalizer('init'));
	const writeKeys = [startWriteKey];

	for (let i = 0; i < pairs.length; i++) {
		const [q, a] = pairs[i];
		const aId = normalizer!(a);
		const { readKey, writeKey } = await generateKeysAsymm(aId);
		writeKeys.push(writeKey);
		const dataToEncrypt: BaseQuestion = { q, k: readKey };
		if (pairs[i - 1]) dataToEncrypt.a = pairs[i - 1][1];
		data.push(await encrypt(JSON.stringify(dataToEncrypt), writeKeys.at(-2)!, iv));
	}

	const finalTerm: FinalResult = { a: pairs.at(-1)![1] };
	if (output) finalTerm.o = output;
	data.push(await encrypt(JSON.stringify(finalTerm), writeKeys.at(-1)!, iv));

	const hunt: Hunt = { d: data, k: startReadKey, i: iv, n: nStr };
	const huntJSON = JSON.stringify(hunt);

	return huntJSON;
}
