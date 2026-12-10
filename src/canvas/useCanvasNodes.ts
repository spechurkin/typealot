import {useEffect, useMemo, useRef, useState, useSyncExternalStore} from 'react';
import {NodeChangeset, type NodeChange, type PositionChange as NodePositionChange} from '@xyflow/react';
import type {Board} from '../storage/model';
import type {Awareness} from '../sync/realtime';

type Position = {id: string; position: {x: number; y: number}};

export function useCanvasNodes(board: Board, awareness: Awareness, update: (patch: (board: Board) => Partial<Board>) => void) {
    const draft = useRef(new Map<string, NodePositionChange>());
    const [local, setLocal] = useState<NodePositionChange[]>([]);
    const subscribe = useMemo(() => (notify: () => void) => {
        awareness.on('change', notify);
        return () => awareness.off('change', notify);
    }, [awareness]);
    const snapshot = () => JSON.stringify([...awareness.getStates()]
        .filter(([id]) => id !== awareness.clientID)
        .flatMap(([, state]) => Array.isArray(state.nodeDrag) ? state.nodeDrag : []));
    const peers = useSyncExternalStore(subscribe, snapshot, () => '[]');
    const remote: NodePositionChange[] = (JSON.parse(peers) as Position[])
        .filter(item => item && typeof item.id === 'string' && Number.isFinite(item.position?.x) && Number.isFinite(item.position?.y))
        .map(item => ({type: 'position', id: item.id, position: item.position}));
    useEffect(() => () => awareness.setLocalStateField('nodeDrag', null), [awareness]);

    const onNodesChange = (changes: NodeChangeset) => {
        const persistent: NodeChange[] = [];
        let moved = false;
        for (const change of changes) {
            if (change.type === 'position' && change.dragging === true) {
                draft.current.set(change.id, {...draft.current.get(change.id), ...change});
                moved = true;
            } else {
                if (change.type === 'position' && draft.current.has(change.id)) {
                    persistent.push({...draft.current.get(change.id)!, ...change, dragging: false});
                    draft.current.delete(change.id);
                    moved = true;
                } else persistent.push(change);
            }
        }
        if (persistent.length) update(current => ({nodes: new NodeChangeset(persistent).applyTo(current.nodes)}));
        if (moved) {
            const next = [...draft.current.values()];
            setLocal(next);
            awareness.setLocalStateField('nodeDrag', next.length ? next.map(({id, position}) => ({id, position})) : null);
        }
    };
    const nodes = new NodeChangeset([...remote, ...local]).applyTo(board.nodes);
    return {nodes, onNodesChange};
}
