// 2P split-screen duel rules, kept pure so they can be unit-tested headlessly.
// Both humans race the full lap count against the AI field; the duel is
// decided when both humans have finished (earlier finish time wins), or when
// the grace period after the first human finish runs out — then a finished
// human beats an unfinished one, and two unfinished humans are ranked by
// race progress.

export const VERSUS_GRACE_SECONDS = 60;

export function duelState(humans, raceTime, graceSeconds = VERSUS_GRACE_SECONDS) {
    const [a, b] = humans;
    if (a.finished && b.finished) {
        return {done: true, winnerIndex: a.finishTime <= b.finishTime ? 0 : 1, reason: 'both-finished'};
    }
    const firstFinish = Math.min(
        a.finished ? a.finishTime : Infinity,
        b.finished ? b.finishTime : Infinity,
    );
    if (Number.isFinite(firstFinish) && raceTime >= firstFinish + graceSeconds) {
        if (a.finished !== b.finished) {
            return {done: true, winnerIndex: a.finished ? 0 : 1, reason: 'grace-expired'};
        }
        return {done: true, winnerIndex: a.progress >= b.progress ? 0 : 1, reason: 'grace-expired'};
    }
    return {done: false, winnerIndex: null, reason: null};
}

// Seconds left for the trailing human once one has finished, else null.
export function graceLeft(humans, raceTime, graceSeconds = VERSUS_GRACE_SECONDS) {
    const finished = humans.filter((h) => h.finished);
    if (finished.length !== 1) return null;
    return Math.max(0, finished[0].finishTime + graceSeconds - raceTime);
}
