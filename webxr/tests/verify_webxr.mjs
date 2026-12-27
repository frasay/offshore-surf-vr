import assert from 'node:assert/strict';
import { GameSettings } from '../src/gameSettings.js';
import { WaveField } from '../src/waveField.js';
import { SupBoard } from '../src/supBoard.js';

function testOffshorePeelAndUnevenSurface() {
  const settings = new GameSettings();
  const wf = new WaveField(settings);
  const pts0 = wf.getActivePeelPoints(14.0);
  const pts1 = wf.getActivePeelPoints(16.0);
  assert.ok(pts0.length > 0 && pts1.length > 0, 'Expected active offshore peel points');

  const dx = pts1[0].x - pts0[0].x;
  const dz = pts1[0].z - pts0[0].z;
  assert.ok(dz > 10.0, `Expected fast offshore advance (got dz=${dz.toFixed(2)})`);
  assert.ok(dx < -12.0, `Expected right-hander peel moving toward -X (got dx=${dx.toFixed(2)})`);

  // Verify 3-swell living uneven ocean texture produces real height variance across open sea
  let minH = Infinity, maxH = -Infinity;
  for (let z = -55; z <= -25; z += 5) {
    for (let x = -40; x <= -10; x += 5) {
      const h = wf.sampleHeight(x, z, 14.0);
      if (h < minH) minH = h;
      if (h > maxH) maxH = h;
    }
  }
  const spread = maxH - minH;
  assert.ok(spread > 0.50, `Expected living uneven cross-swell variance > 0.50m (got ${spread.toFixed(2)}m)`);
  console.log(`PASS 1: Offshore peel & uneven 3-swell surface (dx=${dx.toFixed(2)}m, dz=${dz.toFixed(2)}m, openSpread=${spread.toFixed(2)}m)`);
}

function testCleanOffshoreFace() {
  const settings = new GameSettings();
  const wf = new WaveField(settings);
  const pts = wf.getActivePeelPoints(15.0);
  assert.ok(pts.length >= 2, 'Expected dual A-frame peel points (Left & Right shoulders)');
  const pR = pts[0];
  const pL = pts[1];
  const rightFace = wf.evaluateRaw(pR.x - 10.0, pR.z + 4.0, 15.0);
  const leftFace = wf.evaluateRaw(pL.x + 10.0, pL.z + 4.0, 15.0);
  assert.ok(rightFace.foam < 0.14 && leftFace.foam < 0.14, `Expected clean dual A-frame faces (R=${rightFace.foam.toFixed(3)}, L=${leftFace.foam.toFixed(3)})`);
  assert.ok(rightFace.faceEnergy > 0.35 && leftFace.faceEnergy > 0.35, `Expected strong dual A-frame energy (R=${rightFace.faceEnergy.toFixed(2)}, L=${leftFace.faceEnergy.toFixed(2)})`);
  console.log(`PASS 2: Clean dual A-frame shoulders (R energy=${rightFace.faceEnergy.toFixed(2)}, L energy=${leftFace.faceEnergy.toFixed(2)})`);
}

function testAutoDropInAndRide() {
  const settings = new GameSettings();
  const wf = new WaveField(settings);
  const board = new SupBoard(wf, null, settings);

  let maxSpeed = 0;
  const startPos = board.position.clone();
  for (let i = 0; i < 650; i++) {
    wf.step(1 / 60);
    board.step(1 / 60);
    maxSpeed = Math.max(maxSpeed, board.velocity.length());
  }
  const travel = board.position.distanceTo(startPos);
  assert.ok(maxSpeed > 8.5, `Expected fast thruster drop-in speed > 8.5 m/s (got ${maxSpeed.toFixed(2)})`);
  assert.ok(travel > 24.0, `Expected long point-break travel > 24m (got ${travel.toFixed(2)}m)`);
  console.log(`PASS 3: Auto drop-in & ride (maxSpeed=${maxSpeed.toFixed(2)} m/s, travel=${travel.toFixed(2)}m)`);
}

