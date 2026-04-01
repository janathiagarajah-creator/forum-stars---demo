// ================================================================
// BRAWL ARCADE — Full Feature MakeCode Arcade Game
// ================================================================
// SETUP BEFORE RUNNING:
// 1. In the MakeCode editor, add these custom Sprite Kinds:
//    EnemyBullet, HUDElement
// 2. Build a tilemap with wall tiles for line-of-sight to work
// 3. Set tilemap size to at least 20x15 tiles
// ================================================================

// ================================================================
// SECTION 1 — CONSTANTS
// ================================================================

const TILE_SIZE = 16
const PLAYER_SPEED = 80
const PLAYER_MAX_HP = 100
const PLAYER_MAX_AMMO = 3
const AMMO_REGEN_MS = 2000
const BULLET_SPEED = 150
const ENEMY_SPEED_DEF = 50
const ENEMY_BULLET_SPD = 100
const SUPER_SPREAD_DEG = 20
const SHOOT_CD_MS = 250
const DASH_SPEED = 260
const DASH_DURATION = 180
const KNOCKBACK = 90
const HP_REGEN_MS = 600
const AGGRO_RANGE = 130
const ATTACK_RANGE = 45
const SNIPER_RANGE = 190
const LOS_STEPS = 22
const GEM_WIN = 10
const SUPER_HITS = 5

// Color palette indices (MakeCode Arcade default)
const C_WHITE = 1
const C_RED = 2
const C_PINK = 3
const C_ORANGE = 4
const C_YELLOW = 5
const C_TEAL = 6
const C_GREEN = 7
const C_BLUE = 8
const C_LBLUE = 9
const C_PURPLE = 10
const C_DARK = 11
const C_BROWN = 12
const C_GRAY = 13
const C_LGRAY = 14
const C_BLACK = 15

// Enemy type IDs
const E_SHOOTER = 0
const E_TANK = 1
const E_SNIPER = 2
const E_BOSS = 3

// Pickup type IDs
const P_HP = 0
const P_AMMO = 1
const P_GEM = 2
const P_SHIELD = 3
const P_SPEED = 4
const P_STAR = 5   // insta-fills super

// AI States
const S_IDLE = 0
const S_CHASE = 1
const S_ATTACK = 2
const S_RETREAT = 3
const S_STRAFE = 4   // Tank strafe

// ================================================================
// SECTION 2 — GAME STATE VARIABLES
// ================================================================

let playerHP = PLAYER_MAX_HP
let playerAmmo = PLAYER_MAX_AMMO
let playerFacingX = 1
let playerFacingY = 0
let canShoot = true
let superCharge = 0
let superReady = false
let isDashing = false
let dashTimer = 0
let isInvincible = false
let hasShield = false
let shieldHP = 0
let isSpeedBoosted = false
let gems = 0
let score = 0
let wave = 1
let kills = 0
let gameRunning = true
let waveActive = false

// --- Combo multiplier ---
let comboCount = 0
let comboTimer = 0        // runtime timestamp combo expires
let comboMultiplier = 1        // 1x / 2x / 3x / 4x

// --- Low HP warning flash ---
let lowHPFlash = false    // toggles every 500ms for border flash

// --- Reload animation ---
let reloadDotSprite: Sprite = null   // single sprite drawn above player

// Enemy parallel arrays
let enemies: Sprite[] = []
let enemyHPs: number[] = []
let enemyMaxHPs: number[] = []
let enemyTypes: number[] = []
let enemyStates: number[] = []
let enemyHPBars: Sprite[] = []
let enemyShotCD: number[] = []
let enemyBullets: Sprite[] = []  // track all enemy-fired bullets

// Pickup parallel arrays
let pickups: Sprite[] = []
let pickupTypes: number[] = []

// ================================================================
// SECTION 3 — PLAYER SPRITE AND TILEMAP
// ================================================================
tiles.setCurrentTilemap(tilemap`level3`)
let mySprite = sprites.create(img`
    . . . . . . . . . . . . . . . .
    . . . . . 5 5 5 5 5 . . . . . .
    . . . . 5 1 5 5 5 1 5 . . . . .
    . . . 5 5 5 1 1 1 5 5 5 . . . .
    . . . 5 5 5 1 5 1 5 5 5 . . . .
    . . . 5 5 5 1 1 1 5 5 5 . . . .
    . . . . 5 1 5 5 5 1 5 . . . . .
    . . . . . 5 5 5 5 5 . . . . . .
`, SpriteKind.Player)

controller.moveSprite(mySprite, PLAYER_SPEED, PLAYER_SPEED)
mySprite.setStayInScreen(true)
scene.cameraFollowSprite(mySprite)
mySprite.setPosition(80, 60)
mySprite.z = 10

// ================================================================
// SECTION 4 — HUD SPRITES
// All are RelativeToCamera (screen-fixed)
// ================================================================

// Bottom bar — HP, ammo, super
let hudBar = sprites.create(image.create(160, 26), SpriteKind.Player)
hudBar.setFlag(SpriteFlag.RelativeToCamera, true)
hudBar.setFlag(SpriteFlag.Ghost, true)
hudBar.z = 300
hudBar.x = 80
hudBar.y = 113

// Top bar — wave, gems, score, kills
let hudTop = sprites.create(image.create(160, 13), SpriteKind.Player)
hudTop.setFlag(SpriteFlag.RelativeToCamera, true)
hudTop.setFlag(SpriteFlag.Ghost, true)
hudTop.z = 300
hudTop.x = 80
hudTop.y = 6

// Super READY popup (pulsing text near player)
let superPopup = sprites.create(image.create(56, 9), SpriteKind.Player)
superPopup.setFlag(SpriteFlag.RelativeToCamera, true)
superPopup.setFlag(SpriteFlag.Ghost, true)
superPopup.z = 301
superPopup.x = 80
superPopup.y = 95
superPopup.setFlag(SpriteFlag.Invisible, true)

