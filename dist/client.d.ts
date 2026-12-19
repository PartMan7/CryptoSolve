type GuessResult = {
    success: true;
    nextQuestion?: string;
    answers: string[];
    completed: boolean;
    output?: string | null;
} | {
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
declare class Hunt {
    questions: QuestionSolve[];
    length: number;
    success: boolean;
    output?: string | null;
    private _normalizer;
    private _startReadKey;
    private _iv;
    private _data;
    constructor(huntJSON: string, normalizeOverride?: (ans: string) => string);
    private _tryDecrypt;
    static create(huntJSON: string, normalize?: (ans: string) => string): Promise<Hunt>;
    status(): Status;
    guess(ans: string): Promise<GuessResult>;
}
export declare function createClient(huntJSON: string, normalize?: (ans: string) => string): Promise<Hunt>;
export {};
