/**
 * Baphomet Adventure – Grund-Engine
 * Stil: Klassisches deutsches 90er-Point-and-Click-Adventure (à la Baphomets Fluch)
 * Autor: Lukas Brenner (Hauptfigur)
 */

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const thoughtTextEl = document.getElementById('thought-text');
const inventorySlotsEl = document.getElementById('inventory-slots');

// Konfiguration
const CANVAS_WIDTH = 1280;
const CANVAS_HEIGHT = 720;
const INVENTORY_HEIGHT = 110; // Höhe der Inventarleiste (überlagert Canvas unten)
const FPS = 60;

// Spielzustand
const game = {
    running: true,
    currentRoom: 'strasse-cafe',
    playerSelectedItem: null,
    mouseX: 0,
    mouseY: 0,
    clickX: 0,
    clickY: 0,
    clickPending: false,
    time: 0,
    // Klick-Marker (klassischer Ziel-Punkt wie in Baphomets Fluch)
    marker: { x: 0, y: 0, timer: 0, active: false }
};

// Räume / Hintergründe
const rooms = {
    'strasse-cafe': {
        name: 'Café Prag – abendlich nach dem Regen',
        floorY: 460,
        walkLeft: 100,
        walkRight: 1180,
        ambientThoughts: [
            '„Na, nach einem Regenschauer sieht selbst Prag seltsam aus.“',
            '„Ich könnte hier für ein Leben bleiben... die Tasse ist warm und die Nachbarn ignorieren mich.“',
            '„Diese Straße hat mehr Geheimnisse als ein Krimi-Titel.“',
            '„Achtung: Der Regen könnte sich wieder auflösen – oder nicht.“'
        ],
        draw(ctx) {
            drawStreetCafeScene(ctx, game.time);
        }
    }
};

// Inventar-Item-Definitionen
const itemDefinitions = {
    schlüssel: { name: 'Rostiger Schlüssel', icon: '🗝️', description: 'Ein sehr alter Schlüssel.' },
    notiz:   { name: 'Zerknüllte Notiz', icon: '📜', description: 'Man kann kaum etwas erkennen.' },
    taschenlampe: { name: 'Taschenlampe', icon: '🔦', description: 'Die Batterien sind fast leer.' },
    münze:   { name: 'Alte Münze', icon: '🪙', description: 'Eine alte, glänzende Münze. Könnte nützlich sein.' },
    zeitung: { name: 'Zeitung', icon: '📰', description: 'Die „Prager Express“. Darauf steht etwas über einen verschwundenen Uhrmacher...' },
    bueroklammer: { name: 'Büroklammer', icon: '📎', description: 'Eine einfache Büroklamper. Biegsam.' }
};

// Rätsel-Zustand (Szene 1)
const puzzle = {
    muenzeAufTisch: true,      // Münze liegt noch auf dem Tisch
    zeitungskastenGeoeffnet: false,
    zeitungGeborgen: false,
    bueroklammerGeborgen: false,
    schlüsselImGully: true,    // Schlüssel steckt noch im Abfluss
    schlüsselGeborgen: false,
    karelHatUhrmacherErwaehnt: false,
    kapellentürGeöffnet: false
};

// Dialog-Zustand
const dialog = {
    active: false,
    speaker: '',
    topic: null,
    lastTopic: null
};

// NPCs in Szene 1
const npcs = [
    {
        id: 'karel',
        name: 'Kellner Karel',
        x: 740,
        y: 400,
        width: 40,
        height: 50,
        state: 'idle',
        frame: 0,
        frameTimer: 0,
        talkedTo: false
    }
];

// Spieler-Inventar
const inventory = [];