// Shield icon
let shieldIcon = sprites.create(image.create(12, 12), SpriteKind.Player)
shieldIcon.setFlag(SpriteFlag.RelativeToCamera, true)
shieldIcon.setFlag(SpriteFlag.Ghost, true)
shieldIcon.z = 301
shieldIcon.x = 148
shieldIcon.y = 113
shieldIcon.setFlag(SpriteFlag.Invisible, true)

// Minimap — bottom-right corner (32x24 pixels)
let hudMinimap = sprites.create(image.create(34, 26), SpriteKind.Player)
hudMinimap.setFlag(SpriteFlag.RelativeToCamera, true)
hudMinimap.setFlag(SpriteFlag.Ghost, true)
hudMinimap.z = 302
hudMinimap.x = 143
hudMinimap.y = 85

// Low HP warning — full screen red border overlay
let hudLowHP = sprites.create(image.create(160, 128), SpriteKind.Player)
hudLowHP.setFlag(SpriteFlag.RelativeToCamera, true)
hudLowHP.setFlag(SpriteFlag.Ghost, true)
hudLowHP.z = 299
hudLowHP.x = 80
hudLowHP.y = 64
hudLowHP.setFlag(SpriteFlag.Invisible, true)

    // Draw the red border frame once (it's just an outline)
    ; (function () {
        let wi = hudLowHP.image
        for (let bx = 0; bx < 160; bx++) {
            for (let by = 0; by < 8; by++) wi.setPixel(bx, by, C_RED)
            for (let by = 120; by < 128; by++) wi.setPixel(bx, by, C_RED)
        }
        for (let by = 0; by < 128; by++) {
            for (let bx = 0; bx < 8; bx++) wi.setPixel(bx, by, C_RED)
            for (let bx = 152; bx < 160; bx++) wi.setPixel(bx, by, C_RED)
        }
    })()

// Combo banner — center-top, shown when combo >= 2
let hudCombo = sprites.create(image.create(80, 11), SpriteKind.Player)
hudCombo.setFlag(SpriteFlag.RelativeToCamera, true)
hudCombo.setFlag(SpriteFlag.Ghost, true)
hudCombo.z = 303
hudCombo.x = 80
hudCombo.y = 22
hudCombo.setFlag(SpriteFlag.Invisible, true)

// ================================================================
// SECTION 5 — HUD DRAW FUNCTIONS
// ================================================================

function drawHUDBottom() {
    let img = hudBar.image
    img.fillRect(0, 0, 160, 26, C_BLACK)
    img.drawRect(0, 0, 160, 26, C_DARK)

    // === HP BAR ===
    img.print("HP", 2, 1, C_WHITE)
    img.fillRect(14, 1, 62, 8, C_DARK)
    let hpW = Math.floor((Math.max(0, playerHP) / PLAYER_MAX_HP) * 60)
    let hpCol = playerHP > 60 ? C_GREEN : (playerHP > 30 ? C_YELLOW : C_RED)
    img.fillRect(15, 2, hpW, 6, hpCol)
    img.drawRect(14, 1, 62, 8, C_LGRAY)
    img.print("" + playerHP, 79, 1, C_WHITE)

    // Shield bar (layered on HP bar when active)
    if (hasShield) {
        let shW = Math.floor((shieldHP / 30) * 60)
        img.fillRect(15, 9, shW, 3, C_BLUE)
    }

    // === AMMO PIPS (center) ===
    img.print("AMO", 55, 13, C_YELLOW)
    for (let i = 0; i < PLAYER_MAX_AMMO; i++) {
        let px = 78 + i * 14
        if (i < playerAmmo) {
            img.fillRect(px, 13, 11, 8, C_YELLOW)
            img.fillRect(px + 1, 14, 9, 6, C_ORANGE)
        } else {
            img.fillRect(px, 13, 11, 8, C_DARK)
            img.drawRect(px, 13, 11, 8, C_GRAY)
        }
    }

    // === SUPER BAR (right) ===
    img.print("SUP", 120, 1, C_PURPLE)
    img.fillRect(120, 10, 38, 8, C_DARK)
    let supW = Math.floor((Math.min(superCharge, 100) / 100) * 36)
    img.fillRect(121, 11, supW, 6, C_PURPLE)
    if (superReady) {
        img.fillRect(121, 11, 36, 6, C_PURPLE)
        img.fillRect(122, 12, 34, 4, C_PINK)
    }
    img.drawRect(120, 10, 38, 8, C_LGRAY)

    // Dash indicator
    if (isDashing) {
        img.fillRect(2, 17, 50, 7, C_BLUE)
        img.print("DASH!", 4, 18, C_WHITE)
    }
}

function drawHUDTop() {
    let img = hudTop.image
    img.fillRect(0, 0, 160, 13, C_BLACK)
    img.drawRect(0, 0, 160, 13, C_DARK)

    // Wave
    img.print("W" + wave, 2, 2, C_ORANGE)

    // Gem counter (diamond icon + count)
    img.fillRect(22, 4, 5, 5, C_BLUE)
    img.setPixel(24, 3, C_BLUE)
    img.setPixel(24, 9, C_BLUE)
    img.print(gems + "/" + GEM_WIN, 29, 2, C_LBLUE)

    // Score
    img.print("SC " + score, 72, 2, C_WHITE)

    // Kill count
    img.print("KI " + kills, 120, 2, C_RED)
}

function drawSuperPopup() {
    if (superReady) {
        superPopup.setFlag(SpriteFlag.Invisible, false)
        let img = superPopup.image
        img.fillRect(0, 0, 56, 9, C_PURPLE)
        img.print("SUPER READY B", 2, 1, C_YELLOW)
    } else {
        superPopup.setFlag(SpriteFlag.Invisible, true)
    }
}

