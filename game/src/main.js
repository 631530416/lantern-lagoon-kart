// Lantern Lagoon Kart: race state machine — menu with a living attract mode,
// count-in with a rocket-start timing game, and three modes: Grand Prix laps
// against seven rivals, a 60s Sprint, and 2P split-screen (two humans on one
// keyboard, six AI rivals, first human home wins the duel). Wires input, AI,
// items, audio and rendering together.

import {DIFFICULTIES, PLAYER_COLORS, RACERS, TRACKS, createRng} from './config.js';
import {buildTrack, pointAtFraction} from './track.js';
import {collideKarts, createKart, driveKart, resetKartToGrid} from './kart.js';
import {aiInput} from './ai.js';
import {updateBoostPads, updateItemBoxes, updateProjectilesAndTraps, useItem} from './items.js';
import {Input} from './input.js';
import {KartAudio} from './audio.js';
import {Renderer} from './render.js';
import {duelState} from './versus.js';

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const input = new Input(canvas);
const renderer = new Renderer(canvas);
const audio = new KartAudio();

const view = {
    screen: 'menu',
    menu: {trackIndex: 0, colorIndex: 0, difficultyIndex: 1, laps: 3, mode: 'grand'},
    countdown: 0,
    banner: '',
    bannerTime: 0,
    wrongWay: false,
    buttons: [],
    pointer: input.pointer,
};

let race = createRace();
let lastTime = performance.now();
let throttleHeldFor = [0, 0];
let countdownBeep = 4;

function createRace() {
    const track = buildTrack(TRACKS[view.menu.trackIndex]);
    const versus = view.menu.mode === 'versus';
    const playerRacer = versus
        ? {...RACERS[0], name: 'P1', color: PLAYER_COLORS[view.menu.colorIndex]}
        : {...RACERS[0], color: PLAYER_COLORS[view.menu.colorIndex]};
    let karts;
    let humans;
    if (versus) {
        // P1/P2 share the back row side by side (slots 6/7) so neither human
        // starts ahead of the other; six rivals fill the rows in front.
        const p2Color = PLAYER_COLORS[(view.menu.colorIndex + 2) % PLAYER_COLORS.length];
        const p2Racer = {...RACERS[1], name: 'P2', color: p2Color};
        humans = [
            createKart(playerRacer, 6, track, true, 0),
            createKart(p2Racer, 7, track, true, 1),
        ];
        karts = [...humans];
        RACERS.slice(1, 7).forEach((racer, i) => karts.push(createKart(racer, i, track, false)));
    } else {
        humans = [createKart(playerRacer, 4, track, true, 0)];
        karts = [...humans];
        const rivalSlots = [0, 1, 2, 3, 5, 6, 7];
        RACERS.slice(1).forEach((racer, i) => karts.push(createKart(racer, rivalSlots[i], track, false)));
    }
    const fresh = {
        track,
        karts,
        humans,
        player: humans[0],
        laps: view.menu.mode === 'sprint60' ? 99 : view.menu.laps,
        mode: view.menu.mode,
        timeLimit: view.menu.mode === 'sprint60' ? 60 : null,
        versusResult: null,
        difficulty: DIFFICULTIES[view.menu.difficultyIndex],
        time: 0,
        rng: createRng(20261223),
        projectiles: [],
        traps: [],
        particles: [],
        events: [],
        camera: {x: humans[0].x, y: humans[0].y, zoom: 0.92},
        cameras: humans.map((h) => ({x: h.x, y: h.y, zoom: 0.92})),
    };
    updatePlaces(fresh);
    return fresh;
}

function startRace() {
    race = createRace();
    for (const kart of race.karts) resetKartToGrid(kart, race.track);
    updatePlaces(race);
    view.screen = 'countdown';
    view.countdown = 3.35;
    countdownBeep = 4;
    throttleHeldFor = [0, 0];
    view.banner = '';
    snapCameraToGrid();
    announce(race.mode === 'sprint60'
        ? `${race.track.definition.name}. 60 second sprint. Get ready.`
        : race.mode === 'versus'
            ? `${race.track.definition.name}. Two player split screen, ${race.laps} laps. P1 WASD, P2 arrow keys. Get ready.`
            : `${race.track.definition.name}. ${race.laps} laps. Get ready.`);
}

