// ==============================================================================
// CAPTALVO CANDIDATE IMPROVEMENTS TEST SUITE
// Verifies KeyGuard rules and Multiplayer Bridge room code protocols
// ==============================================================================

const assert = require('assert');
const CaptalvoKeyGuard = require('../public/captalvo-keyguard.js');
const CaptalvoMultiplayerBridge = require('../public/captalvo-multiplayer-bridge.js');

console.log('--- Running Candidate Improvements Tests ---');

// 1. KeyGuard verification
const kg = new CaptalvoKeyGuard();
assert.strictEqual(kg.isEnabled, true, 'KeyGuard should be enabled by default');

let prevented = false;
const mockEvent = {
    key: '1',
    ctrlKey: true,
    target: { tagName: 'CANVAS' },
    preventDefault: () => { prevented = true; }
};
kg.handleKeyDown(mockEvent);
assert.strictEqual(prevented, true, 'Ctrl+1 (control group) must be prevented for browser');

prevented = false;
const mockInputEvent = {
    key: '1',
    ctrlKey: true,
    target: { tagName: 'INPUT' },
    preventDefault: () => { prevented = true; }
};
kg.handleKeyDown(mockInputEvent);
assert.strictEqual(prevented, false, 'Input field keystrokes must NOT be prevented');
console.log('✓ RTS KeyGuard control group protection and input bypass verified.');

// 2. Multiplayer Bridge verification
const mp = new CaptalvoMultiplayerBridge();
const room = mp.createRoom();
assert.ok(room.startsWith('CAPT-'), 'Room code must start with CAPT- prefix');
assert.strictEqual(room.length, 9, 'Room code must be exactly 9 characters (CAPT-XXXX)');
assert.strictEqual(mp.isHost, true, 'Creator must be designated host');
assert.strictEqual(mp.myVirtualIP, (10 << 24) | (77 << 16) | 1, 'Host virtual IP must be 10.77.0.1');

mp.leaveRoom();
assert.strictEqual(mp.status, 'idle', 'Bridge status must reset to idle on leave');
console.log('✓ Multiplayer room creation, virtual IP assignment and teardown verified.');

console.log('✅ ALL CANDIDATE IMPROVEMENT TESTS PASSED!');