// ============================================================================
// SPIELFIGUR (Lukas Brenner)
// ============================================================================
const player = {
    x: 400,
    y: 480,
    targetX: 400,
    targetY: 480,
    speed: 2.5,
    width: 44,
    height: 64,
    direction: 'down',
    state: 'idle',
    frame: 0,
    frameTimer: 0,
    frameDuration: 10,

    update() {
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist > 3) {
            this.state = 'walking';
            this.x += (dx / dist) * this.speed;
            this.y += (dy / dist) * this.speed;

            if (Math.abs(dx) > Math.abs(dy)) {
                this.direction = dx > 0 ? 'right' : 'left';
            } else {
                this.direction = dy > 0 ? 'down' : 'up';
            }
        } else {
            this.state = 'idle';
        }

        this.frameTimer++;
        if (this.frameTimer >= this.frameDuration) {
            this.frameTimer = 0;
            this.frame = (this.frame + 1) % this.getCurrentAnimFrames();
        }
    },

    getCurrentAnimFrames() {
        return this.state === 'walking' ? 4 : 2;
    },

    draw() {
        // Boden-Schatten unter Figur
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.fillRect(this.x + 6, this.y + 62, 26, 2);

        // Kopf
        ctx.fillStyle = '#8b5a2b';
        ctx.fillRect(this.x + 8, this.y + 4, 28, 24);

        // Haar
        ctx.fillStyle = '#3e2723';
        ctx.fillRect(this.x + 8, this.y + 4, 28, 12);

        // Oberkörper
        ctx.fillStyle = '#5a3d2b';
        ctx.fillRect(this.x + 6, this.y + 30, 32, 20);

        // Jacke (Farbe wechselt minimal bei Bewegung)
        ctx.fillStyle = this.state === 'walking' ? '#2a3a46' : '#2c3e50';
        ctx.fillRect(this.x + 4, this.y + 30, 36, 30);

        // Hose mit Bein-Schwung
        ctx.fillStyle = '#34495e';
        // Bein-Bewegung: Frame 0 -> linker Fuß vor, Frame 1 -> rechter Fuß vor
        // Bein-Bewegung: Frame gerade -> linker Fuß vor, Frame ungerade -> rechter Fuß vor
        const legOffset = this.frame % 2 === 0 ? 2 : 0;
        ctx.fillRect(this.x + 6 + legOffset, this.y + 60, 30 - legOffset * 2, 4);
        ctx.fillRect(this.x + 32 - legOffset, this.y + 60, 30 - legOffset * 2, 4);

        // Füße
        ctx.fillStyle = '#4a321a';
        ctx.fillRect(this.x + 4 + legOffset, this.y + 62, 14, 4);
        ctx.fillRect(this.x + 26 - legOffset, this.y + 62, 14, 4);

        // Ausgewähltes Item Anzeige
        if (game.playerSelectedItem) {
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(this.x + 2, this.y - 24, 40, 16);
            ctx.fillStyle = '#ffd700';
            ctx.font = '12px monospace';
            ctx.textAlign = 'center';
            ctx.fillText(itemDefinitions[game.playerSelectedItem].name, this.x + 22, this.y - 12);
            ctx.textAlign = 'left';
        }
    }
};

// ============================================================================
// GEDANKEN-SYSTEM (Lukas Brenners sarkastische Kommentare)
// ============================================================================
const thoughtSystem = {
    currentText: '„...“',
    timer: 0,
    interval: 300,
    lastRoom: null,

    update() {
        const room = rooms[game.currentRoom];
        if (!room) return;

        if (this.lastRoom !== game.currentRoom) {
            this.lastRoom = game.currentRoom;
            this.setRandomThought(room);
            this.timer = 0;
        }

        this.timer++;
        if (this.timer >= this.interval) {
            this.timer = 0;
            this.setRandomThought(room);
        }
    },

    setRandomThought(room) {
        const thoughts = room.ambientThoughts;
        const idx = Math.floor(Math.random() * thoughts.length);
        this.currentText = thoughts[idx];
        thoughtTextEl.textContent = this.currentText;

        const bubble = document.getElementById('thought-bubble');
        bubble.classList.remove('pop');
        void bubble.offsetWidth;
        bubble.classList.add('pop');
    }
};

// CSS-Animation für Gedankenblase
const style = document.createElement('style');
style.textContent = `
    #thought-bubble.pop {
        animation: thoughtPop 0.3s ease;
    }
    @keyframes thoughtPop {
        0% { transform: translateY(0) scale(1); }
        50% { transform: translateY(-10px) scale(1.05); }
        100% { transform: translateY(0) scale(1); }
    }
`;
document.head.appendChild(style);

// ============================================================================
// INVENTAR-SYSTEM
// ============================================================================
const inventorySystem = {
    addItem(itemId) {
        if (inventory.includes(itemId)) return false;
        inventory.push(itemId);
        this.render();
        return true;
    },

    removeItem(itemId) {
        const idx = inventory.indexOf(itemId);
        if (idx !== -1) {
            inventory.splice(idx, 1);
            if (game.playerSelectedItem === itemId) {
                game.playerSelectedItem = null;
            }
            this.render();
        }
    },

    selectItem(itemId) {
        if (game.playerSelectedItem === itemId) {
            game.playerSelectedItem = null;
        } else {
            game.playerSelectedItem = itemId;
        }
        this.render();
    },

    render() {
        inventorySlotsEl.innerHTML = '';

        if (inventory.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'inv-slot inv-slot-empty';
            empty.textContent = '(leer)';
            empty.style.fontSize = '12px';
            empty.style.color = '#8b4513';
            inventorySlotsEl.appendChild(empty);
            return;
        }

        inventory.forEach(itemId => {
            const def = itemDefinitions[itemId];
            const slot = document.createElement('div');
            slot.className = 'inv-slot' + (game.playerSelectedItem === itemId ? ' selected' : '');
            slot.title = def.name + ' – ' + def.description;

            const icon = document.createElement('div');
            icon.className = 'inv-item-icon';
            icon.textContent = def.icon;
            slot.appendChild(icon);

            slot.addEventListener('click', () => {
                this.selectItem(itemId);
            });

            inventorySlotsEl.appendChild(slot);
        });
    }
};

