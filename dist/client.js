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
exports.createClient = void 0;
const utils_js_1 = require("./utils.js");
class Hunt {
    constructor(huntJSON, normalizeOverride) {
        var _a;
        this.success = false;
        const { d: data, k: startReadKey, i: iv, n: normalizeStr, v: huntVersion } = JSON.parse(huntJSON);
        const normalizer = (_a = (0, utils_js_1.getNormalizer)(normalizeStr)) !== null && _a !== void 0 ? _a : normalizeOverride;
        if (!normalizer)
            throw new Error('Missing normalizer!');
        this._normalizer = normalizer;
        this._startReadKey = startReadKey;
        this._data = data;
        this.length = data.length;
        this._iv = iv;
        this.questions = [];
        if (huntVersion !== utils_js_1.VERSION) {
            // eslint-disable-next-line no-console -- production warning
            console.error(`CryptoSolve client version mismatch: ${huntVersion} !== ${utils_js_1.VERSION} (hunt might not work properly)`);
        }
    }
    _tryDecrypt(block, aks, passphrase) {
        return __awaiter(this, void 0, void 0, function* () {
            const symKey = yield (0, utils_js_1.deriveKeySym)(passphrase, this._iv);
            const candidates = [];
            for (const ak of aks) {
                try {
                    candidates.push(yield (0, utils_js_1.decryptSym)(ak, symKey, this._iv));
                }
                catch (_a) {
                    // Wrong answer: this ak does not yield a candidate key
                }
            }
            for (const candidate of candidates) {
                try {
                    const parsed = JSON.parse(yield (0, utils_js_1.decryptSym)(block, candidate, this._iv));
                    if (parsed && typeof parsed === 'object')
                        return parsed;
                }
                catch (_b) {
                    // Wrong candidate key: try the next one
                }
            }
            return null;
        });
    }
    static create(huntJSON, normalize) {
        return __awaiter(this, void 0, void 0, function* () {
            const hunt = new Hunt(huntJSON, normalize);
            if (hunt._data.length === 0)
                throw new Error('No data!');
            const firstTerm = (yield hunt._tryDecrypt(hunt._data.shift(), hunt._startReadKey, hunt._normalizer('init')));
            if (!firstTerm)
                throw new Error('Failed to decrypt first question!');
            hunt.length = hunt._data.length;
            hunt.questions.push({ question: firstTerm.q, guesses: [], startTime: Date.now(), _key: firstTerm.k });
            return hunt;
        });
    }
    status() {
        return {
            time: this.success
                ? this.questions.map(q => q.timeTaken).reduce((a, b) => a + b, 0)
                : Date.now() - this.questions[0].startTime,
            currentQuestion: this.success ? null : this.questions.at(-1).question,
            solveCount: this.questions.length - 1,
            totalQuestions: this.length,
            completed: this.success,
        };
    }
    guess(ans) {
        return __awaiter(this, void 0, void 0, function* () {
            if (this._data.length === 0)
                throw new Error('No data!');
            const ansId = this._normalizer(ans);
            if (this.success)
                throw new Error('Fully solved!');
            this.questions.at(-1).guesses.push(ans);
            const current = this.questions.at(-1);
            const element = yield this._tryDecrypt(this._data[0], current._key, ansId);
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
            }
            else {
                // Completed
                this.success = true;
                if (element.o)
                    this.output = element.o;
                else
                    this.output = null;
            }
            return {
                success: true,
                nextQuestion: 'q' in element ? element.q : undefined,
                answers: element.a,
                completed: this.success,
            };
        });
    }
}
function createClient(huntJSON, normalize) {
    return Hunt.create(huntJSON, normalize);
}
exports.createClient = createClient;
