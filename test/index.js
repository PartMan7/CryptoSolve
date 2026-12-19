const { expect } = require('chai');

const {
	Utils: { encrypt, encryptSym, encryptAsymm, decrypt, decryptSym, decryptAsymm, generateIv, generateKeySym, generateKeysAsymm },
	createShareable,
	createClient,
} = require('index');

let huntJSON;

describe('Utils', function () {
	this.timeout(5_000);

	it('should be able to generate an iv', () => {
		const iv = generateIv();
		expect(iv).to.be.a('string');
	});
	it('should be able to generate a symmetric key', () => {
		const key = generateKeySym();
		expect(key).to.be.a('string');
	});
	it('should be able to perform symmetric encryption and decryption', async () => {
		const iv = generateIv();
		const key = generateKeySym();
		const textToEncrypt = 'test string';
		expect(await decryptSym(await encryptSym(textToEncrypt, key, iv), key, iv)).to.equal(textToEncrypt);
	});

	it('should be able to generate asymmetric keys', async () => {
		const { readKey, writeKey } = await generateKeysAsymm('passphrase');
		expect(readKey).to.be.a('string');
		expect(writeKey).to.be.a('string');
	});
	it('should be able to perform asymmetric encryption and decryption', async () => {
		const { readKey, writeKey } = await generateKeysAsymm('passphrase');
		const textToEncrypt = 'test string';
		expect(await decryptAsymm(await encryptAsymm(textToEncrypt, writeKey), readKey, 'passphrase')).to.equal(textToEncrypt);
	});

	it('should be able to perform the custom encryption and decryption', async () => {
		const iv = generateIv();
		const { readKey, writeKey } = await generateKeysAsymm('passphrase');
		const textToEncrypt = 'test string';
		expect(await decrypt(await encrypt(textToEncrypt, writeKey, iv), readKey, 'passphrase', iv)).to.equal(textToEncrypt);
	});
});

describe('Server', function () {
	this.timeout(10_000);
	const hunt = [
		['Question 1', 'Answer 1'],
		['Question 2', 'Answer 2'],
		['Question 3', 'Answer 3'],
	];

	it('should be able to generate the string', async () => {
		huntJSON = await createShareable(hunt, 'secret_token');
		expect(huntJSON).to.be.a('string');
	});
});

describe('Client', () => {
	let Hunt;
	function log(...args) {
		return console.log('      ', ...args);
	}

	it('should be able to instantiate the client', async () => {
		Hunt = await createClient(huntJSON);
		log('Question:', Hunt.questions[0].question);
	});
	it('should have the right length', () => {
		expect(Hunt.length).to.equal(3);
	});
	it('should not have the success result yet', () => {
		expect(Hunt.success).to.equal(false);
	});

	it('should handle incorrect guesses', async () => {
		expect((await Hunt.guess('Answer 2')).success).to.equal(false);
	});
	it('should handle correct guesses', async () => {
		expect(await Hunt.guess('Answer 1')).to.deep.equal({
			success: true,
			nextQuestion: 'Question 2',
			answers: ['Answer 1'],
			completed: false,
		});
		log('Question:', Hunt.questions[0].question);
		log('Answer:', Hunt.questions[0].answer);
	});
	it('should handle non-normalized guesses', async () => {
		expect(await Hunt.guess('answer 2!')).to.deep.equal({
			success: true,
			nextQuestion: 'Question 3',
			answers: ['Answer 2'],
			completed: false,
		});
		log('Answer:', Hunt.questions[1].answer);
		log('Question:', Hunt.questions[2].question);
	});
	it('should resolve the hunt ending correctly', async () => {
		expect(await Hunt.guess('Answer 3')).to.deep.equal({
			success: true,
			nextQuestion: undefined,
			answers: ['Answer 3'],
			completed: true,
		});
		log('Answer:', Hunt.questions[2].answer);
	});
	it('should block guesses after the hunt ends', async () => {
		try {
			await Hunt.guess('Answer... 4?');
		} catch {
			return;
		}
		throw new Error('Hunt was not blocked');
	});
	it('should record the success token', () => {
		expect(Hunt.output).to.equal('secret_token');
	});
});

describe('Client (multiple answers)', function () {
	this.timeout(10_000);
	let MultiHunt;

	it('should be able to generate the string', async () => {
		const multi = [
			['Question 1', ['Answer 1', 'Answer One']],
			['Question 2', ['Answer 2', 'Answer Two']],
		];
		MultiHunt = await createClient(await createShareable(multi, 'multi_token'));
		expect(MultiHunt.questions[0].question).to.equal('Question 1');
		expect(MultiHunt.questions[0]._key).to.have.lengthOf(5);
	});
	it('should reject answers outside the array', async () => {
		expect((await MultiHunt.guess('Answer 3')).success).to.equal(false);
	});
	it('should accept any answer in the array', async () => {
		expect(await MultiHunt.guess('Answer One')).to.deep.equal({
			success: true,
			nextQuestion: 'Question 2',
			answers: ['Answer 1', 'Answer One'],
			completed: false,
		});
	});
	it('should accept a non-normalized alias and finish', async () => {
		expect(await MultiHunt.guess('answer two!')).to.deep.equal({
			success: true,
			nextQuestion: undefined,
			answers: ['Answer 2', 'Answer Two'],
			completed: true,
		});
		expect(MultiHunt.output).to.equal('multi_token');
	});
});
