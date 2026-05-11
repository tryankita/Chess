class Multiplayer {
  constructor() {
    this.peer = null;
    this.connection = null;
    this.roomCode = null;
    this.isHost = false;
    this.myColor = null;
    this.onConnected = null;
    this.onMoveReceived = null;
    this.onPromotionReceived = null;
    this.onNewGameReceived = null;
    this.onResignReceived = null;
    this.onDisconnected = null;
    this.onError = null;
  }

  generateCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  createRoom() {
    return new Promise((resolve, reject) => {
      this.roomCode = this.generateCode();
      this.isHost = true;
      this.myColor = 'w';
      const peerId = 'ancient-chess-' + this.roomCode;

      this.peer = new Peer(peerId);

      this.peer.on('open', () => {
        resolve(this.roomCode);
      });

      this.peer.on('connection', (conn) => {
        this.connection = conn;
        this.setupConnection();
      });

      this.peer.on('error', (err) => {
        if (err.type === 'unavailable-id') {
          this.roomCode = this.generateCode();
          this.peer.destroy();
          this.createRoom().then(resolve).catch(reject);
        } else {
          reject(err);
        }
      });
    });
  }

  joinRoom(code) {
    return new Promise((resolve, reject) => {
      this.roomCode = code;
      this.isHost = false;
      this.myColor = 'b';

      this.peer = new Peer();

      this.peer.on('open', () => {
        const hostId = 'ancient-chess-' + code;
        this.connection = this.peer.connect(hostId, { reliable: true });

        this.connection.on('open', () => {
          this.setupConnection();
          resolve();
        });

        this.connection.on('error', (err) => {
          reject(err);
        });

        setTimeout(() => {
          if (!this.connection || !this.connection.open) {
            reject(new Error('Connection timed out. Check the room code.'));
          }
        }, 10000);
      });

      this.peer.on('error', (err) => {
        reject(err);
      });
    });
  }

  setupConnection() {
    this.connection.on('data', (data) => {
      switch (data.type) {
        case 'move':
          if (this.onMoveReceived) this.onMoveReceived(data.from, data.to);
          break;
        case 'promotion':
          if (this.onPromotionReceived) this.onPromotionReceived(data.pieceType);
          break;
        case 'new-game':
          if (this.onNewGameReceived) this.onNewGameReceived();
          break;
        case 'resign':
          if (this.onResignReceived) this.onResignReceived();
          break;
      }
    });

    this.connection.on('close', () => {
      if (this.onDisconnected) this.onDisconnected();
    });

    if (this.onConnected) this.onConnected();
  }

  sendMove(from, to) {
    if (this.connection && this.connection.open) {
      this.connection.send({ type: 'move', from, to });
    }
  }

  sendPromotion(pieceType) {
    if (this.connection && this.connection.open) {
      this.connection.send({ type: 'promotion', pieceType });
    }
  }

  sendNewGame() {
    if (this.connection && this.connection.open) {
      this.connection.send({ type: 'new-game' });
    }
  }

  sendResign() {
    if (this.connection && this.connection.open) {
      this.connection.send({ type: 'resign' });
    }
  }

  disconnect() {
    if (this.connection) this.connection.close();
    if (this.peer) this.peer.destroy();
    this.peer = null;
    this.connection = null;
    this.roomCode = null;
  }
}