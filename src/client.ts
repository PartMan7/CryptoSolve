import { decryptSym, deriveKeySym, getNormalizer, VERSION } from './utils.js';
import type { Hunt as ServerHunt, Question as QuestionResult, BaseQuestion } from './server.js';

type GuessResult =
	| {
			success: true;
			nextQuestion?: string;
			answers: string[];
			completed: boolean;
			output?: string | null;
	  }
	| {
			success: false;
			nextQuestion: undefined;
			answers: null;
			completed: false;
			output?: undefined;
	  };

type QuestionSolve = {
	question: string;
	_key?: string[];
	answer?: string;
	guesses: string[];
	startTime: number;
	timeTaken?: number;
};

type Status = {
	time: number;
	currentQuestion: string | null;
	solveCount: number;
	totalQuestions: number;
	completed: boolean;
};

class Hunt {
	questions: QuestionSolve[];
	length: number;
	success = false;
	output?: string | null;

	private _normalizer: (str: string) => string;
	private _startReadKey: string[];
	private _iv: string;
	private _data: string[];

	constructor(huntJSON: string, normalizeOverride?: (ans: string) => string) {
		const { d: data, k: startReadKey, i: iv, n: normalizeStr, v: huntVersion } = JSON.parse(huntJSON) as ServerHunt;
		const normalizer = getNormalizer(normalizeStr) ?? normalizeOverride;
		if (!normalizer) throw new Error('Missing normalizer!');
		this._normalizer = normalizer;
		this._startReadKey = startReadKey;
		this._data = data;
		this.length = data.length;
		this._iv = iv;
		this.questions = [];

		if (huntVersion !== VERSION) {
			// eslint-disable-next-line no-console -- production warning
			console.error(`CryptoSolve client version mismatch: ${huntVersion} !== ${VERSION} (hunt might not work properly)`);
		}
	}

	private async _tryDecrypt(block: string, aks: string[], passphrase: string): Promise<QuestionResult | null> {
		const symKey = await deriveKeySym(passphrase, this._iv);
		const candidates: string[] = [];
		for (const ak of aks) {
			try {
				candidates.push(await decryptSym(ak, symKey, this._iv));
			} catch {
				// Wrong answer: this ak does not yield a candidate key
			}
		}
		for (const candidate of candidates) {
			try {
				const parsed = JSON.parse(await decryptSym(block, candidate, this._iv)) as QuestionResult;
				if (parsed && typeof parsed === 'object') return parsed;
			} catch {
				// Wrong candidate key: try the next one
			}
		}
		return null;
	}

	static async create(huntJSON: string, normalize?: (ans: string) => string) {
		const hunt = new Hunt(huntJSON, normalize);

		if (hunt._data.length === 0) throw new Error('No data!');
		const firstTerm = (await hunt._tryDecrypt(
			hunt._data.shift()!,
			hunt._startReadKey,
			hunt._normalizer('init')
		)) as BaseQuestion | null;
		if (!firstTerm) throw new Error('Failed to decrypt first question!');
		hunt.length = hunt._data.length;
		hunt.questions.push({ question: firstTerm.q, guesses: [], startTime: Date.now(), _key: firstTerm.k });

		return hunt;
	}

	status(): Status {
		return {
			time: this.success
				? this.questions.map(q => q.timeTaken!).reduce((a, b) => a + b, 0)
				: Date.now() - this.questions[0]!.startTime,
			currentQuestion: this.success ? null : this.questions.at(-1)!.question,
			solveCount: this.questions.length - 1,
			totalQuestions: this.length,
			completed: this.success,
		};
	}

	async guess(ans: string): Promise<GuessResult> {
		if (this._data.length === 0) throw new Error('No data!');
		const ansId = this._normalizer(ans);
		if (this.success) throw new Error('Fully solved!');

		this.questions.at(-1)!.guesses.push(ans);

		const current = this.questions.at(-1)!;
		const element = await this._tryDecrypt(this._data[0], current._key!, ansId);
		if (!element) {
			return {
				success: false,
				nextQuestion: undefined,
				answers: null,
				completed: false,
			};
		}

		this._data.shift();
		current.answer = ans;
		current.timeTaken = Date.now() - current.startTime;

		if ('k' in element) {
			// Next question
			this.questions.push({ question: element.q, guesses: [], startTime: Date.now(), _key: element.k });
		} else {
			// Completed
			this.success = true;
			if (element.o) this.output = element.o;
			else this.output = null;
		}
		return {
			success: true,
			nextQuestion: 'q' in element ? element.q : undefined,
			answers: element.a!,
			completed: this.success,
		};
	}
}

export function createClient(huntJSON: string, normalize?: (ans: string) => string) {
	return Hunt.create(huntJSON, normalize);
}
