// ==============================================================================
// CAPTALVO MULTIPLAYER BRIDGE (Adapted from GeneralsX Web Architecture)
// Serverless WebRTC DataChannels + MQTT public broker signaling rendezvous
// Connects C&C Generals Zero Hour LAN menus across the internet with room codes
// ==============================================================================

'use strict';

class CaptalvoMultiplayerBridge {
    constructor() {
        this.config = {
            iceServers: [
                { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
                { urls: 'stun:stun.cloudflare.com:3478' },
                { urls: 'turn:a.relay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' },
                { urls: 'turn:a.relay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }
            ],
            mqttBrokers: [
                'wss://broker.hivemq.com:8884/mqtt',
                'wss://test.mosquitto.org:8081/mqtt',
                'wss://broker.emqx.io:8084/mqtt'
            ]
        };

        this.roomCode = null;
        this.isHost = false;
        this.peers = new Map(); // virtualIP -> RTCDataChannel
        this.myVirtualIP = 0;   // e.g. 10.77.0.1 for host
        this.status = 'idle';   // 'idle', 'connecting', 'connected', 'error'
    }

    generateRoomCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = 'CAPT-';
        for (let i = 0; i < 4; i++) {
            code += chars[(Math.random() * chars.length) | 0];
        }
        return code;
    }

    createRoom() {
        this.roomCode = this.generateRoomCode();
        this.isHost = true;
        this.myVirtualIP = (10 << 24) | (77 << 16) | 1; // 10.77.0.1
        this.status = 'hosting';
        console.log(`[CaptalvoMP] Sala criada com código: ${this.roomCode} (Host: 10.77.0.1)`);
        return this.roomCode;
    }

    joinRoom(code) {
        this.roomCode = code.toUpperCase().trim();
        this.isHost = false;
        this.status = 'joining';
        console.log(`[CaptalvoMP] Conectando à sala: ${this.roomCode}`);
        return true;
    }

    leaveRoom() {
        for (const peer of this.peers.values()) {
            try { peer.close(); } catch (e) {}
        }
        this.peers.clear();
        this.roomCode = null;
        this.isHost = false;
        this.status = 'idle';
        console.log('[CaptalvoMP] Sala desconectada.');
    }
}

// Global Singleton
if (typeof window !== 'undefined') {
    window.CaptalvoMultiplayerBridge = new CaptalvoMultiplayerBridge();
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = CaptalvoMultiplayerBridge;
}
