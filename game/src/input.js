// Keyboard and mouse input. Arrows/WASD drive, Shift drifts, Space or E
// fires the item; holding the mouse steers toward the pointer, and clicking
// the item slot (or the menu) is all mouse. In 2P split-screen the keyboard
// splits too: P1 is WASD + Left Shift + E, P2 is arrows + Right Shift (or /)
// + '.' — event.code tells the two Shifts apart, event.key cannot.

export class Input {
    constructor(canvas) {
        this.canvas = canvas;
        this.keys = new Set();
        this.codes = new Set();
        this.pointer = {x: 0, y: 0, down: false, clicked: false};
        this.pressed = new Set();

        window.addEventListener('keydown', (event) => {
            const key = event.key.toLowerCase();
            if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
            if (!event.repeat) this.pressed.add(key);
            this.keys.add(key);
            if (event.code) this.codes.add(event.code);
            this.anyGesture = true;
        });
        window.addEventListener('keyup', (event) => {
            this.keys.delete(event.key.toLowerCase());
            if (event.code) this.codes.delete(event.code);
        });
        window.addEventListener('blur', () => {
            this.keys.clear();
            this.codes.clear();
            this.pointer.down = false;
        });

        canvas.addEventListener('pointermove', (event) => this.setPointer(event));
        canvas.addEventListener('pointerdown', (event) => {
            this.setPointer(event);
            this.pointer.down = true;
            this.pointer.clicked = true;
            this.anyGesture = true;
        });
        window.addEventListener('pointerup', () => {
            this.pointer.down = false;
        });
    }

    setPointer(event) {
        const rect = this.canvas.getBoundingClientRect();
        this.pointer.x = (event.clientX - rect.left) * (this.canvas.width / rect.width);
        this.pointer.y = (event.clientY - rect.top) * (this.canvas.height / rect.height);
    }

    wasPressed(key) {
        return this.pressed.has(key);
    }

    endFrame() {
        this.pressed.clear();
        this.pointer.clicked = false;
        this.anyGesture = false;
    }

    // One half of the split keyboard. Index 0 = P1 (WASD), 1 = P2 (arrows).
    twoPlayerInput(index) {
        if (index === 0) {
            return {
                steer: (this.keys.has('d') ? 1 : 0) - (this.keys.has('a') ? 1 : 0),
                throttle: this.keys.has('w'),
                brake: this.keys.has('s'),
                drift: this.codes.has('ShiftLeft'),
            };
        }
        return {
            steer: (this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('arrowleft') ? 1 : 0),
            throttle: this.keys.has('arrowup'),
            brake: this.keys.has('arrowdown'),
            drift: this.codes.has('ShiftRight') || this.keys.has('/'),
        };
    }

    // Steering for the player kart, from keys or from a held mouse.
    driveInput(playerScreenX, playerScreenY, playerAngle) {
        let steer = 0;
        if (this.keys.has('arrowleft') || this.keys.has('a')) steer -= 1;
        if (this.keys.has('arrowright') || this.keys.has('d')) steer += 1;
        if (steer === 0 && this.pointer.down) {
            const want = Math.atan2(this.pointer.y - playerScreenY, this.pointer.x - playerScreenX);
            let error = want - playerAngle;
            while (error > Math.PI) error -= Math.PI * 2;
            while (error < -Math.PI) error += Math.PI * 2;
            steer = Math.max(-1, Math.min(1, error * 1.6));
        }
        return {
            steer,
            throttle: this.keys.has('arrowup') || this.keys.has('w') || this.pointer.down,
            brake: this.keys.has('arrowdown') || this.keys.has('s'),
            drift: this.keys.has('shift') || this.keys.has('control'),
        };
    }
}