function snapCameraToGrid() {
    const line = race.track.samples[0];
    race.humans.forEach((human, i) => {
        race.cameras[i].x = (line.x + human.x) / 2;
        race.cameras[i].y = (line.y + human.y) / 2;
        race.cameras[i].zoom = 0.8;
    });
    race.camera = race.cameras[0];
}

function announce(message) {
    statusLine.textContent = message;
}

function showBanner(message) {
    view.banner = message;
    view.bannerTime = 2;
}

function updatePlaces(current) {
    const order = [...current.karts].sort((a, b) => {
        if (a.finished && b.finished) return a.finishTime - b.finishTime;
        if (a.finished) return -1;
        if (b.finished) return 1;
        return b.progress - a.progress;
    });
    order.forEach((kart, i) => {
        kart.place = i + 1;
    });
}

function stepRace(dt, racing) {
    race.time += racing ? dt : 0;
    for (const kart of race.karts) {
        let controls;
        if (view.screen === 'menu' || !kart.isPlayer || (race.mode === 'versus' && kart.finished)) {
            // A finished human in split-screen hands over to the AI so the kart
            // keeps circulating instead of parking on the racing line.
            controls = aiInput(race, kart, dt);
        } else if (race.mode === 'versus') {
            controls = input.twoPlayerInput(kart.playerIndex);
        } else {
            const sx = 640 + (kart.x - race.camera.x) * race.camera.zoom;
            const sy = 360 + (kart.y - race.camera.y) * race.camera.zoom;
            controls = input.driveInput(sx, sy, kart.angle);
        }
        const before = kart.progress;
        driveKart(kart, controls, race.track, dt, race.time);
        if (racing) checkLapCrossing(kart, before);
        spawnDriveParticles(kart, dt);
    }
    collideKarts(race.karts);
    updateItemBoxes(race, dt);
    updateBoostPads(race, dt);
    updateProjectilesAndTraps(race, dt);
    updatePlaces(race);
    if (racing && race.mode === 'sprint60' && race.time >= race.timeLimit && view.screen === 'race') finishSprint();
    if (racing && race.mode === 'versus' && view.screen === 'race') {
        const duel = duelState(race.humans, race.time);
        if (duel.done) finishVersus(duel);
    }
    handleEvents();
    updateParticles(dt);
}

function checkLapCrossing(kart, before) {
    const lapLength = 720;
    const beforeLap = Math.floor(Math.max(0, before) / lapLength);
    const afterLap = Math.floor(Math.max(0, kart.progress) / lapLength);
    if (afterLap <= beforeLap || kart.finished) return;
    const lapTime = race.time - kart.lapStart;
    if (kart.lapStart > 0 || beforeLap > 0) {
        kart.lastLap = lapTime;
        kart.bestLap = Math.min(kart.bestLap, lapTime);
    }
    kart.lapStart = race.time;
    kart.lap = afterLap + 1;
    if (afterLap >= race.laps) {
        kart.finished = true;
        kart.finishTime = race.time;
        if (race.mode === 'versus' && kart.isPlayer) {
            const other = race.humans[1 - kart.playerIndex];
            showBanner(other.finished ? `${kart.racer.name} FINISHES!` : `${kart.racer.name} HOME — ${other.racer.name} HAS 60s!`);
            audio.cue('lap');
            announce(`${kart.racer.name} finished in ${race.time.toFixed(1)} seconds, position ${kart.place} of 8.`);
        } else if (kart.isPlayer) finishRace();
        else if (kart.place === 1) showBanner(`${kart.racer.name} finishes first!`);
    } else if (kart.isPlayer) {
        const base = kart.lap === race.laps ? '🏁 FINAL LAP!' : `LAP ${kart.lap} / ${race.laps}`;
        const label = race.mode === 'versus' ? `${kart.racer.name} ${base}` : base;
        showBanner(label);
        audio.cue('lap');
        announce(`${label}. Position ${kart.place} of 8.`);
    }
}

function sprintDistance(kart) {
    return Math.max(0, Math.round(kart.progress));
}