function drawShieldIcon() {
    if (hasShield) {
        shieldIcon.setFlag(SpriteFlag.Invisible, false)
        let img = shieldIcon.image
        img.fill(0)
        img.fillRect(1, 0, 10, 8, C_BLUE)
        img.fillRect(3, 8, 6, 2, C_BLUE)
        img.fillRect(5, 10, 2, 2, C_BLUE)
        img.print("" + shieldHP, 1, 1, C_WHITE)
    } else {
        shieldIcon.setFlag(SpriteFlag.Invisible, true)
    }
}

// ================================================================
// MINIMAP
// Scales the full tilemap down to a 32x22 preview.
// White dot = player, red dots = enemies, blue dots = gems
// ================================================================

// Map bounds — adjust these to match your tilemap size in tiles
const MAP_TILES_W = 40
const MAP_TILES_H = 40
const MM_W = 32
const MM_H = 22

function drawMinimap() {
    let img = hudMinimap.image
    img.fillRect(0, 0, 34, 26, C_BLACK)
    img.drawRect(0, 0, 34, 26, C_DARK)
    img.fillRect(1, 1, MM_W, MM_H, 3)  // map background (dark green)

    // Player dot
    let px = Math.floor((mySprite.x / (MAP_TILES_W * TILE_SIZE)) * MM_W) + 1
    let py = Math.floor((mySprite.y / (MAP_TILES_H * TILE_SIZE)) * MM_H) + 1
    px = Math.max(1, Math.min(MM_W, px))
    py = Math.max(1, Math.min(MM_H, py))
    img.fillRect(px - 1, py - 1, 3, 3, C_WHITE)

    // Enemy dots
    for (let i = 0; i < enemies.length; i++) {
        let ex = Math.floor((enemies[i].x / (MAP_TILES_W * TILE_SIZE)) * MM_W) + 1
        let ey = Math.floor((enemies[i].y / (MAP_TILES_H * TILE_SIZE)) * MM_H) + 1
        ex = Math.max(1, Math.min(MM_W, ex))
        ey = Math.max(1, Math.min(MM_H, ey))
        img.setPixel(ex, ey, C_RED)
        img.setPixel(ex + 1, ey, C_RED)  // 2px so they're visible
    }

    // Gem pickup dots
    for (let i = 0; i < pickups.length; i++) {
        if (pickupTypes[i] == P_GEM) {
            let gx = Math.floor((pickups[i].x / (MAP_TILES_W * TILE_SIZE)) * MM_W) + 1
            let gy = Math.floor((pickups[i].y / (MAP_TILES_H * TILE_SIZE)) * MM_H) + 1
            gx = Math.max(1, Math.min(MM_W, gx))
            gy = Math.max(1, Math.min(MM_H, gy))
            img.setPixel(gx, gy, C_BLUE)
        }
    }

    img.print("MAP", 1, 23, C_GRAY)
}

// ================================================================
// LOW HP WARNING
// Flashes a red screen border when HP drops below 25
// ================================================================

game.onUpdateInterval(500, function () {
    if (playerHP <= 25 && playerHP > 0 && gameRunning) {
        lowHPFlash = !lowHPFlash
        hudLowHP.setFlag(SpriteFlag.Invisible, !lowHPFlash)
    } else {
        lowHPFlash = false
        hudLowHP.setFlag(SpriteFlag.Invisible, true)
    }
})

// ================================================================
// COMBO MULTIPLIER
// Kill within 3 seconds of last kill = combo stacks up to 4x
// Reset on taking damage or timeout
// ================================================================

function updateCombo(isKill: boolean) {
    if (isKill) {
        if (game.runtime() < comboTimer) {
            comboCount++
        } else {
            comboCount = 1
        }
        comboTimer = game.runtime() + 3000
        comboMultiplier = Math.min(4, comboCount)
    } else {
        // Reset on taking damage
        comboCount = 0
        comboMultiplier = 1
    }
}

function drawComboBanner() {
    if (comboCount >= 2 && game.runtime() < comboTimer) {
        hudCombo.setFlag(SpriteFlag.Invisible, false)
        let img = hudCombo.image
        img.fill(0)
        let col = comboMultiplier >= 4 ? C_ORANGE :
            comboMultiplier >= 3 ? C_YELLOW : C_GREEN
        img.fillRect(0, 0, 80, 11, C_BLACK)
        img.drawRect(0, 0, 80, 11, col)
        img.print("COMBO x" + comboMultiplier + "  " + comboCount + " kills", 2, 2, col)
    } else {
        hudCombo.setFlag(SpriteFlag.Invisible, true)
        if (game.runtime() >= comboTimer && comboCount > 0) {
            comboCount = 0
            comboMultiplier = 1
        }
    }
}

// ================================================================
// RELOAD ANIMATION
// Shows pulsing dots above the player sprite while ammo recharges
// ================================================================

function updateReloadDots() {
    let missing = PLAYER_MAX_AMMO - playerAmmo

    if (missing <= 0) {
        // Full ammo — hide the reload sprite
        if (reloadDotSprite != null) {
            reloadDotSprite.setFlag(SpriteFlag.Invisible, true)
        }
        return
    }

    // Create reload sprite if it doesn't exist
    if (reloadDotSprite == null) {
        reloadDotSprite = sprites.create(image.create(22, 6), SpriteKind.Player)
        reloadDotSprite.setFlag(SpriteFlag.Ghost, true)
        reloadDotSprite.z = 50
    }

    reloadDotSprite.setFlag(SpriteFlag.Invisible, false)
    reloadDotSprite.x = mySprite.x
    reloadDotSprite.y = mySprite.y - 14

    let img = reloadDotSprite.image
    img.fill(0)

    // Draw one dot per missing ammo pip — pulses by alternating brightness
    let pulse = (game.runtime() / 250) % 2 < 1  // true/false alternating
    for (let i = 0; i < PLAYER_MAX_AMMO; i++) {
        let dotX = i * 8
        let filled = i < playerAmmo
        if (filled) {
            img.fillRect(dotX, 1, 6, 4, C_YELLOW)
        } else {
            img.fillRect(dotX, 1, 6, 4, pulse ? C_ORANGE : C_DARK)
            img.drawRect(dotX, 1, 6, 4, C_YELLOW)
        }
    }
}

