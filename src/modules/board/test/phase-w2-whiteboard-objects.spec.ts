import {
  normalizeStructuredCanvasState,
  removeWhiteboardObject,
  updateGraphSliderValue,
  upsertWhiteboardObject,
} from '../domain/types/whiteboard-object.types';
import { BoardGateway } from '../presentation/gateways/board.gateway';

describe('Phase W2 — Structured Whiteboard Objects & Realtime Sync', () => {
  it('normalizes legacy canvas state and supports typed object upserts, slider updates, and deletes', () => {
    const initial = normalizeStructuredCanvasState({ strokes: [{ id: 's1' }] });
    expect(initial.schemaVersion).toBe(1);
    expect(initial.legacyStrokes).toHaveLength(1);

    const withMath = upsertWhiteboardObject(initial, {
      id: 'math-1',
      type: 'math_expression',
      sourceStrokeIds: ['stroke-1'],
      latex: '2x + 5 = 15',
      verifiedByTeacher: true,
      boundingBox: { x: 100, y: 120, width: 180, height: 40 },
      displayMode: 'full_working',
      finalAnswerLatex: 'x = 5',
      createdAt: '2026-11-22T00:00:00.000Z',
    });

    const withGraph = upsertWhiteboardObject(withMath, {
      id: 'graph-1',
      type: 'graph',
      sourceExpressionId: 'math-1',
      equations: ['a*x^2 + b*x + c'],
      viewport: { xMin: -10, xMax: 10, yMin: -10, yMax: 10 },
      sliders: {
        a: { min: -5, max: 5, step: 0.5, value: 1 },
      },
      showGrid: true,
      position: { x: 320, y: 100 },
      dimensions: { width: 400, height: 320 },
      createdAt: '2026-11-22T00:00:00.000Z',
    });

    expect(withGraph.objectOrder).toEqual(['math-1', 'graph-1']);

    const updatedSlider = updateGraphSliderValue(withGraph, 'graph-1', 'a', 99);
    const graphObj = updatedSlider.objects['graph-1'];
    expect(graphObj.type).toBe('graph');
    if (graphObj.type === 'graph') {
      expect(graphObj.sliders?.a.value).toBe(5); // clamped to max
    }

    const removed = removeWhiteboardObject(updatedSlider, 'math-1');
    expect(removed.objectOrder).toEqual(['graph-1']);
    expect(removed.objects['math-1']).toBeUndefined();
  });

  it('broadcasts board:object_upserted via BoardGateway', () => {
    const gateway = new BoardGateway();
    const emitMock = jest.fn();
    gateway.server = {
      to: jest.fn().mockReturnValue({ emit: emitMock }),
    } as any;

    gateway.broadcastObjectUpserted('brd-42', {
      id: 'graph-1',
      type: 'graph',
    });

    expect(gateway.server.to).toHaveBeenCalledWith('board:brd-42');
    expect(emitMock).toHaveBeenCalledWith(
      'board:object_upserted',
      expect.objectContaining({
        boardId: 'brd-42',
        object: { id: 'graph-1', type: 'graph' },
      }),
    );
  });
});
