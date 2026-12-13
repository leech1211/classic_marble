import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { GameRoom } from './GameRoom';

const port = Number(process.env.PORT ?? 2567);

const gameServer = new Server({ transport: new WebSocketTransport() });
gameServer.define('game', GameRoom);

gameServer.listen(port).then(() => {
  console.log(`클래식마블 서버: ws://localhost:${port}`);
});