// ================================================================
// SCORE POPUP
// Spawns a small floating text sprite above a world position
// ================================================================

function showScorePopup(wx: number, wy: number, points: number, isCombo: boolean) {
    let popup = sprites.create(image.create(30, 8), SpriteKind.Player)
    popup.setFlag(SpriteFlag.Ghost, true)
    popup.z = 200
    popup.setPosition(wx, wy - 8)
    popup.vy = -22           // drifts upward
    popup.lifespan = 900

    let col = isCombo ? C_ORANGE : C_YELLOW
    let txt = "+" + points
    if (isCombo) txt = txt + " x" + comboMultiplier

    popup.image.fill(0)
    popup.image.print(txt, 1, 1, col)
}

// ================================================================
// SECTION 6 — ENEMY HP BARS
// ================================================================

function makeEnemyHPBar(): Sprite {
    let bar = sprites.create(image.create(22, 5), SpriteKind.Player)
    bar.setFlag(SpriteFlag.Ghost, true)
    bar.z = 40
    return bar
}

function updateEnemyHPBars() {
    for (let i = 0; i < enemies.length; i++) {
        let bar = enemyHPBars[i]
        let en = enemies[i]
        bar.x = en.x
        bar.y = en.y - 14

        let img = bar.image
        img.fillRect(0, 0, 22, 5, C_DARK)
        let pct = Math.floor((enemyHPs[i] / enemyMaxHPs[i]) * 20)
        let col = enemyHPs[i] > enemyMaxHPs[i] * 0.6 ? C_GREEN :
            (enemyHPs[i] > enemyMaxHPs[i] * 0.3 ? C_YELLOW : C_RED)
        img.fillRect(1, 1, pct, 3, col)
        img.drawRect(0, 0, 22, 5, C_GRAY)
    }
}

// ================================================================
// SECTION 7 — PLAYER DIRECTION TRACKING (onUpdate)
// ================================================================

game.onUpdate(function () {
    if (!gameRunning) return

    // 8-directional facing
    let rx = controller.right.isPressed() ? 1 : (controller.left.isPressed() ? -1 : 0)
    let ry = controller.down.isPressed() ? 1 : (controller.up.isPressed() ? -1 : 0)
    if (rx != 0 || ry != 0) {
        playerFacingX = rx
        playerFacingY = ry
    }

    // End dash
    if (isDashing && game.runtime() > dashTimer) {
        isDashing = false
        isInvincible = false
        mySprite.setFlag(SpriteFlag.Ghost, false)
        controller.moveSprite(mySprite, isSpeedBoosted ? PLAYER_SPEED * 1.5 : PLAYER_SPEED,
            isSpeedBoosted ? PLAYER_SPEED * 1.5 : PLAYER_SPEED)
    }

    // Redraw all HUD elements every frame
    drawHUDBottom()
    drawHUDTop()
    drawSuperPopup()
    drawShieldIcon()
    drawMinimap()
    drawComboBanner()
    updateReloadDots()
    updateEnemyHPBars()
})

// ================================================================
// SECTION 8 — PLAYER SHOOTING (A button)
// A with ammo = shoot | A with 0 ammo = DASH
// ================================================================

controller.A.onEvent(ControllerButtonEvent.Pressed, function () {
    if (!gameRunning) return

    if (playerAmmo <= 0) {
        doDash()
        return
    }

    if (!canShoot) return
    canShoot = false
    playerAmmo -= 1

    spawnPlayerBullet(playerFacingX, playerFacingY, BULLET_SPEED, false)
    music.playTone(523, 60)

    pause(SHOOT_CD_MS)
    canShoot = true
})

function spawnPlayerBullet(dx: number, dy: number, speed: number, isSuper: boolean) {
    let mag = Math.sqrt(dx * dx + dy * dy)
    if (mag == 0) { dx = 1; mag = 1 }

    let b = sprites.create(img`
        . 9 9 .
        9 9 9 9
        9 9 9 9
        . 9 9 .
    `, SpriteKind.Projectile)

    if (isSuper) {
        // Super bullets are bigger and purple
        b = sprites.create(img`
            . 10 10 10 .
            10 10 10 10 10
            10 1 10 1 10
            10 10 10 10 10
            . 10 10 10 .
        `, SpriteKind.Projectile)
    }

    b.setPosition(mySprite.x, mySprite.y)
    b.vx = (dx / mag) * speed
    b.vy = (dy / mag) * speed
    b.setFlag(SpriteFlag.DestroyOnWall, true)
    b.lifespan = 1800
    b.z = 8
}

// ================================================================
// SECTION 9 — PLAYER SUPER (B button)
// 3-bullet spread, charges from landing hits
// ================================================================

controller.B.onEvent(ControllerButtonEvent.Pressed, function () {
    if (!gameRunning || !superReady) return

    superReady = false
    superCharge = 0

    let base = Math.atan2(playerFacingY, playerFacingX)
    let spreads = [-SUPER_SPREAD_DEG, 0, SUPER_SPREAD_DEG]

    for (let i = 0; i < spreads.length; i++) {
        let a = base + spreads[i] * Math.PI / 180
        spawnPlayerBullet(Math.cos(a), Math.sin(a), BULLET_SPEED + 30, true)
    }

    scene.cameraShake(3, 300)
    music.playTone(784, 80)
    music.playTone(988, 120)
})

