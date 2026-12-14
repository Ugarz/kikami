import assert from 'node:assert/strict';
import test from 'node:test';

const baseUrl = process.env.TEST_BASE_URL;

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

test('anonymous room recovery, private preparation and launch', { skip: !baseUrl }, async () => {
  const host = new Browser();
  const player = new Browser();
  const outsider = new Browser();
  const createdIds: string[] = [];

  async function createRoom(name: string) {
    const response = await host.request('/api/createRoom', 'POST', {
      name, userName: 'host', maxPlayers: 4, categories: ['First category', 'Second category'],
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
      categoryId: categoryIds[0], title: 'Forbidden', artist: 'Forbidden',
    })).status, 403);
    assert.equal((await host.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: 'not-in-room', title: 'Title', artist: 'Artist',
    })).status, 404);

    for (const categoryId of categoryIds) {
      assert.equal((await host.request(`${roomApi}/submissions`, 'PUT', {
        categoryId, title: 'Host secret', artist: 'Host artist',
      })).status, 200);
      assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
        categoryId, title: 'Player secret', artist: 'Player artist',
      })).status, 200);
    }
    response = await host.request(roomApi);
    state = await response.json();
    assert.equal(state.submissions.length, 2);
    assert.equal(JSON.stringify(state).includes('Player secret'), false);
    response = await player.request(roomApi);
    state = await response.json();
    assert.equal(state.submissions.length, 2);
    assert.equal(JSON.stringify(state).includes('Host secret'), false);
    response = await outsider.request(roomApi);
    assert.deepEqual((await response.json()).submissions, []);
    assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], title: 'Changed', artist: 'Artist',
    })).status, 200);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 200);
    assert.equal((await host.request(`${roomApi}/stage`, 'POST', { action: 'start' })).status, 409);
    assert.equal((await player.request(`${roomApi}/submissions`, 'PUT', {
      categoryId: categoryIds[0], title: 'Too late', artist: 'Artist',
    })).status, 409);
    response = await player.request(roomApi);
    state = await response.json();
    assert.equal(state.room.status, 'PLAYING');
    assert.deepEqual(state.submissions, []);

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
