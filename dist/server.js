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
exports.createShareable = void 0;
const utils_js_1 = require("./utils.js");
function createShareable(pairs, output, normalize = 'id') {
    return __awaiter(this, void 0, void 0, function* () {
        const normalizer = typeof normalize === 'function' ? normalize : (0, utils_js_1.getNormalizer)(normalize);
        const nStr = typeof normalize === 'function' ? 'custom' : normalize;
        const answerLists = pairs.map(([, a]) => (Array.isArray(a) ? a : [a]));
        const data = [];
        const iv = (0, utils_js_1.generateIv)();
        let trueKey = (0, utils_js_1.generateKeySym)();
        const startKey = trueKey;
        function encryptTrueKey(key, answers) {
            return __awaiter(this, void 0, void 0, function* () {
                const aks = [];
                for (const answer of answers) {
                    const symKey = yield (0, utils_js_1.deriveKeySym)(normalizer(answer), iv);
                    aks.push(yield (0, utils_js_1.encryptSym)(key, symKey, iv));
                }
                while (aks.length < 5)
                    aks.push(yield (0, utils_js_1.encryptSym)((0, utils_js_1.generateKeySym)(), (0, utils_js_1.generateKeySym)(), iv));
                for (let i = aks.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [aks[i], aks[j]] = [aks[j], aks[i]];
                }
                return aks;
            });
        }
        for (let i = 0; i < pairs.length; i++) {
            const [q] = pairs[i];
            const nextKey = (0, utils_js_1.generateKeySym)();
            const dataToEncrypt = { q, k: yield encryptTrueKey(nextKey, answerLists[i]) };
            if (pairs[i - 1])
                dataToEncrypt.a = answerLists[i - 1];
            data.push(yield (0, utils_js_1.encryptSym)(JSON.stringify(dataToEncrypt), trueKey, iv));
            trueKey = nextKey;
        }
        const finalTerm = { a: answerLists.at(-1) };
        if (output)
            finalTerm.o = output;
        data.push(yield (0, utils_js_1.encryptSym)(JSON.stringify(finalTerm), trueKey, iv));
        const hunt = { d: data, k: yield encryptTrueKey(startKey, ['init']), i: iv, n: nStr, v: utils_js_1.VERSION };
        const huntJSON = JSON.stringify(hunt);
        return huntJSON;
    });
}
exports.createShareable = createShareable;