// ================================================================
// SECTION 10 — PLAYER DASH
// ================================================================

function doDash() {
    if (isDashing) return
    isDashing = true
    isInvincible = true
    dashTimer = game.runtime() + DASH_DURATION

    let mag = Math.sqrt(playerFacingX * playerFacingX + playerFacingY * playerFacingY)
    if (mag == 0) { playerFacingX = 1; mag = 1 }

    mySprite.setFlag(SpriteFlag.Ghost, true)
    mySprite.vx = (playerFacingX / mag) * DASH_SPEED
    mySprite.vy = (playerFacingY / mag) * DASH_SPEED

    music.playTone(440, 80)
}

// ================================================================
// SECTION 11 — AMMO REGEN & HP REGEN
// ================================================================

game.onUpdateInterval(AMMO_REGEN_MS, function () {
    if (playerAmmo < PLAYER_MAX_AMMO) playerAmmo++
})

game.onUpdateInterval(HP_REGEN_MS, function () {
    // Only regen when not recently hit (passive regen like Brawl Stars)
    if (playerHP > 0 && playerHP < PLAYER_MAX_HP) {
        playerHP = Math.min(PLAYER_MAX_HP, playerHP + 1)
    }
})

// ================================================================
// SECTION 12 — LINE OF SIGHT RAYCAST
// ================================================================

function hasLineOfSight(enemy: Sprite, target: Sprite): boolean {
    let sx = enemy.x
    let sy = enemy.y
    let dx = (target.x - sx) / LOS_STEPS
    let dy = (target.y - sy) / LOS_STEPS
    for (let i = 1; i < LOS_STEPS; i++) {
        let cx = sx + dx * i
        let cy = sy + dy * i
        if (tiles.tileAtLocationIsWall(
            tiles.getTileLocation(Math.floor(cx / TILE_SIZE), Math.floor(cy / TILE_SIZE))
        )) return false
    }
    return true
}

// ================================================================
// SECTION 13 — SPAWN ENEMIES
// ================================================================

function spawnEnemy(type: number, x: number, y: number) {
    let en: Sprite
    let maxHP: number

    if (type == E_SHOOTER) {
        en = sprites.create(img`
            . . . . . . . . . . . . . . . .
            . . . . . 2 2 2 2 2 . . . . . .
            . . . . 2 2 f 2 f 2 2 . . . . .
            . . . 2 2 2 2 2 2 2 2 2 . . . .
            . . . 2 2 2 2 2 2 2 2 2 . . . .
            . . . 2 2 2 f f f 2 2 2 . . . .
            . . . . 2 2 2 2 2 2 2 . . . . .
            . . . . . 2 2 2 2 2 . . . . . .
        `, SpriteKind.Enemy)
        maxHP = 40 + wave * 4

    } else if (type == E_TANK) {
        en = sprites.create(img`
            . . . . . . . . . . . . . . . .
            . . . 7 7 7 7 7 7 7 7 7 . . . .
            . . 7 7 7 7 7 7 7 7 7 7 7 . . .
            . . 7 7 f 7 7 7 7 7 f 7 7 . . .
            . . 7 7 7 f 7 7 7 f 7 7 7 . . .
            . . 7 7 7 7 f f f 7 7 7 7 . . .
            . . 7 7 7 7 7 7 7 7 7 7 7 . . .
            . . . 7 7 7 7 7 7 7 7 7 . . . .
        `, SpriteKind.Enemy)
        maxHP = 120 + wave * 10

    } else if (type == E_SNIPER) {
        en = sprites.create(img`
            . . . . . . . . . . . . . . . .
            . . . . . 8 8 8 8 8 . . . . . .
            . . . . 8 8 1 8 1 8 8 . . . . .
            . . . 8 8 8 8 8 8 8 8 8 . . . .
            . . . 8 8 8 8 8 8 8 8 8 . . . .
            . . . 8 8 8 f f f 8 8 8 . . . .
            . . . . 8 8 8 8 8 8 8 . . . . .
            . . . . . 8 8 8 8 8 . . . . . .
        `, SpriteKind.Enemy)
        maxHP = 25 + wave * 2

    } else { // BOSS
        en = sprites.create(img`
            . . . . . . . . . . . . . . . .
            . . 4 4 4 4 4 4 4 4 4 4 4 . . .
            . 4 4 4 4 4 4 4 4 4 4 4 4 4 . .
            . 4 4 2 2 4 4 4 4 4 2 2 4 4 . .
            . 4 4 2 4 4 4 4 4 4 4 2 4 4 . .
            . 4 4 2 2 4 4 4 4 4 2 2 4 4 . .
            . 4 4 4 4 4 2 2 2 4 4 4 4 4 . .
            . . 4 4 4 4 4 4 4 4 4 4 4 . . .
        `, SpriteKind.Enemy)
        maxHP = 350 + wave * 30
    }

    en.setPosition(x, y)
    en.z = 5

    let bar = makeEnemyHPBar()

    enemies.push(en)
    enemyHPs.push(maxHP)
    enemyMaxHPs.push(maxHP)
    enemyTypes.push(type)
    enemyStates.push(S_IDLE)
    enemyHPBars.push(bar)
    enemyShotCD.push(0)
}

// ================================================================
// SECTION 14 — ENEMY SHOOTING LOGIC
// ================================================================