function recordSprintScore() {
    const entry = {
        distance: sprintDistance(race.player),
        place: race.player.place,
        track: race.track.definition.name,
        date: new Date().toISOString().slice(0, 10)
    };
    let board = [];
    try {
        board = JSON.parse(localStorage.getItem('lantern-lagoon-sprint-board') || '[]');
    } catch {
        board = [];
    }
    board.push(entry);
    board.sort((a, b) => b.distance - a.distance);
    board = board.slice(0, 5);
    try {
        localStorage.setItem('lantern-lagoon-sprint-board', JSON.stringify(board));
    } catch { /* private mode */
    }
    race.sprintBoard = board;
    race.sprintScore = entry;
}

function finishSprint() {
    updatePlaces(race);
    race.player.finished = true;
    race.player.finishTime = race.timeLimit;
    recordSprintScore();
    view.screen = 'finished';
    audio.cue('finish');
    spawnConfetti(race.player.x, race.player.y, 160);
    announce(`Time! Sprint distance ${race.sprintScore.distance}, position ${race.player.place} of 8.`);
}

function finishVersus(duel) {
    updatePlaces(race);
    race.versusResult = duel;
    const winner = race.humans[duel.winnerIndex];
    view.screen = 'finished';
    audio.cue('finish');
    spawnConfetti(winner.x, winner.y, 160);
    announce(`${winner.racer.name} wins the split-screen duel.`);
}

function finishRace() {
    view.screen = 'finished';
    audio.cue('finish');
    spawnConfetti(race.player.x, race.player.y, 160);
    announce(`Finished ${race.player.place} of 8 in ${race.time.toFixed(1)} seconds.`);
}

function handleEvents() {
    for (const event of race.events) {
        const kart = event.kart;
        if (event.type === 'pickup') {
            spawnSparkles(event.x, event.y, '#aef3ff', 14);
            if (kart.isPlayer) audio.cue('pickup');
        } else if (event.type === 'itemReady' && kart.isPlayer) audio.cue('itemReady');
        else if (event.type === 'boost') {
            spawnSparkles(kart.x, kart.y, '#ffb703', 10);
            if (kart.isPlayer) audio.cue('boost');
        } else if (event.type === 'launch' && kart.isPlayer) audio.cue('launch');
        else if (event.type === 'hit') {
            spawnSparkles(event.x, event.y, '#ffd166', 20);
            if (kart.isPlayer) {
                audio.cue('hit');
                showBanner(race.mode === 'versus' ? `${kart.racer.name} SPUN OUT!` : 'SPUN OUT!');
            }
        } else if (event.type === 'blocked') {
            spawnSparkles(event.x, event.y, '#aef3ff', 16);
            if (kart.isPlayer) {
                audio.cue('blocked');
                showBanner(race.mode === 'versus' ? `${kart.racer.name} SHIELD BLOCKED IT!` : 'SHIELD BLOCKED IT!');
            }
        } else if (event.type === 'comet' && kart.isPlayer) showBanner(race.mode === 'versus' ? `☄ ${kart.racer.name} COMET LANTERN!` : '☄ COMET LANTERN!');
    }
    race.events = [];
    for (const kart of race.karts) {
        if (kart.justBoosted) {
            if (kart.isPlayer) {
                audio.cue('boost');
                if (kart.justBoosted === 2) showBanner(race.mode === 'versus' ? `${kart.racer.name} MEGA TURBO!` : 'MEGA TURBO!');
            }
            spawnSparkles(kart.x, kart.y, kart.justBoosted === 2 ? '#ff7b00' : '#3ec6e0', 16);
            kart.justBoosted = 0;
        }
        if (kart.shieldPopped) {
            spawnSparkles(kart.x, kart.y, '#aef3ff', 18);
            kart.shieldPopped = false;
        }
    }
}

function spawnDriveParticles(kart, dt) {
    if (kart.drifting && Math.random() < 0.85) {
        const color = kart.driftTier >= 2 ? '#ff7b00' : kart.driftTier >= 1 ? '#3ec6e0' : '#ffe9a8';
        race.particles.push({
            x: kart.x - Math.cos(kart.angle) * 26 + (Math.random() - 0.5) * 18,
            y: kart.y - Math.sin(kart.angle) * 26 + (Math.random() - 0.5) * 18,
            vx: -kart.vx * 0.25, vy: -kart.vy * 0.25,
            age: 0, life: 0.4, size: 3 + Math.random() * 4, color, shape: 'circle',
        });
    }
    if ((kart.surface === 'offroad' || kart.surface === 'dirt') && Math.abs(kart.speed) > 140 && Math.random() < 0.6) {
        race.particles.push({
            x: kart.x - Math.cos(kart.angle) * 24, y: kart.y - Math.sin(kart.angle) * 24,
            vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60,
            age: 0, life: 0.55, size: 5 + Math.random() * 6, color: 'rgba(214,178,120,0.8)', shape: 'circle',
        });
    }
    if (kart.cometTime > 0) {
        race.particles.push({
            x: kart.x, y: kart.y, vx: 0, vy: 0, age: 0, life: 0.5,
            size: 12, color: 'rgba(205,180,255,0.55)', shape: 'circle',
        });
    }
    void dt;
}

