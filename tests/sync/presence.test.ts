import {afterEach, expect, it, vi} from 'vitest';
import {Awareness, bindAwareness, receivePresence, type RealtimeChannel, Y} from '../../src/sync/realtime';

afterEach(() => vi.useRealTimers());

it('streams the latest presence during continuous movement and cancels pending sends on leave', () => {
    vi.useFakeTimers();
    const doc = new Y.Doc(), awareness = new Awareness(doc);
    const peerDoc = new Y.Doc(), peer = new Awareness(peerDoc);
    const send = vi.fn(message => receivePresence(peer, message));
    const unbind = bindAwareness(awareness, {send} as unknown as RealtimeChannel, 'board:test');
    try {
        for (let x = 0; x < 20; x++) {
            awareness.setLocalStateField('nodeDrag', [{id: 'card', position: {x, y: 10}}]);
            vi.advanceTimersByTime(10);
        }
        expect(send).toHaveBeenCalledTimes(5);
        expect(peer.getStates().get(awareness.clientID)?.nodeDrag).toEqual([{id: 'card', position: {x: 19, y: 10}}]);
        awareness.setLocalStateField('nodeDrag', null);
        vi.advanceTimersByTime(35);
        expect(peer.getStates().get(awareness.clientID)?.nodeDrag).toBeNull();
        awareness.setLocalStateField('pointer', {x: 50, y: 80});
        unbind();
        vi.advanceTimersByTime(35);
        expect(send).toHaveBeenCalledTimes(6);
    } finally {
        unbind();
        awareness.destroy();
        doc.destroy();
        peer.destroy();
        peerDoc.destroy();
    }
});