function enemyFire(index: number) {
    let en = enemies[index]
    let type = enemyTypes[index]
    let dx = mySprite.x - en.x
    let dy = mySprite.y - en.y
    let ang = Math.atan2(dy, dx)

    if (type == E_SNIPER) {
        // Predict player movement (lead shot)
        let px = mySprite.x + mySprite.vx * 0.45
        let py = mySprite.y + mySprite.vy * 0.45
        ang = Math.atan2(py - en.y, px - en.x)
    }

    if (type == E_BOSS) {
        // Boss fires a 5-bullet spread
        let spreads = [-40, -20, 0, 20, 40]
        for (let i = 0; i < spreads.length; i++) {
            let a = ang + spreads[i] * Math.PI / 180
            let b = makeEnemyBullet(en.x, en.y, Math.cos(a), Math.sin(a), ENEMY_BULLET_SPD * 1.3)
            enemyBullets.push(b)
        }
        return
    }

    let speed = type == E_TANK ? ENEMY_BULLET_SPD * 0.65 : ENEMY_BULLET_SPD
    let b = makeEnemyBullet(en.x, en.y, Math.cos(ang), Math.sin(ang), speed)
    enemyBullets.push(b)
}

function makeEnemyBullet(ox: number, oy: number, dx: number, dy: number, speed: number): Sprite {
    let b = sprites.create(img`
        . 2 .
        2 4 2
        . 2 .
    `, SpriteKind.Projectile)
    b.setPosition(ox, oy)
    b.vx = dx * speed
    b.vy = dy * speed
    b.setFlag(SpriteFlag.DestroyOnWall, true)
    b.lifespan = 2000
    b.z = 7
    return b
}

// ================================================================
// SECTION 15 — MAIN AI LOOP (300ms tick)
// ================================================================

game.onUpdateInterval(300, function () {
    if (!gameRunning) return

    for (let i = 0; i < enemies.length; i++) {
        let en = enemies[i]
        let type = enemyTypes[i]
        let hp = enemyHPs[i]
        let maxHP = enemyMaxHPs[i]

        let dx = mySprite.x - en.x
        let dy = mySprite.y - en.y
        let dist = Math.sqrt(dx * dx + dy * dy)
        if (dist == 0) dist = 1

        let speed = type == E_TANK ? 30 : (type == E_SNIPER ? 40 : ENEMY_SPEED_DEF)
        let aggro = type == E_SNIPER ? SNIPER_RANGE : AGGRO_RANGE
        let atkRng = type == E_SNIPER ? 120 : (type == E_BOSS ? 60 : ATTACK_RANGE)
        let shotDelay = type == E_TANK ? 1600 : (type == E_SNIPER ? 2800 :
            type == E_BOSS ? 350 : 750)

        // ---- State Decision ----
        if (hp < maxHP * 0.2 && type != E_BOSS) {
            enemyStates[i] = S_RETREAT
        } else if (dist < atkRng && hasLineOfSight(en, mySprite)) {
            enemyStates[i] = type == E_TANK ? S_STRAFE : S_ATTACK
        } else if (dist < aggro) {
            enemyStates[i] = S_CHASE
        } else {
            enemyStates[i] = S_IDLE
        }

        // ---- State Execution ----
        if (enemyStates[i] == S_IDLE) {
            en.vx = randint(-30, 30)
            en.vy = randint(-30, 30)

        } else if (enemyStates[i] == S_CHASE) {
            en.vx = (dx / dist) * speed
            en.vy = (dy / dist) * speed
            // Shoot while chasing if LOS clear
            if (hasLineOfSight(en, mySprite) && game.runtime() > enemyShotCD[i]) {
                enemyFire(i)
                enemyShotCD[i] = game.runtime() + shotDelay
            }

        } else if (enemyStates[i] == S_ATTACK) {
            // Stop and shoot
            en.vx = 0
            en.vy = 0
            if (game.runtime() > enemyShotCD[i]) {
                enemyFire(i)
                enemyShotCD[i] = game.runtime() + shotDelay
            }

        } else if (enemyStates[i] == S_STRAFE) {
            // Tank strafes perpendicular to player while shooting
            en.vx = -(dy / dist) * speed
            en.vy = (dx / dist) * speed
            if (game.runtime() > enemyShotCD[i]) {
                enemyFire(i)
                enemyShotCD[i] = game.runtime() + shotDelay
            }

        } else if (enemyStates[i] == S_RETREAT) {
            // Run away, still shoot occasionally
            en.vx = -(dx / dist) * speed * 1.3
            en.vy = -(dy / dist) * speed * 1.3
        }
    }
})

// ================================================================
// SECTION 16 — WAVE SPAWNER
// ================================================================

function startWave(waveNum: number) {
    waveActive = true

    if (waveNum % 5 == 0) {
        // BOSS WAVE every 5th wave
        let bx = mySprite.x > 80 ? 30 : 130
        spawnEnemy(E_BOSS, bx, 60)
        spawnPickup(P_HP, randint(30, 130), randint(20, 100))
        spawnPickup(P_SHIELD, randint(30, 130), randint(20, 100))
        game.splash("BOSS INCOMING!")
        music.playTone(110, 600)
        music.playTone(147, 600)

    } else {
        let count = 2 + waveNum
        for (let i = 0; i < count; i++) {
            let type: number
            let r = randint(0, 9)
            if (waveNum <= 2) {
                type = E_SHOOTER
            } else if (waveNum <= 4) {
                type = r < 7 ? E_SHOOTER : E_TANK
            } else {
                type = r < 4 ? E_SHOOTER : (r < 7 ? E_TANK : E_SNIPER)
            }
            // Spawn at random edge
            let sx = randint(0, 1) == 0 ? randint(5, 25) : randint(135, 155)
            let sy = randint(15, 105)
            spawnEnemy(type, sx, sy)
        }
    }

    game.showLongText("WAVE " + waveNum, DialogLayout.Top)
}

