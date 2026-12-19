import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@libsql/client';

const baseUrl = process.env.TEST_BASE_URL;
const testDbFile = process.env.TEST_DB_FILE;

class Browser {
  private cookies = new Map<string, string>();

  async request(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}) {
    assert.ok(baseUrl);
    const response = await fetch(new URL(path, baseUrl), {
      method,
      redirect: 'manual',
      headers: {
        ...(this.cookies.size ? { Cookie: [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; ') } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    for (const header of response.headers.getSetCookie()) {
      const [pair] = header.split(';');
      const separator = pair.indexOf('=');
      this.cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response;
  }
}

class GameEvents {
  private readonly reader: ReadableStreamDefaultReader<Uint8Array>;
  private readonly decoder = new TextDecoder();
  private buffer = '';

  constructor(response: Response) {
    assert.ok(response.body);
    this.reader = response.body.getReader();
  }

  async next(): Promise<Record<string, unknown>> {
    while (true) {
      const end = this.buffer.indexOf('\n\n');
      if (end >= 0) {
        const event = this.buffer.slice(0, end);
        this.buffer = this.buffer.slice(end + 2);
        const data = event.split('\n').find((line) => line.startsWith('data: '));
        if (event.includes('event: game') && data) return JSON.parse(data.slice(6));
      } else {
        const result = await this.reader.read();
        assert.equal(result.done, false, 'Game stream ended unexpectedly');
        this.buffer += this.decoder.decode(result.value, { stream: true });
      }
    }
  }

  async close() {
    await this.reader.cancel();
  }
}

class RoomEvents {
  private readonly reader: ReadableStreamDefaultReader<Uint8Array>;
  private readonly decoder = new TextDecoder();
  private buffer = '';

  constructor(response: Response) {
    assert.ok(response.body);
    this.reader = response.body.getReader();
  }

  async next(): Promise<string> {
    while (true) {
      const end = this.buffer.indexOf('\n\n');
      if (end < 0) {
        const result = await this.reader.read();
        assert.equal(result.done, false, 'Room stream ended unexpectedly');
        this.buffer += this.decoder.decode(result.value, { stream: true });
        continue;
      }
      const event = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end + 2);
      const name = event.split('\n').find((line) => line.startsWith('event: '));
      if (name) {
        assert.match(event, /data: \{\}/);
        return name.slice(7);
      }
    }
  }

  async close() { await this.reader.cancel(); }
}

test('room events synchronize mutations, reconnect, removal and deletion without exposing selections', { skip: !baseUrl }, async () => {
  const host = new Browser();
  const player = new Browser();
  const outsider = new Browser();
  const created = await host.request('/api/createRoom', 'POST', {
    name: 'Events', userName: 'host', maxPlayers: 4, categories: [{ label: 'Category' }],
  });
  assert.equal(created.status, 201);
  const room = (await created.json()).room as { id: string; code: string };
  const root = `/api/rooms/${room.id}`;
  let hostEvents: RoomEvents | undefined;
  let playerEvents: RoomEvents | undefined;
  try {
    assert.equal((await outsider.request(`${root}/room-events`)).status, 403);
    hostEvents = new RoomEvents(await host.request(`${root}/room-events`));
    assert.equal(await hostEvents.next(), 'room');
    assert.equal((await player.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'player' })).status, 200);
    assert.equal(await hostEvents.next(), 'room');
    playerEvents = new RoomEvents(await player.request(`${root}/room-events`));
    assert.equal(await playerEvents.next(), 'room');
    assert.equal((await host.request(root, 'PATCH', { name: 'Renamed' })).status, 200);
    assert.equal(await hostEvents.next(), 'room');
    assert.equal(await playerEvents.next(), 'room');
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'prepare' })).status, 200);
    assert.equal(await hostEvents.next(), 'room');
    assert.equal(await playerEvents.next(), 'room');
    const state = await (await player.request(root)).json();
    assert.equal((await player.request(`${root}/submissions`, 'PUT', {
      categoryId: state.categories[0].id, provider: 'itunes', providerTrackId: '102',
    })).status, 200);
    assert.equal(await hostEvents.next(), 'room');
    assert.equal(await playerEvents.next(), 'room');
    assert.equal(JSON.stringify(await (await host.request(root)).json()).includes('Player secret'), false);
    assert.equal((await player.request(`${root}/ready`, 'POST', { ready: true })).status, 200);
    assert.equal(await hostEvents.next(), 'room');
    assert.equal(await playerEvents.next(), 'room');
    await hostEvents.close();
    hostEvents = new RoomEvents(await host.request(`${root}/room-events`));
    assert.equal(await hostEvents.next(), 'room');
    assert.equal((await host.request(`${root}/participants/${state.current.id}`, 'DELETE')).status, 200);
    assert.equal(await hostEvents.next(), 'room');
    assert.equal(await playerEvents.next(), 'removed');
    assert.equal((await player.request(`${root}/room-events`)).status, 403);
    assert.equal((await host.request(root, 'DELETE')).status, 200);
    assert.equal(await hostEvents.next(), 'deleted');
  } finally {
    await hostEvents?.close();
    await playerEvents?.close();
    await host.request(root, 'DELETE');
  }
});