function spawnSparkles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 190;
        race.particles.push({
            x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
            age: 0, life: 0.45 + Math.random() * 0.4, size: 2.5 + Math.random() * 4,
            color, shape: 'circle',
        });
    }
}

function spawnConfetti(x, y, count) {
    const colors = ['#ffd166', '#ef476f', '#06d6a0', '#118ab2', '#ff8fab', '#ffffff'];
    for (let i = 0; i < count; i++) {
        race.particles.push({
            x: x + (Math.random() - 0.5) * 700,
            y: y - 260 - Math.random() * 240,
            vx: (Math.random() - 0.5) * 70, vy: 90 + Math.random() * 130,
            age: 0, life: 2.6 + Math.random() * 1.6, size: 9 + Math.random() * 8,
            color: colors[i % colors.length], shape: 'rect',
            rotation: Math.random() * Math.PI, spin: (Math.random() - 0.5) * 9,
        });
    }
}

function updateParticles(dt) {
    for (const p of race.particles) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.shape === 'rect') p.vy += 55 * dt;
    }
    race.particles = race.particles.filter((p) => p.age < p.life);
}

function updateCamera(dt) {
    const blend = 1 - Math.exp(-4.2 * dt);
    race.humans.forEach((human, i) => {
        const cam = race.cameras[i];
        cam.x += (human.x + human.vx * 0.34 - cam.x) * blend;
        cam.y += (human.y + human.vy * 0.34 - cam.y) * blend;
        // Split viewports are half as wide, so pull back a touch to keep the
        // same amount of road ahead in frame.
        const base = race.mode === 'versus' ? 0.8 : 0.94;
        const targetZoom = view.screen === 'finished' ? base - 0.16
            : human.boostTime > 0.2 ? base - 0.1 : base;
        cam.zoom += (targetZoom - cam.zoom) * Math.min(1, dt * 2.4);
    });
    race.camera = race.cameras[0];
}

function updateWrongWay(dt) {
    for (const human of race.humans) {
        const sample = race.track.samples[human.sampleIndex];
        const facing = Math.cos(human.angle) * sample.tx + Math.sin(human.angle) * sample.ty;
        human.wrongWayTime = facing < -0.45 && Math.abs(human.speed) > 70
            ? human.wrongWayTime + dt : 0;
        human.wrongWay = human.wrongWayTime > 0.9;
    }
    view.wrongWay = race.player.wrongWay;
}

function handleButtons() {
    if (!input.pointer.clicked) return;
    const {x, y} = input.pointer;
    const hit = view.buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (!hit) return;
    audio.ensureStarted();
    audio.cue('click');
    const [kind, value] = hit.id.split(':');
    if (kind === 'track') {
        view.menu.trackIndex = Number(value);
        race = createRace();
    } else if (kind === 'color') {
        view.menu.colorIndex = Number(value);
        race.player.racer.color = PLAYER_COLORS[Number(value)];
        if (race.mode === 'versus') race.humans[1].racer.color = PLAYER_COLORS[(Number(value) + 2) % PLAYER_COLORS.length];
    } else if (kind === 'diff') {
        view.menu.difficultyIndex = Number(value);
        race.difficulty = DIFFICULTIES[Number(value)];
    } else if (kind === 'laps') {
        view.menu.laps = Number(value);
        race.laps = Number(value);
    } else if (kind === 'mode') {
        view.menu.mode = value;
        race = createRace();
    } else if (hit.id === 'start' || hit.id === 'restart') startRace();
    else if (hit.id === 'resume') view.screen = 'race';
    else if (hit.id === 'menu') {
        race = createRace();
        view.screen = 'menu';
    } else if (kind === 'item' && view.screen === 'race') {
        const who = race.mode === 'versus' ? race.humans[Number(value) || 0] : race.player;
        useItem(race, who);
    }
}