// Wave clear check — runs every second
game.onUpdateInterval(1000, function () {
    if (!gameRunning || !waveActive) return
    if (enemies.length == 0) {
        waveActive = false
        score += 150 * wave
        kills = kills  // preserve kills

        // Drop rewards after wave
        spawnPickup(P_GEM, mySprite.x + randint(-40, 40), mySprite.y + randint(-40, 40))
        spawnPickup(P_GEM, mySprite.x + randint(-40, 40), mySprite.y + randint(-40, 40))
        spawnPickup(P_HP, randint(20, 140), randint(20, 100))
        spawnPickup(P_STAR, randint(20, 140), randint(20, 100))

        music.playTone(659, 150)
        music.playTone(784, 150)
        music.playTone(988, 300)
        game.splash("Wave " + wave + " cleared!")

        wave++
        pause(1800)
        startWave(wave)
    }
})

// ================================================================
// SECTION 17 — PICKUP SYSTEM
// ================================================================

function spawnPickup(type: number, x: number, y: number) {
    let p: Sprite

    if (type == P_HP) {
        p = sprites.create(img`
            . . . 2 2 . . .
            . . . 2 2 . . .
            2 2 2 2 2 2 2 2
            2 2 2 2 2 2 2 2
            . . . 2 2 . . .
            . . . 2 2 . . .
        `, SpriteKind.Food)

    } else if (type == P_AMMO) {
        p = sprites.create(img`
            5 5 5 5 5 5 5
            5 1 1 1 1 1 5
            5 1 5 5 5 1 5
            5 1 5 5 5 1 5
            5 1 1 1 1 1 5
            5 5 5 5 5 5 5
        `, SpriteKind.Food)

    } else if (type == P_GEM) {
        p = sprites.create(img`
            . . 8 . .
            . 8 8 8 .
            8 8 9 8 8
            . 8 8 8 .
            . . 8 . .
        `, SpriteKind.Food)

    } else if (type == P_SHIELD) {
        p = sprites.create(img`
            . 8 8 8 8 8 .
            8 8 8 8 8 8 8
            8 8 1 8 1 8 8
            8 8 8 8 8 8 8
            . 8 8 8 8 8 .
            . . 8 8 8 . .
            . . . 8 . . .
        `, SpriteKind.Food)

    } else if (type == P_SPEED) {
        p = sprites.create(img`
            . . 7 . . .
            . 7 7 7 . .
            7 7 7 7 7 .
            . . 7 . . .
            . . 7 . . .
        `, SpriteKind.Food)

    } else { // P_STAR — fills super
        p = sprites.create(img`
            . . 5 . .
            5 5 5 5 5
            . 5 5 5 .
            . 5 . 5 .
            5 . . . 5
        `, SpriteKind.Food)
    }

    p.setPosition(x, y)
    p.z = 2
    pickups.push(p)
    pickupTypes.push(type)
}

sprites.onOverlap(SpriteKind.Player, SpriteKind.Food, function (player, pickup) {
    let idx = pickups.indexOf(pickup)
    if (idx == -1) return

    let type = pickupTypes[idx]

    if (type == P_HP) {
        playerHP = Math.min(PLAYER_MAX_HP, playerHP + 35)
        scene.cameraShake(1, 100)
        music.playTone(523, 80)

    } else if (type == P_AMMO) {
        playerAmmo = PLAYER_MAX_AMMO
        music.playTone(659, 80)

    } else if (type == P_GEM) {
        gems++
        score += 50
        music.playTone(880, 120)
        if (gems >= GEM_WIN) triggerVictory()

    } else if (type == P_SHIELD) {
        hasShield = true
        shieldHP = 30
        music.playTone(440, 180)

    } else if (type == P_SPEED) {
        if (!isSpeedBoosted) {
            isSpeedBoosted = true
            controller.moveSprite(mySprite, PLAYER_SPEED * 1.6, PLAYER_SPEED * 1.6)
            music.playTone(784, 80)
            pause(4000)
            isSpeedBoosted = false
            controller.moveSprite(mySprite, PLAYER_SPEED, PLAYER_SPEED)
        }

    } else if (type == P_STAR) {
        superCharge = 100
        superReady = true
        music.playTone(988, 200)
    }

    pickup.destroy(effects.confetti)
    pickups.splice(idx, 1)
    pickupTypes.splice(idx, 1)
})

// ================================================================
// SECTION 18 — COLLISION: PLAYER BULLETS HIT ENEMIES
// ================================================================

sprites.onOverlap(SpriteKind.Projectile, SpriteKind.Enemy, function (bullet, enemy) {
    // Ignore if this bullet is an enemy bullet
    if (enemyBullets.indexOf(bullet) != -1) return

    let idx = enemies.indexOf(enemy)
    if (idx == -1) return

    let dmg = enemyTypes[idx] == E_TANK ? 6 : 10
    enemyHPs[idx] -= dmg
    bullet.destroy(effects.disintegrate)

    // Knockback enemy
    let dx = enemy.x - mySprite.x
    let dy = enemy.y - mySprite.y
    let dist = Math.sqrt(dx * dx + dy * dy)
    if (dist > 0) {
        enemy.vx = (dx / dist) * KNOCKBACK
        enemy.vy = (dy / dist) * KNOCKBACK
    }

    // Charge super bar
    superCharge = Math.min(100, superCharge + (100 / SUPER_HITS))
    if (superCharge >= 100 && !superReady) {
        superReady = true
        music.playTone(880, 80)
        music.playTone(1047, 150)
    }

    let hitScore = 5 * comboMultiplier
    score += hitScore
    showScorePopup(enemy.x, enemy.y, hitScore, comboMultiplier >= 2)

    // Hit flash (swap colors briefly)
    let col = enemyTypes[idx] == E_SHOOTER ? 2 : (enemyTypes[idx] == E_TANK ? 7 :
        enemyTypes[idx] == E_SNIPER ? 8 : 4)
    enemy.image.replace(col, C_WHITE)
    pause(70)
    if (idx < enemies.length) enemy.image.replace(C_WHITE, col)

    // Death
    if (idx < enemyHPs.length && enemyHPs[idx] <= 0) {
        killEnemy(idx)
    }
})