// ============================================================================
// RAUM-RENDERING (Testraum mit einfachem Boden & Wänden)
// ============================================================================
function drawRoom() {
    const room = rooms[game.currentRoom];
    const floorBottom = CANVAS_HEIGHT - INVENTORY_HEIGHT;

    ctx.fillStyle = room.bgColor;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const floorGradient = ctx.createLinearGradient(0, room.floorY, 0, floorBottom);
    floorGradient.addColorStop(0, '#3d2b1f');
    floorGradient.addColorStop(1, '#1e1510');
    ctx.fillStyle = floorGradient;
    ctx.fillRect(0, room.floorY, CANVAS_WIDTH, floorBottom - room.floorY);

    ctx.strokeStyle = '#4a321a';
    ctx.lineWidth = 2;
    for (let x = room.walkLeft; x < room.walkRight; x += 120) {
        ctx.beginPath();
        ctx.moveTo(x, room.floorY);
        ctx.lineTo(x, floorBottom);
        ctx.stroke();
    }
    for (let y = room.floorY + 60; y < floorBottom; y += 60) {
        ctx.beginPath();
        ctx.moveTo(room.walkLeft, y);
        ctx.lineTo(room.walkRight, y);
        ctx.stroke();
    }

    ctx.strokeStyle = '#5c3d2e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, room.floorY);
    ctx.lineTo(CANVAS_WIDTH, room.floorY);
    ctx.stroke();

    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(room.name, 30, 40);

    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    ctx.font = '12px monospace';
    ctx.fillText(`X: ${Math.round(player.x)}  Y: ${Math.round(player.y)}`, CANVAS_WIDTH - 140, 30);
}

// ============================================================================
// HAUPTSCHLEIFE & INITIALISIERUNG
// ============================================================================
function init() {
    inventorySystem.addItem('schlüssel');
    inventorySystem.addItem('notiz');

    thoughtSystem.setRandomThought(rooms[game.currentRoom]);

    canvas.addEventListener('mousedown', handleCanvasClick);
    canvas.addEventListener('mousemove', (e) => {
        const rect = canvas.getBoundingClientRect();
        game.mouseX = e.clientX - rect.left;
        game.mouseY = e.clientY - rect.top;
    });

    requestAnimationFrame(gameLoop);
}

function handleCanvasClick(e) {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const room = rooms[game.currentRoom];
    const floorBottom = CANVAS_HEIGHT - INVENTORY_HEIGHT;

    // Nur Klicks auf den begehbaren Boden zählen
    if (y >= room.floorY && y <= floorBottom && x >= room.walkLeft && x <= room.walkRight) {
        // Klickpunkt = Ziel für die Füße der Figur (Sprite ist 66px hoch)
        const feetY = y;
        player.targetY = Math.max(room.floorY - 66, Math.min(floorBottom - 66, feetY - 66));
        player.targetX = Math.max(room.walkLeft, Math.min(room.walkRight - player.width, x - player.width / 2));

        // Klick-Marker setzen
        game.marker.x = x;
        game.marker.y = feetY;
        game.marker.timer = 25;
        game.marker.active = true;

        game.clickPending = true;
    }
}

function drawMarker() {
    if (!game.marker.active) return;

    const age = 25 - game.marker.timer;
    const alpha = game.marker.timer / 25;
    const radius = 6 + age * 0.8;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#ffd700';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(game.marker.x, game.marker.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(game.marker.x - 5, game.marker.y);
    ctx.lineTo(game.marker.x + 5, game.marker.y);
    ctx.moveTo(game.marker.x, game.marker.y - 5);
    ctx.lineTo(game.marker.x, game.marker.y + 5);
    ctx.stroke();
    ctx.restore();

    game.marker.timer--;
    if (game.marker.timer <= 0) {
        game.marker.active = false;
    }
}

function drawStreetCafeScene(ctx, time) {
    // Hintergrund-Farben
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 720);
    skyGrad.addColorStop(0, '#1a0f30');
    skyGrad.addColorStop(1, '#0d051a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Boden: Kopfsteinpflaster mit Pfützen
    drawPavement(ctx);

    // Laternen-Lichter und Glühen
    drawLanterns(ctx, time);

    // Café-Gebäude mit leuchtenden Fenstern
    drawCafeBuilding(ctx);

    // Markise
    drawAwning(ctx);

    // Bistrotisch mit Kaffeetasse
    drawTable(ctx);

    // Zeitungskasten
    drawNewsStand(ctx);

    // Stein-Statue mit Sockel
    drawStatue(ctx);

    // Verschlossene Holztür zur Kapelle
    drawChapelDoor(ctx);

    // Sanfter Nieselregen
    drawRain(ctx, time);
}

function gameLoop() {
    if (!game.running) return;

    game.time++;

    player.update();
    thoughtSystem.update();

    if (rooms[game.currentRoom] && typeof rooms[game.currentRoom].draw === 'function') {
        rooms[game.currentRoom].draw(ctx);
    } else {
        drawRoom();
    }
    player.draw();
    drawMarker();

    requestAnimationFrame(gameLoop);
}

init();

