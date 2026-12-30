import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createGameResult,
  deleteGameResult,
  GAME_RESULTS_API_ERROR_EVENT,
  getGameResults,
  type GameResultsApiErrorDetail,
} from './gameResultsApi';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('game results API', () => {
  it('returns results from a successful request', async () => {
    const results = [{ gameResultId: 1, playerName: 'Player' }];
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(results)));
    vi.stubGlobal('fetch', fetchMock);

    await expect(getGameResults()).resolves.toEqual(results);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/GameResults$/),
      expect.objectContaining({ method: 'GET' })
    );
  });

  it('sends a new result as JSON and accepts a no-content delete', async () => {
    const payload = {
      playerName: 'Player', difficulty: 'Beginner', result: 'Win', durationSeconds: 30,
      boardWidth: 8, boardHeight: 8, minesCount: 10, movesCount: 12, score: 100,
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ ...payload, gameResultId: 1 })))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(createGameResult(payload)).resolves.toMatchObject(payload);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/GameResults$/),
      expect.objectContaining({ method: 'POST', body: JSON.stringify(payload) })
    );
    await expect(deleteGameResult(1)).resolves.toBeUndefined();
  });

  it.each([
    { response: () => Promise.resolve(new Response(null, { status: 503 })), status: 503, message: 'GET request failed (503).' },
    { response: () => Promise.reject(new TypeError('Network unavailable')), status: null, message: 'Could not reach the Minesweeper API. Check that the backend is running and trusted for HTTPS.' },
  ])('reports request failures with status $status', async ({ response, status, message }) => {
    const target = new EventTarget();
    const details: GameResultsApiErrorDetail[] = [];
    target.addEventListener(GAME_RESULTS_API_ERROR_EVENT, event => {
      if (event instanceof CustomEvent) details.push(event.detail);
    });
    vi.stubGlobal('window', target);
    vi.stubGlobal('fetch', vi.fn(response));

    await expect(getGameResults()).rejects.toThrow(message);
    expect(details).toEqual([
      expect.objectContaining({ method: 'GET', status, message, url: expect.stringMatching(/\/GameResults$/) }),
    ]);
  });
});