function testThrusterPumpBoost() {
  function runCase(pumpWave) {
    const settings = new GameSettings();
    const wf = new WaveField(settings);
    const board = new SupBoard(wf, null, settings);
    let maxPump = 0;
    let peakSpeed = 0;
    for (let i = 0; i < 520; i++) {
      wf.step(1 / 60);
      if (pumpWave && !board.isWaitingOutBack) {
        board.armCarveInput = Math.sin(i * 0.16) * 0.65;
      } else {
        board.armCarveInput = 0.0;
      }
      board.step(1 / 60);
      maxPump = Math.max(maxPump, board.pumpBoost);
      peakSpeed = Math.max(peakSpeed, board.velocity.length());
    }
    return { maxPump, peakSpeed };
  }

  const straight = runCase(false);
  const pumped = runCase(true);
  assert.ok(pumped.maxPump > 0.35, `Expected thruster carving to build pumpBoost > 0.35 (got ${pumped.maxPump.toFixed(2)})`);
  assert.ok(pumped.peakSpeed > straight.peakSpeed + 0.4, `Expected pumped speed (${pumped.peakSpeed.toFixed(2)}) > straight (${straight.peakSpeed.toFixed(2)})`);
  console.log(`PASS 4: Thruster pump boost (pump=${pumped.maxPump.toFixed(2)}, straight=${straight.peakSpeed.toFixed(2)} m/s -> pumped=${pumped.peakSpeed.toFixed(2)} m/s)`);
}

function testTriggerStallAndTrim() {
  function runWithTriggers(stall, trim) {
    const settings = new GameSettings();
    const wf = new WaveField(settings);
    const board = new SupBoard(wf, null, settings);
    let activeFrames = 0;
    let sumSpeed = 0;
    let samples = 0;
    for (let i = 0; i < 480; i++) {
      wf.step(1 / 60);
      if (!board.isWaitingOutBack) {
        activeFrames++;
        board.stallInput = stall;
        board.trimInput = trim;
      }
      board.step(1 / 60);
      if (activeFrames >= 30 && activeFrames <= 150) {
        sumSpeed += board.velocity.length();
        samples++;
      }
    }
    return samples > 0 ? sumSpeed / samples : 0;
  }

  const vStall = runWithTriggers(0.95, 0.0);
  const vNeutral = runWithTriggers(0.0, 0.0);
  const vTrim = runWithTriggers(0.0, 0.95);
  assert.ok(vStall < vNeutral - 0.9, `Expected stall (${vStall.toFixed(2)}) noticeably slower than neutral (${vNeutral.toFixed(2)})`);
  assert.ok(vTrim > vNeutral + 0.35, `Expected trim (${vTrim.toFixed(2)}) faster than neutral (${vNeutral.toFixed(2)})`);
  console.log(`PASS 5: Trigger stall/trim (stall=${vStall.toFixed(2)}, neutral=${vNeutral.toFixed(2)}, trim=${vTrim.toFixed(2)} m/s)`);
}

function testWavePresetScaling() {
  const settings = new GameSettings();
  const wf = new WaveField(settings);

  settings.wavePresetIndex = 0; // Morning Corduroy (2.0m)
  const pts0 = wf.getActivePeelPoints(15.0);
  const hSmall = wf.sampleHeight(pts0[0].x - 5.0, pts0[0].z, 15.0);

  settings.wavePresetIndex = 3; // Outer Cape (4.6m)
  const pts3 = wf.getActivePeelPoints(15.0);
  const hBig = wf.sampleHeight(pts3[0].x - 5.0, pts3[0].z, 15.0);

  assert.ok(hBig > hSmall * 1.9, `Expected Outer Cape (${hBig.toFixed(2)}m) >> Morning Corduroy (${hSmall.toFixed(2)}m)`);
  console.log(`PASS 6: Preset scaling (Corduroy=${hSmall.toFixed(2)}m -> Outer Cape=${hBig.toFixed(2)}m)`);
}

testOffshorePeelAndUnevenSurface();
testCleanOffshoreFace();
testAutoDropInAndRide();
testThrusterPumpBoost();
testTriggerStallAndTrim();
testWavePresetScaling();
console.log('ALL OFFSHORE TESTS PASSED');