function killEnemy(idx: number) {
    let ex = enemies[idx].x
    let ey = enemies[idx].y
    let type = enemyTypes[idx]

    enemies[idx].destroy(effects.fire)
    enemyHPBars[idx].destroy()

    // Combo then score
    updateCombo(true)
    let baseScore = type == E_BOSS ? 500 : (type == E_TANK ? 50 : 25)
    let earned = baseScore * comboMultiplier
    score += earned
    kills++

    showScorePopup(ex, ey, earned, comboMultiplier >= 2)

    // Drop pickups on death
    let r = randint(0, 9)
    if (r < 3) spawnPickup(P_HP, ex, ey)
    else if (r < 5) spawnPickup(P_AMMO, ex, ey)
    else if (r < 6) spawnPickup(P_GEM, ex, ey)
    else if (r < 7) spawnPickup(P_SHIELD, ex, ey)

    // Boss drops star power-up
    if (type == E_BOSS) {
        spawnPickup(P_STAR, ex, ey)
        spawnPickup(P_HP, ex + 15, ey)
        game.splash("BOSS DEFEATED! +500")
    }

    enemies.splice(idx, 1)
    enemyHPs.splice(idx, 1)
    enemyMaxHPs.splice(idx, 1)
    enemyTypes.splice(idx, 1)
    enemyStates.splice(idx, 1)
    enemyHPBars.splice(idx, 1)
    enemyShotCD.splice(idx, 1)

    music.playTone(196, 120)
    music.playTone(165, 200)
}

// ================================================================
// SECTION 19 — COLLISION: ENEMY BULLETS HIT PLAYER
// ================================================================

sprites.onOverlap(SpriteKind.Player, SpriteKind.Projectile, function (player, bullet) {
    // Only process enemy bullets
    if (enemyBullets.indexOf(bullet) == -1) return
    if (isInvincible) { bullet.destroy(); return }

    let dmg = 10

    // Shield absorbs first
    if (hasShield) {
        shieldHP -= dmg
        if (shieldHP <= 0) {
            hasShield = false
            shieldHP = 0
        }
        bullet.destroy(effects.disintegrate)
        // Remove from tracker
        let bi = enemyBullets.indexOf(bullet)
        if (bi != -1) enemyBullets.splice(bi, 1)
        return
    }

    playerHP -= dmg
    bullet.destroy(effects.disintegrate)
    let bi = enemyBullets.indexOf(bullet)
    if (bi != -1) enemyBullets.splice(bi, 1)

    // Reset combo on hit
    updateCombo(false)

    // Invincibility flash after hit
    isInvincible = true
    scene.cameraShake(4, 350)
    music.playTone(131, 150)

    // Brief knockback on player
    let dx = mySprite.x - bullet.x
    let dy = mySprite.y - bullet.y
    let dist = Math.sqrt(dx * dx + dy * dy)
    if (dist > 0) {
        mySprite.vx += (dx / dist) * (KNOCKBACK * 0.4)
        mySprite.vy += (dy / dist) * (KNOCKBACK * 0.4)
    }

    pause(500)
    isInvincible = false

    if (playerHP <= 0) triggerGameOver()
})

// ================================================================
// SECTION 20 — CLEAN UP EXPIRED ENEMY BULLETS FROM TRACKER
// ================================================================

game.onUpdateInterval(500, function () {
    let active = sprites.allOfKind(SpriteKind.Projectile)
    for (let i = enemyBullets.length - 1; i >= 0; i--) {
        if (active.indexOf(enemyBullets[i]) == -1) {
            enemyBullets.splice(i, 1)
        }
    }
})

// ================================================================
// SECTION 21 — AMBIENT PICKUP DROPS
// ================================================================

// Ammo crate drops around map every 12 seconds
game.onUpdateInterval(12000, function () {
    if (!gameRunning) return
    spawnPickup(P_AMMO, randint(20, 140), randint(20, 100))
})

// Speed boost drops every 25 seconds
game.onUpdateInterval(25000, function () {
    if (!gameRunning) return
    spawnPickup(P_SPEED, randint(20, 140), randint(20, 100))
})

// ================================================================
// SECTION 22 — GAME OVER & VICTORY
// ================================================================

function triggerGameOver() {
    if (!gameRunning) return
    gameRunning = false

    mySprite.destroy(effects.fire)
    music.playTone(220, 300)
    music.playTone(196, 300)
    music.playTone(165, 600)
    pause(800)

    info.setScore(score)
    game.over(false)
}

function triggerVictory() {
    if (!gameRunning) return
    gameRunning = false

    music.playTone(659, 150)
    music.playTone(784, 150)
    music.playTone(880, 150)
    music.playTone(988, 300)
    pause(600)

    info.setScore(score)
    game.over(true)
}

// ================================================================
// SECTION 23 — BOOT SEQUENCE
// ================================================================

scene.setBackgroundColor(3)     // dark green map feel

// Show intro screens
game.splash("BRAWL ARCADE")
game.splash("Move: D-pad")
game.splash("A: Shoot  |  No ammo? A=DASH")
game.splash("B: Super (charge by hitting!)")
game.splash("Collect " + GEM_WIN + " gems to WIN!")
game.showLongText("WAVE 1 — BEGIN!", DialogLayout.Center)

// Kick off wave 1
startWave(wave)