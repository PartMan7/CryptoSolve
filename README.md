# CryptoSolve

CryptoSolve is (meant to be) a cryptographically secure mechanism of guaranteeing a user successfully answering a set of questions with the correct answers in order to uncover a token. In simple terms, CryptoSolve has two parts - the 'host' creates a shareable JSON string and distributes it to 'clients' to crack. It's designed to be as fast as possible on the client end while having minimal configuration needed (both the shareable and client can be generated in one line each).

Also, I'm not a cryptography scientist, so please let me know if you discover any vulnerabilities in this.


## Usage

JavaScript
```javascript
// Generator
const { createShareable } = require('cryptosolve');
const qna = [
	['Question 1', 'Answer 1'],
	['Question 2', 'Answer 2'],
	['Question 3', 'Answer 3']
];

const shareJSON = await createShareable(qna, 'success_token');


// Client
const { createClient } = require('cryptosolve');

const client = await createClient(shareJSON);

client.success; // false
client.questions[0].question; // Question 1
await client.guess('Answer 1'); // { success: true, nextQuestion: 'Question 2', answers: ['Answer 1'], completed: false }
client.questions[1].question; // Question 2
await client.guess('Answer 1'); // { success: false, nextQuestion: undefined, answers: null, completed: false }
client.questions[2]; // undefined
await client.guess('Answer 2'); // { success: true, nextQuestion: 'Question 3', answers: ['Answer 2'], completed: false }
client.questions[2].question; // Question 3
await client.guess('Answer 3'); // { success: true, nextQuestion: undefined, answers: ['Answer 3'], completed: true }
client.length === client.questions.length; // true
client.output; // success_token
```

TypeScript
```typescript
// Generator
import { createShareable } from 'cryptosolve';
const qna: [string, string][] = [
	['Question 1', 'Answer 1'],
	['Question 2', 'Answer 2'],
	['Question 3', 'Answer 3']
];

const shareJSON: string = await createShareable(qna, 'success_token');


// Client
import { createClient } from 'cryptosolve';

const client = await createClient(shareJSON);

client.success; // false
client.questions[0].question; // Question 1
await client.guess('Answer 1'); // { success: true, nextQuestion: 'Question 2', answers: ['Answer 1'], completed: false }
client.questions[1].question; // Question 2
await client.guess('Answer 1'); // { success: false, nextQuestion: undefined, answers: null, completed: false }
client.questions[2]; // undefined
await client.guess('Answer 2'); // { success: true, nextQuestion: 'Question 3', answers: ['Answer 2'], completed: false }
client.questions[2].question; // Question 3
await client.guess('Answer 3'); // { success: true, nextQuestion: undefined, answers: ['Answer 3'], completed: true }
client.length === client.questions.length; // true
client.output; // success_token
```

## Installation and Requirements

CryptoSolve has zero external dependencies (it uses the WebCrypto API), and requires Node.js v20 or higher to run.

You can install CryptoSolve in your projects through `npm install cryptosolve` or `yarn install cryptosolve`, depending on your package manager.

Node.js `require('cryptosolve')` loads the CommonJS build (`dist/index.js`). ESM consumers (`import { createClient } from 'cryptosolve'`, bundlers) load `dist/esm/index.js` through the `exports` field in `package.json`.

### Browser, single HTML page (jsDelivr CDN)

The ESM build is served straight from the published npm package — its relative imports (`./utils.js`, etc.) resolve on the CDN, no bundler or loader needed:

```html
<script type="module">
import { createClient } from 'https://cdn.jsdelivr.net/npm/cryptosolve@1.0.4/dist/esm/index.js';

const client = await createClient(shareJSON); // shareable string, generated offline with createShareable
questionEl.textContent = client.questions.at(-1).question;
// const result = await client.guess(answerInput.value);
</script>
```

Pin a version (or, with `dist/` committed, a tag/commit via `https://cdn.jsdelivr.net/gh/PartMan7/CryptoSolve@<tag>/dist/esm/index.js`). Browsers require a secure context for WebCrypto — serve the page over HTTPS or `http://localhost`.


## Documentation

CryptoSolve exports a `Utils` object alongside `createShareable` and `createClient` with the encryption and key-generation algorithms. I'm too lazy to go and document those, but feel free to refer to the source code - it's fairly neat and tidy!

```typescript
{
	createShareable (qna: [string, string | string[]][], output?: string, normalize?: 'id' | 'trim' | 'alphanumeric' | 'showdown' | ((answer: string) => string)): Promise<string>;
	createClient (shareJSON: string, normalize?: ((answer: string) => string)): Promise<Hunt>;
}
```
### createShareable
`createShareable` is responsible for creating the distributable string for a CryptoSolve Client to solve. It takes the first argument as a list of question-solution pairs and the second as the output token to be displayed on successfully solving all questions. If the output is falsy, no output token is created. Each answer may be a single string or an array of acceptable answers; any entry in the array (after normalization) unlocks the next block, and a successful guess reports the full array for that question.

For ease-of-solving, a normalizing feature has also been implemented. By default, answers are normalized to their IDs (lowercased, with all non-alphanumeric characters removed). You may specify `'trim'`, `'alphanumeric'` or `'showdown'` for the corresponding normalizing functions, or specify your own function. Do note that due to security reasons, if you provide your own custom normalizing function, you will have to independently distribute this to the clients.

### createClient
`createClient` takes in the shareable JSON as a required parameter, and optionally lets the client set their normalizing function if the source shareable used a custom normalizer (see above). It returns a Promise resolving to a single instance of a CryptoSolve Client.


```typescript
{
	questions: { question: string; answer?: string; guesses: string[]; startTime: number; timeTaken?: number }[]; // List of all revealed questions
	length: number; // Total number of questions
	success: boolean; // false; true only after solving all questions
	output?: string | null; // Success token; set only after solving all questions and if the generator specified one

	guess: (answer: string) => Promise<GuessResult>; // Guesses an answer to continue. On a successful guess, the next question (if possible) is pushed into the `questions` array. Resolves to `{ success: true, nextQuestion, answers, completed }` for a correct guess and `{ success: false, nextQuestion: undefined, answers: null, completed: false }` for an incorrect one. Throws an error if already completed or another error occurs.
}
```

## Algorithms and Methodology
CryptoSolver uses multi-encryption to asymmetrically and securely store questions, answers, and the success token.

* Symmetric Encryption<br/>CryptoSolver uses the AES-256-CBC cipher with a randomized IV (included in the shareable) for symmetric-key-based encryption.
* Multiple Answers<br/>For each question, CryptoSolver generates a random true key for the following block and symmetrically encrypts it once per acceptable answer, using a PBKDF2-derived key from the normalized answer. All of these encryptions are stored in place of the single read key, padded with random ciphertexts (and shuffled) to at least five entries so the number of valid answers is not revealed. To guess, the client symmetrically decrypts each of them with the normalized guess, then tries every resulting candidate key against the next block until one decrypts it.

In order to keep the encrypted values secure at every point while keeping client computation minimal, a sacrifice has been made on the scalability - the more question-answer pairs that you encrypt, the longer the final shareable JSON will be.


Shoutouts [@aQrator](https://github.com/aQrator) for the inspiration!
