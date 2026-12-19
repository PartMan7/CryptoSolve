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
const utils_1 = require("./utils");
function createShareable(pairs, output, normalize = 'id') {
    return __awaiter(this, void 0, void 0, function* () {
        const normalizer = typeof normalize === 'function' ? normalize : (0, utils_1.getNormalizer)(normalize);
        const nStr = typeof normalize === 'function' ? 'custom' : normalize;
        const data = [];
        const iv = (0, utils_1.generateIv)();
        const { readKey: startReadKey, writeKey: startWriteKey } = yield (0, utils_1.generateKeysAsymm)(normalizer('init'));
        const writeKeys = [startWriteKey];
        for (let i = 0; i < pairs.length; i++) {
            const [q, a] = pairs[i];
            const aId = normalizer(a);
            const { readKey, writeKey } = yield (0, utils_1.generateKeysAsymm)(aId);
            writeKeys.push(writeKey);
            const dataToEncrypt = { q, k: readKey };
            if (pairs[i - 1])
                dataToEncrypt.a = pairs[i - 1][1];
            data.push(yield (0, utils_1.encrypt)(JSON.stringify(dataToEncrypt), writeKeys.at(-2), iv));
        }
        const finalTerm = { a: pairs.at(-1)[1] };
        if (output)
            finalTerm.o = output;
        data.push(yield (0, utils_1.encrypt)(JSON.stringify(finalTerm), writeKeys.at(-1), iv));
        const hunt = { d: data, k: startReadKey, i: iv, n: nStr };
        const huntJSON = JSON.stringify(hunt);
        return huntJSON;
    });
}
exports.createShareable = createShareable;