test('game stream reveals a round at its deadline without player activity', { skip: !baseUrl, timeout: 40000 }, async () => {
  const host = new Browser();
  const player = new Browser();
  const created = await host.request('/api/createRoom', 'POST', {
    name: 'Deadline', userName: 'host', maxPlayers: 2, timeLimit: 30, categories: [{ label: 'Category' }],
  });
  assert.equal(created.status, 201);
  const room = (await created.json()).room as { id: string; code: string };
  const root = `/api/rooms/${room.id}`;
  let events: GameEvents | undefined;
  try {
    assert.equal((await player.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'player' })).status, 200);
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'prepare' })).status, 200);
    const state = await (await host.request(root)).json();
    for (const browser of [host, player]) {
      assert.equal((await browser.request(`${root}/submissions`, 'PUT', {
        categoryId: state.categories[0].id, provider: 'itunes', providerTrackId: '101',
      })).status, 200);
      assert.equal((await browser.request(`${root}/ready`, 'POST', { ready: true })).status, 200);
    }
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'start' })).status, 200);
    events = new GameEvents(await player.request(`${root}/events`));
    const first = await events.next();
    assert.equal(first.phase, 'answering');
    const start = Date.now();
    const reveal = await events.next();
    assert.equal(reveal.phase, 'reveal');
    assert.ok(Date.now() - start >= 25000);
  } finally {
    await events?.close();
    await host.request(root, 'DELETE');
  }
});

