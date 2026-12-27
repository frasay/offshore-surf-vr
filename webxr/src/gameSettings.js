import { BOARD_QUIVER, getBoardSpec } from './boardQuiver.js';

// Shared settings, fast offshore point-break presets, sound & song toggles, and carving telemetry.

export const WAVE_PRESETS = [
  { name: 'Morning Corduroy (2.0m)', scale: 0.78, steepness: 1.04 },
  { name: 'Headland Point (2.7m)', scale: 1.05, steepness: 1.16 },
  { name: 'Blower Offshore (3.5m)', scale: 1.36, steepness: 1.26 },
  { name: 'Outer Cape (4.6m)', scale: 1.78, steepness: 1.34 },
];

export class GameSettings {
  constructor() {
    this.wavePresetIndex = 1; // Headland Point (2.7m) fast uneven offshore point-break default
    // +1.0 = Right-hander (peels to surfer's right, -X when facing shore +Z)
    this.breakDirection = 1.0;
    this.carveSensitivity = 1.15;
    this.horizonTiltFactor = 0.0;
    this.hapticsEnabled = true;
    this.soundEnabled = true;
    this.songEnabled = true;
    this.songTitle = 'Offshore';

    // Live session telemetry
    this.rideState = 'OUT BACK';
    this.boardSpeedMps = 0.0;
    this.pumpBoost = 0.0;
    this.currentRideTime = 0.0;
    this.bestRideTime = 0.0;
    this.currentRideDistance = 0.0;
    this.bestRideDistance = 0.0;
    this.currentTubeTime = 0.0;
    this.bestTubeTime = 0.0;
    this.tubesCompleted = 0;
    this.isInBarrel = false;
    this.topSpeedMps = 0.0;
    this.wavesCaught = 0;
    this.balanceStability = 1.0;
    this.nextWaveEta = 0.0;
    this.isVrActive = false;

    this.defaultBoardId = 'thruster-61';
    this.selectedBoardId = this.defaultBoardId;
    this._listeners = new Set();
  }

  onChange(fn) {
    this._listeners.add(fn);
  }

  _emitChange() {
    for (const fn of this._listeners) fn();
  }

  getWaveHeightScale() {
    return WAVE_PRESETS[this.wavePresetIndex].scale;
  }

  getWaveSteepness() {
    return WAVE_PRESETS[this.wavePresetIndex].steepness;
  }

  getBarrelIntensity() {
    return 0.0;
  }

  getWavePresetName() {
    return WAVE_PRESETS[this.wavePresetIndex].name;
  }

  cycleWavePreset() {
    this.wavePresetIndex = (this.wavePresetIndex + 1) % WAVE_PRESETS.length;
    this._emitChange();
  }

  toggleBreakDirection() {
    this.breakDirection = -this.breakDirection;
    this._emitChange();
  }

  cycleCarveSensitivity() {
    if (this.carveSensitivity < 0.90) this.carveSensitivity = 1.15;
    else if (this.carveSensitivity < 1.30) this.carveSensitivity = 1.45;
    else this.carveSensitivity = 0.75;
    this._emitChange();
  }

  cycleHorizonTilt() {
    if (this.horizonTiltFactor < 0.05) this.horizonTiltFactor = 0.15;
    else if (this.horizonTiltFactor < 0.25) this.horizonTiltFactor = 0.30;
    else this.horizonTiltFactor = 0.0;
    this._emitChange();
  }

  toggleSound() {
    this.soundEnabled = !this.soundEnabled;
    this._emitChange();
  }

  toggleSong() {
    this.songEnabled = !this.songEnabled;
    this._emitChange();
  }

  setSongTitle(title) {
    this.songTitle = title || 'Offshore';
    this._emitChange();
  }

  recordTubeFinished() {
    this.currentTubeTime = 0.0;
    this.isInBarrel = false;
  }

  recordRideFinished() {
    if (this.currentRideTime > this.bestRideTime) {
      this.bestRideTime = this.currentRideTime;
    }
    if (this.currentRideDistance > this.bestRideDistance) {
      this.bestRideDistance = this.currentRideDistance;
    }
    this.recordTubeFinished();
    this.currentRideTime = 0.0;
    this.currentRideDistance = 0.0;
  }

  getBoardSpec() {
    return getBoardSpec(this.selectedBoardId || this.defaultBoardId);
  }

  setBoardById(boardId) {
    if (!boardId || boardId === this.selectedBoardId) return;
    this.selectedBoardId = boardId;
    this._emitChange();
  }

  cycleBoard(dir = 1) {
    const idx = BOARD_QUIVER.findIndex((b) => b.id === this.selectedBoardId);
    const next = ((idx + dir) % BOARD_QUIVER.length + BOARD_QUIVER.length) % BOARD_QUIVER.length;
    this.selectedBoardId = BOARD_QUIVER[next].id;
    this._emitChange();
  }
}