function handleKeys(dt) {
    if (input.anyGesture) audio.ensureStarted();
    if (input.wasPressed('m')) showBanner(audio.toggleMute() ? 'SOUND OFF' : 'SOUND ON');
    if (view.screen === 'menu' && (input.wasPressed('enter') || input.wasPressed(' '))) startRace();
    else if (view.screen === 'race' && (input.wasPressed('p') || input.wasPressed('escape'))) view.screen = 'paused';
    else if (view.screen === 'paused' && (input.wasPressed('p') || input.wasPressed('escape'))) view.screen = 'race';
    else if (view.screen === 'finished' && input.wasPressed('enter')) startRace();
    if (view.screen === 'race') {
        if (race.mode === 'versus') {
            if (input.wasPressed('e')) useItem(race, race.humans[0]);
            if (input.wasPressed('.')) useItem(race, race.humans[1]);
            if (input.wasPressed('r')) respawnPlayer(race.humans[0]);
            if (input.wasPressed(',')) respawnPlayer(race.humans[1]);
        } else {
            if (input.wasPressed(' ') || input.wasPressed('e')) useItem(race, race.player);
            if (input.wasPressed('r')) respawnPlayer(race.player);
        }
    }
    void dt;
}

function respawnPlayer(player) {
    const point = pointAtFraction(race.track, player.sampleIndex / 720, 0);
    player.x = point.x;
    player.y = point.y;
    player.angle = Math.atan2(point.ty, point.tx);
    player.speed = 0;
    player.vx = 0;
    player.vy = 0;
    player.spinTime = 0;
}

function stepCountdown(dt) {
    view.countdown -= dt;
    const beep = Math.ceil(view.countdown - 0.35);
    if (beep < countdownBeep && beep >= 1) {
        countdownBeep = beep;
        audio.cue('count');
    }
    const throttles = race.mode === 'versus'
        ? [input.keys.has('w'), input.keys.has('arrowup')]
        : [input.keys.has('arrowup') || input.keys.has('w'), false];
    throttleHeldFor = throttles.map((held, i) => (held ? throttleHeldFor[i] + dt : 0));
    // Rivals rev and shuffle on the grid; nobody moves yet.
    for (const kart of race.karts) kart.steerVisual *= 0.9;
    updateParticles(dt);
    if (view.countdown <= 0.35 && view.screen === 'countdown') {
        view.screen = 'race';
        view.countdown = 0;
        audio.cue('go');
        showBanner('GO!');
        const rocketNames = [];
        race.humans.forEach((human, i) => {
            if (throttles[i] && throttleHeldFor[i] < 0.38) {
                human.boostTime = 1.1;
                rocketNames.push(human.racer.name);
            } else if (throttles[i]) {
                human.wheelspinTime = 0.95;
            }
        });
        if (rocketNames.length) {
            showBanner(race.mode === 'versus' ? `🚀 ${rocketNames.join(' + ')} ROCKET START!` : '🚀 ROCKET START!');
        } else if (throttles.some(Boolean)) {
            showBanner('WHEELSPIN!');
        }
        for (const kart of race.karts) {
            if (!kart.isPlayer && race.rng() < 0.4) kart.boostTime = 0.7;
        }
        announce('Go! Race to the finish.');
    }
}

function frame(now) {
    const dt = Math.min(0.033, (now - lastTime) / 1000 || 0.016);
    lastTime = now;
    handleButtons();
    handleKeys(dt);
    view.bannerTime = Math.max(0, view.bannerTime - dt);

    if (view.screen === 'menu') {
        stepRace(dt, false);
    } else if (view.screen === 'countdown') {
        stepCountdown(dt);
    } else if (view.screen === 'race') {
        stepRace(dt, true);
        updateCamera(dt);
        updateWrongWay(dt);
    } else if (view.screen === 'finished') {
        stepRace(dt, true);
        updateCamera(dt);
        if (Math.random() < 0.06) {
            const star = race.versusResult ? race.humans[race.versusResult.winnerIndex] : race.player;
            spawnConfetti(star.x, star.y, 6);
        }
    }

    audio.updateEngine(race.player.speed / 640, view.screen === 'race', dt);
    renderer.draw(race, view);
    input.endFrame();
    requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