test('anonymous room recovery, private preparation and launch', { skip: !baseUrl }, async () => {
  const host = new Browser();
  const player = new Browser();
  const outsider = new Browser();
  const createdIds: string[] = [];

  async function createRoom(name: string) {
    const response = await host.request('/api/createRoom', 'POST', {
      name, userName: 'host', maxPlayers: 4, categories: [{ label: 'First category' }, { label: 'Second category' }],
    });
    assert.equal(response.status, 201);
    const data = await response.json();
    createdIds.push(data.room.id);
    assert.equal(data.room.url, `/room/${data.room.code}`);
    assert.equal('clientId' in data, false);
    return data.room as { id: string; code: string; url: string };
  }

  try {
    const room = await createRoom('Integration test');
    let response = await host.request('/api/my-room');
    assert.equal((await response.json()).room.url, room.url);
    response = await host.request(`/game/${room.id}`);
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), room.url);
    assert.equal((await host.request(room.url)).status, 200);
    assert.equal((await host.request('/room/INVALID')).status, 404);

    const roomApi = `/api/rooms/${room.id}`;
    response = await host.request(roomApi);
    let state = await response.json();
    assert.equal(state.current.isHost, true);
    assert.equal('clientId' in state.participants[0], false);
    assert.equal('timeLimit' in state.room, false);
    const categoryIds: string[] = state.categories.map((category: { id: string }) => category.id);
    assert.equal(categoryIds.length, 2);

    response = await outsider.request(`${roomApi}/stage`, 'POST', { action: 'prepare' });
    assert.equal(response.status, 403);
    response = await outsider.request(roomApi, 'DELETE');
    assert.equal(response.status, 403);
    response = await host.request(`${roomApi}/stage`, 'POST', { action: 'prepare' }, { Origin: 'https://other.example' });
    assert.equal(response.status, 403);
    response = await host.request(`${roomApi}/stage`, 'POST', { action: 'prepare' });
    assert.equal(response.status, 409);

    response = await player.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'player' });
    assert.equal(response.status, 200);
    assert.equal('clientId' in await response.json(), false);
    response = await host.request(`${roomApi}/stage`, 'POST', { action: 'prepare' });
    assert.equal(response.status, 200);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'prepare' })).status, 409);
    assert.equal((await outsider.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'late' })).status, 409);
    assert.equal((await outsider.request(`${roomApi}/join`, 'POST', { userName: 'late' })).status, 409);
    assert.equal((await player.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'ignored' })).status, 200);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await outsider.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], provider: 'itunes', providerTrackId: '101',
    })).status, 403);
    assert.equal((await host.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: 'not-in-room', provider: 'itunes', providerTrackId: '101',
    })).status, 404);
    assert.equal((await outsider.request(`/api/media/search?roomId=${room.id}&q=test`)).status, 403);
    response = await host.request(`/api/media/search?roomId=${room.id}&q=test`);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).tracks[0].provider, 'itunes');
    assert.equal((await host.request(`/api/media/search?roomId=${room.id}&q=x`)).status, 400);
    response = await host.request(`/api/media/search?roomId=${room.id}&q=empty`);
    assert.deepEqual((await response.json()).tracks, []);
    assert.equal((await host.request(`/api/media/search?roomId=${room.id}&q=limit`)).status, 429);
    assert.equal((await host.request(`/api/media/search?roomId=${room.id}&q=invalid`)).status, 502);
    assert.equal((await host.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], provider: 'itunes', providerTrackId: '999',
    })).status, 404);
    response = await host.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], provider: 'itunes', providerTrackId: '101', previewSeconds: 10,
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'Preview duration must be 30 seconds');

    for (const categoryId of categoryIds) {
      assert.equal((await host.request(`${roomApi}/submissions`, 'PUT', {
        categoryId, provider: 'itunes', providerTrackId: '101',
      })).status, 200);
      assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
        categoryId, provider: 'itunes', providerTrackId: '102', previewSeconds: 30,
      })).status, 200);
    }
    response = await host.request(roomApi);
    state = await response.json();
    assert.equal(state.submissions.length, 2);
    assert.equal(state.submissions[0].previewSeconds, 30);
    assert.equal(JSON.stringify(state).includes('Player secret'), false);
    response = await player.request(roomApi);
    state = await response.json();
    assert.equal(state.submissions.length, 2);
    assert.equal(state.submissions[0].previewSeconds, 30);
    assert.equal(JSON.stringify(state).includes('Host secret'), false);
    response = await outsider.request(roomApi);
    assert.deepEqual((await response.json()).submissions, []);
    assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], provider: 'itunes', providerTrackId: '103',
    })).status, 200);
    assert.equal((await outsider.request(`${roomApi}/ready`, 'POST', { ready: true })).status, 403);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await host.request(`${roomApi}/ready`, 'POST', { ready: true })).status, 200);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await player.request(`${roomApi}/ready`, 'POST', { ready: true })).status, 200);
    response = await host.request(roomApi);
    state = await response.json();
    assert.ok(state.participants.every((participant: { isReady: boolean }) => participant.isReady));
    assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], provider: 'itunes', providerTrackId: '102',
    })).status, 200);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await player.request(`${roomApi}/ready`, 'POST', { ready: true })).status, 200);
    const roomEvents = new RoomEvents(await host.request(`${roomApi}/room-events`));
    assert.equal(await roomEvents.next(), 'room');
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 200);
    assert.equal(await roomEvents.next(), 'room');
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], provider: 'itunes', providerTrackId: '101',
    })).status, 409);
    response = await player.request(roomApi);
    state = await response.json();
    assert.equal(state.room.status, 'PLAYING');
    assert.deepEqual(state.submissions, []);

    const gameApi = `${roomApi}/game`;
    assert.equal((await outsider.request(gameApi)).status, 403);
    assert.equal((await outsider.request(`${roomApi}/events`)).status, 403);
    assert.equal((await outsider.request(`${roomApi}/leaderboard`)).status, 403);
    assert.equal((await player.request(`/api/media/preview?roomId=${room.id}`)).status, 403);
    assert.equal((await host.request(`/api/media/preview?roomId=${room.id}`)).status, 400);
    const preview = await host.request(`/api/media/preview?roomId=${room.id}&round=1`);
    assert.equal(preview.status, 200);
    const playback = await preview.json();
    assert.equal(playback.previewUrl, 'https://example.com/preview.m4a');
    assert.equal(playback.durationSeconds, 30);
    assert.ok(playback.roundRemainingMs > 0);
    assert.ok(playback.initialRemainingMs <= playback.durationSeconds * 1000);
    assert.equal('title' in playback, false);
    const eventsResponse = await player.request(`${roomApi}/events`);
    assert.equal(eventsResponse.status, 200);
    assert.match(eventsResponse.headers.get('content-type') ?? '', /text\/event-stream/);
    const events = new GameEvents(eventsResponse);
    const firstEvent = await events.next();
    assert.equal(firstEvent.phase, 'answering');
    assert.equal('solution' in firstEvent, false);
    for (let turn = 1; turn <= 4; turn++) {
      const views = [await (await host.request(gameApi)).json(), await (await player.request(gameApi)).json()];
      assert.equal(views[0].round, turn);
      assert.equal(views[0].total, 4);
      assert.equal(views[0].phase, 'answering');
      assert.equal(JSON.stringify(views).includes('solution'), false);
      const [owner, guesser] = views[0].isOwner ? [host, player] : [player, host];
      const ownerView = views[0].isOwner ? views[0] : views[1];
      assert.ok(ownerView.ownTrack.title && ownerView.ownTrack.artist && ownerView.ownTrack.categoryId);
      assert.equal((views[0].isOwner ? views[1] : views[0]).ownTrack, null);
      assert.equal((await owner.request(`${roomApi}/answer`, 'POST', { title: 'x' })).status, 403);
      assert.equal((await player.request(`${roomApi}/next`, 'POST', {})).status, 403);
      assert.equal((await host.request(`${roomApi}/next`, 'POST', {})).status, 409);
      const guesserView = await (await guesser.request(gameApi)).json();
      assert.deepEqual(guesserView.categories.map((c: { id: string }) => c.id).sort(), [...categoryIds].sort());
      assert.equal(guesserView.answered, false);
      assert.equal((await guesser.request(`${roomApi}/answer`, 'POST', { categoryId: 'not-in-room' })).status, 400);
      assert.equal((await guesser.request(`${roomApi}/answer`, 'POST', { ownerId: guesserView.myId })).status, 400);
      assert.equal((await guesser.request(`${roomApi}/answer`, 'POST', { title: 'first', categoryId: categoryIds[1] })).status, 200);
      const answer = { title: 'wrong', artist: 'wrong', categoryId: categoryIds[0], ownerId: null };
      assert.equal((await guesser.request(`${roomApi}/answer`, 'POST', answer)).status, 200);
      const saved = await (await guesser.request(gameApi)).json();
      assert.equal(saved.phase, 'answering');
      assert.equal(saved.myAnswer.title, 'wrong');
      assert.equal((await player.request(`${roomApi}/close`, 'POST', {})).status, 403);
      assert.equal((await host.request(`${roomApi}/close`, 'POST', {})).status, 200);
      if (turn === 1) {
        let event = await events.next();
        while (event.phase !== 'reveal') event = await events.next();
        assert.ok(event.solution);
      }
      assert.equal((await guesser.request(`${roomApi}/answer`, 'POST', answer)).status, 409);
      const reveal = await (await host.request(gameApi)).json();
      assert.equal(reveal.phase, 'reveal');
      assert.equal(reveal.results.length, 1);
      assert.ok(reveal.results[0].points <= 4);
      assert.equal((await host.request(`${roomApi}/leaderboard`)).status, 409);
      assert.equal((await host.request(`${roomApi}/next`, 'POST', {})).status, 200);
      assert.equal(await roomEvents.next(), 'room');
      if (turn === 1) {
        assert.equal((await host.request(`/api/media/preview?roomId=${room.id}&round=1`)).status, 409);
      }
    }
    await events.close();
    await roomEvents.close();
    assert.equal((await host.request(`${roomApi}/next`, 'POST', {})).status, 409);
    response = await player.request(`${roomApi}/leaderboard`);
    assert.equal(response.status, 200);
    const board = await response.json();
    assert.equal(board.scores.length, 2);
    assert.ok(board.scores[0].points >= board.scores[1].points);
    assert.equal((await outsider.request(`${roomApi}/report`)).status, 403);
    const report = await (await player.request(`${roomApi}/report`)).json();
    assert.deepEqual([...report.participants].sort(), ['host', 'player']);
    assert.equal(report.tracks.length, 4);
    for (const track of report.tracks) {
      assert.equal(track.answers.length, 1);
      assert.notEqual(track.answers[0].player, track.owner);
      assert.equal(track.answers[0].answered, true);
      assert.equal(track.answers[0].title, 'wrong');
      assert.equal(track.answers[0].correct.title, false);
    }

    const lastRoom = await createRoom('Last room');
    const lastApi = `/api/rooms/${lastRoom.id}`;
    assert.equal((await player.request('/api/joinRoom', 'POST', { roomCode: lastRoom.code, userName: 'player' })).status, 200);
    const [prepare, lateJoin] = await Promise.all([
      host.request(`${lastApi}/stage`, 'POST', { action: 'prepare' }),
      outsider.request('/api/joinRoom', 'POST', { roomCode: lastRoom.code, userName: 'late' }),
    ]);
    assert.equal(prepare.status, 200);
    assert.ok([200, 409].includes(lateJoin.status), `Unexpected concurrent join status: ${lateJoin.status}`);
    response = await host.request(lastApi);
    state = await response.json();
    assert.equal(state.room.status, 'SUBMISSION');
    assert.equal(state.participants.length, lateJoin.status === 200 ? 3 : 2);
    const others: { id: string; isHost: boolean }[] = state.participants.filter((participant: { isHost: boolean }) => !participant.isHost);
    assert.equal((await player.request(`${lastApi}/participants/${others[0].id}`, 'DELETE')).status, 403);
    for (const participant of others) {
      assert.equal((await host.request(`${lastApi}/participants/${participant.id}`, 'DELETE')).status, 200);
    }
    assert.equal((await host.request(`${lastApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await host.request(`/api/rooms/${lastRoom.id}`, 'DELETE')).status, 200);
    response = await host.request('/api/my-room');
    assert.equal((await response.json()).room, null);
  } finally {
    for (const id of createdIds) await host.request(`/api/rooms/${id}`, 'DELETE');
  }
});

test('host can resolve a preview after the first playback window but not after reveal', { skip: !baseUrl }, async () => {
  const host = new Browser();
  const player = new Browser();
  const created = await host.request('/api/createRoom', 'POST', {
    name: 'Replay test', userName: 'host', maxPlayers: 4, timeLimit: 60, categories: [{ label: 'Replay' }],
  });
  assert.equal(created.status, 201);
  const room = (await created.json()).room as { id: string; code: string };
  const root = `/api/rooms/${room.id}`;
  try {
    assert.equal((await player.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'player' })).status, 200);
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'prepare' })).status, 200);
    const state = await (await host.request(root)).json();
    const categoryId = state.categories[0].id;
    for (const browser of [host, player]) {
      assert.equal((await browser.request(`${root}/submissions`, 'PUT', {
        categoryId, provider: 'itunes', providerTrackId: '104',
      })).status, 200);
      assert.equal((await browser.request(`${root}/ready`, 'POST', { ready: true })).status, 200);
    }
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'start' })).status, 200);
    await new Promise((resolve) => setTimeout(resolve, 30500));
    const path = `/api/media/preview?roomId=${room.id}&round=1`;
    const preview = await host.request(path);
    assert.equal(preview.status, 200);
    const data = await preview.json();
    assert.equal(data.durationSeconds, 30);
    assert.equal(data.initialRemainingMs, 0);
    assert.ok(data.roundRemainingMs > 0 && data.roundRemainingMs < 30000);
    assert.equal((await player.request(path)).status, 403);

    const stateDuringRound = await (await host.request(`${root}/game`)).json();
    const guesser = stateDuringRound.isOwner ? player : host;
    const pending = host.request(path);
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal((await guesser.request(`${root}/answer`, 'POST', { title: 'answer' })).status, 200);
    assert.equal((await host.request(`${root}/close`, 'POST', {})).status, 200);
    assert.equal((await pending).status, 409);
    assert.equal((await host.request(path)).status, 409);
    assert.equal((await host.request(`${root}/next`, 'POST', {})).status, 200);
    assert.equal((await host.request(path)).status, 409);
    assert.equal((await host.request(`/api/media/preview?roomId=${room.id}&round=2`)).status, 200);
  } finally {
    await host.request(root, 'DELETE');
  }
});

test('older selections use the fixed preview duration', { skip: !baseUrl || !testDbFile }, async () => {
  assert.ok(testDbFile);
  const host = new Browser();
  const player = new Browser();
  const created = await host.request('/api/createRoom', 'POST', {
    name: 'Legacy preview test', userName: 'host', maxPlayers: 4, categories: [{ label: 'Legacy' }],
  });
  assert.equal(created.status, 201);
  const room = (await created.json()).room as { id: string; code: string };
  const root = `/api/rooms/${room.id}`;
  const client = createClient({ url: testDbFile });
  try {
    assert.equal((await player.request('/api/joinRoom', 'POST', { roomCode: room.code, userName: 'player' })).status, 200);
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'prepare' })).status, 200);
    const state = await (await host.request(root)).json();
    for (const browser of [host, player]) {
      assert.equal((await browser.request(`${root}/submissions`, 'PUT', {
        categoryId: state.categories[0].id, provider: 'itunes', providerTrackId: '101',
      })).status, 200);
      assert.equal((await browser.request(`${root}/ready`, 'POST', { ready: true })).status, 200);
    }
    await client.execute({
      sql: 'UPDATE track_submissions SET preview_seconds = 10 WHERE participant_id IN (SELECT id FROM room_participants WHERE room_id = ?)',
      args: [room.id],
    });
    const legacy = await (await host.request(root)).json();
    assert.equal(legacy.submissions[0].previewSeconds, 30);
    assert.equal((await host.request(`${root}/stage`, 'POST', { action: 'start' })).status, 200);
    const preview = await host.request(`/api/media/preview?roomId=${room.id}&round=1`);
    assert.equal(preview.status, 200);
    assert.equal((await preview.json()).durationSeconds, 30);
  } finally {
    client.close();
    await host.request(root, 'DELETE');
  }
});

test('kids rooms only offer and accept all-ages categories', { skip: !baseUrl }, async () => {
  const host = new Browser();
  const adultSlug = 'une-bonne-musique-pour-le-sexe';
  const catalog = async (mode: string) =>
    (await (await host.request(`/api/categories?mode=${mode}`)).json()).categories as { slug: string; label: string }[];
  assert.ok((await catalog('adult')).some((category) => category.slug === adultSlug));
  const kids = await catalog('kids');
  assert.equal(kids.some((category) => category.slug === adultSlug), false);
  assert.ok(kids.length > 0);
  assert.equal((await host.request('/api/categories?mode=teen')).status, 400);

  const adultLabel = (await catalog('adult')).find((category) => category.slug === adultSlug)!.label;
  const create = (mode: string, labels: string[]) => host.request('/api/createRoom', 'POST', {
    name: 'Mode test', userName: 'host', maxPlayers: 4, mode, categories: labels.map((label) => ({ label })),
  });
  assert.equal((await create('kids', [adultLabel])).status, 400);
  assert.equal((await create('kids', [` ${adultLabel.toUpperCase()} `])).status, 400);
  assert.equal((await create('teen', [kids[0].label])).status, 400);
  const adultRoom = await create('adult', ['Ma catégorie perso', adultLabel]);
  assert.equal(adultRoom.status, 201);
  const adultId = (await adultRoom.json()).room.id;
  const adultState = await (await host.request(`/api/rooms/${adultId}`)).json();
  assert.deepEqual(adultState.categories.map((category: { slug: string }) => category.slug).sort(), ['ma-categorie-perso', adultSlug]);
  assert.equal((await catalog('adult')).some((category) => category.slug === 'ma-categorie-perso'), false);
  const kidsRoom = await create('kids', [kids[0].label]);
  assert.equal(kidsRoom.status, 201);
  const kidsId = (await kidsRoom.json()).room.id;
  assert.equal((await (await host.request(`/api/rooms/${kidsId}`)).json()).room.mode, 'kids');
  for (const id of [adultId, kidsId]) await host.request(`/api/rooms/${id}`, 'DELETE');
});
