class ChessApp {
  constructor() {
    this.game = new ChessGame();
    this.board = new ChessBoard(document.getElementById('board-container'), this.game);
    this.multiplayer = null;
    this.mode = null;

    this.turnIndicator = document.getElementById('turn-indicator');
    this.turnText = document.getElementById('turn-text');
    this.capturedWhite = document.getElementById('captured-white');
    this.capturedBlack = document.getElementById('captured-black');
    this.settingsPanel = document.getElementById('settings-panel');
    this.settingsOverlay = document.getElementById('settings-overlay');
    this.promotionModal = document.getElementById('promotion-modal');
    this.promotionOverlay = document.getElementById('promotion-overlay');
    this.gameOverOverlay = document.getElementById('game-over-overlay');
    this.gameOverMessage = document.getElementById('game-over-message');
    this.lobbyOverlay = document.getElementById('lobby-overlay');
    this.connectionStatus = document.getElementById('connection-status');
    this.disconnectOverlay = document.getElementById('disconnect-overlay');

    this.board.onMove = (moveResult) => this.handleMove(moveResult);
    this.board.onPromotionNeeded = (data) => this.showPromotionModal(data);
    this.board.onGameOver = (result) => this.showGameOver(result);

    this.bindEvents();
    this.bindLobbyEvents();
    this.updateUI();
    this.initSettingsState();
    this.showLobby();
  }

  bindEvents() {
    document.getElementById('btn-new-game').addEventListener('click', () => this.newGame());
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-resign').addEventListener('click', () => this.resign());
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-close-settings').addEventListener('click', () => this.closeSettings());
    this.settingsOverlay.addEventListener('click', () => this.closeSettings());
    document.getElementById('btn-play-again').addEventListener('click', () => this.newGame());
    document.getElementById('btn-return-home').addEventListener('click', () => {
      this.closeSettings();
      this.returnToLobby();
    });

    const pieceSetOptions = document.querySelectorAll('.piece-set-option');
    pieceSetOptions.forEach(option => {
      option.addEventListener('click', () => {
        pieceSetOptions.forEach(o => o.classList.remove('active'));
        option.classList.add('active');
        const setName = option.dataset.set;
        this.board.setPieceSet(setName);
        this.updateCapturedPieces();
        this.updatePromotionPreviews();
      });
    });
  }

  bindLobbyEvents() {
    document.getElementById('btn-local').addEventListener('click', () => this.startLocal());
    document.getElementById('btn-online').addEventListener('click', () => this.showOnlineOptions());

    document.getElementById('btn-back-create').addEventListener('click', () => this.showLobbyMain());
    document.getElementById('btn-back-join').addEventListener('click', () => this.showLobbyMain());
    document.getElementById('btn-copy-code').addEventListener('click', () => this.copyRoomCode());
    document.getElementById('btn-join-confirm').addEventListener('click', () => this.joinRoom());
    document.getElementById('btn-return-lobby').addEventListener('click', () => this.returnToLobby());

    const codeDigits = document.querySelectorAll('.code-digit');
    codeDigits.forEach((input, index) => {
      input.addEventListener('input', (e) => {
        const val = e.target.value.replace(/\D/g, '');
        e.target.value = val;
        if (val && index < 3) {
          codeDigits[index + 1].focus();
        }
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !e.target.value && index > 0) {
          codeDigits[index - 1].focus();
        }
      });
    });
  }

  showLobby() {
    this.lobbyOverlay.classList.add('visible');
    this.showLobbyMain();
  }

  showLobbyMain() {
    document.querySelector('.lobby-content').style.display = '';
    document.getElementById('room-create-screen').style.display = 'none';
    document.getElementById('room-join-screen').style.display = 'none';
    if (this.multiplayer) {
      this.multiplayer.disconnect();
      this.multiplayer = null;
    }
  }

  hideLobby() {
    this.lobbyOverlay.classList.remove('visible');
  }

  startLocal() {
    this.mode = 'local';
    this.board.clearLockedPerspective();
    this.newGame();
    this.hideLobby();
    this.updateControlsForMode();
  }

  showOnlineOptions() {
    document.querySelector('.lobby-content').style.display = 'none';
    document.getElementById('room-create-screen').style.display = 'none';
    document.getElementById('room-join-screen').style.display = 'none';

    const optionsHtml = document.querySelector('.lobby-content');
    optionsHtml.style.display = 'none';

    const createScreen = document.getElementById('room-create-screen');
    const joinScreen = document.getElementById('room-join-screen');

    const tempDiv = document.createElement('div');
    tempDiv.className = 'lobby-content';
    tempDiv.innerHTML = `
      <h1 class="lobby-title">Play Online</h1>
      <p class="lobby-subtitle">Create or join a room</p>
      <div class="lobby-buttons">
        <button class="btn lobby-btn glass-btn" id="btn-create-room">Create Room</button>
        <button class="btn lobby-btn glass-btn" id="btn-join-room">Join Room</button>
        <button class="btn lobby-btn glass-btn room-back-btn" id="btn-back-lobby">Back</button>
      </div>
    `;

    const existingTemp = this.lobbyOverlay.querySelector('.lobby-content-temp');
    if (existingTemp) existingTemp.remove();

    tempDiv.classList.add('lobby-content-temp');
    this.lobbyOverlay.insertBefore(tempDiv, this.lobbyOverlay.firstChild);

    document.getElementById('btn-create-room').addEventListener('click', () => this.createRoom());
    document.getElementById('btn-join-room').addEventListener('click', () => this.showJoinScreen());
    document.getElementById('btn-back-lobby').addEventListener('click', () => {
      tempDiv.remove();
      this.showLobbyMain();
    });
  }

  async createRoom() {
    const tempContent = this.lobbyOverlay.querySelector('.lobby-content-temp');
    if (tempContent) tempContent.style.display = 'none';
    document.querySelector('.lobby-content').style.display = 'none';

    const createScreen = document.getElementById('room-create-screen');
    createScreen.style.display = 'flex';
    document.getElementById('create-status').textContent = 'Creating room...';

    this.multiplayer = new Multiplayer();

    this.multiplayer.onConnected = () => {
      document.getElementById('create-status').textContent = 'Opponent connected!';
      setTimeout(() => {
        this.startOnlineGame();
      }, 600);
    };

    try {
      const code = await this.multiplayer.createRoom();
      const display = document.getElementById('room-code-display');
      display.innerHTML = '';
      for (const digit of code) {
        const span = document.createElement('span');
        span.className = 'code-digit-display';
        span.textContent = digit;
        display.appendChild(span);
      
      }
      document.getElementById('create-status').textContent = 'Waiting for opponent...';
    } catch (err) {
      document.getElementById('create-status').textContent = 'Error: ' + err.message;
    }
  }

  showJoinScreen() {
    const tempContent = this.lobbyOverlay.querySelector('.lobby-content-temp');
    if (tempContent) tempContent.style.displaay = 'none';
    document.querySelector('.lobby-content').style.display = 'none';

    document.getElementById('room-join-screen').style.display = 'flex';
    document.getElementById('join-status').textContent = '';

    const codeDigits = document.querySelectorAll('.code-digit');
    codeDigits.forEach(input => { input.value = ''; });
    codeDigits[0].focus();
  }

  async joinRoom() {
    const codeDigits = document.querySelectorAll('.code-digit');
    const code = Array.from(codeDigits).map(i => i.value).join('');

    if (code.length !== 4) {
      document.getElementById('join-status').textContent = 'Enter all 4 digits';
      return;
    }

    document.getElementById('join-status').textContent = 'Connecting...';

    this.multiplayer = new Multiplayer();
    try {
      await this.multiplayer.joinRoom(code);
      document.getElementById('join-status').textContent = 'Connected!';
      setTimeout(() => {
        this.startOnlineGame();
      }, 400);
    } catch (err) {
      document.getElementById('join-status').textContent = err.message || 'Could not connect';
      this.multiplayer.disconnect();
      this.multiplayer = null;
    }
  }

  startOnlineGame() {
    this.mode = 'online';
    this.board.resetBoard();

    this.board.setLockedPerspective(this.multiplayer.myColor);

    this.multiplayer.onMoveReceived = (from, to) => {
      const result = this.board.applyRemoteMove(from, to);
      if (result && result.needsPromotion) return;
      this.updateUI();
    };

    this.multiplayer.onPromotionReceived = (pieceType) => {
      this.board.applyRemotePromotion(pieceType);
      this.updateUI();
    };

    this.multiplayer.onNewGameReceived = () => {
      this.board.resetBoard();
      this.board.setLockedPerspective(this.multiplayer.myColor);
      this.gameOverOverlay.classList.remove('visible');
      this.updateUI();
    };

    this.multiplayer.onResignReceived = () => {
      const winner = this.multiplayer.myColor === 'w' ? 'White' : 'Black';
      this.game.gameOver = true;
      this.game.gameResult = {
        type: 'resign',
        winner: this.multiplayer.myColor,
        message: winner + ' wins — opponent resigned'
      };
      this.showGameOver(this.game.gameResult);
    };

    this.multiplayer.onDisconnected = () => {
      this.disconnectOverlay.classList.add('visible');
    };

    this.connectionStatus.textContent = 'Connected';
    this.connectionStatus.className = 'connection-status connected';

    this.hideLobby();
    this.updateControlsForMode();
    this.updateUI();
  }

  handleMove(moveResult) {
    if (this.mode === 'online' && this.multiplayer) {
      this.multiplayer.sendMove(moveResult.from, moveResult.to);
    }
    this.updateUI();
  }

  updateControlsForMode() {
    const undoBtn = document.getElementById('btn-undo');
    const resignBtn = document.getElementById('btn-resign');
    const newGameBtn = document.getElementById('btn-new-game');

    if (this.mode === 'online') {
      undoBtn.style.display = 'none';
      resignBtn.style.display = '';
      this.connectionStatus.style.display = '';
    } else {
      undoBtn.style.displaay = '';
      resignBtn.style.display = 'none';
      this.connectionStatus.style.display = 'none';
    }
  }

  resign() {
    if (this.mode !== 'online' || !this.multiplayer) return;
    this.multiplayer.sendResign();
    const loser = this.multiplayer.myColor === 'w' ? 'White' : 'Black';
    const winner = this.multiplayer.myColor === 'w' ? 'Black' : 'White';
    this.game.gameOver = true;
    this.game.gameResult = {
      type: 'resign',
      winner: this.multiplayer.myColor === 'w' ? 'b' : 'w',
      message: winner + ' wins — ' + loser + ' resigned'
    };
    this.showGameOver(this.game.gameResult);
  }
  returnToLobby() {
    this.disconnectOverlay.classList.remove('visible');
    this.gameOverOverlay.classList.remove('visible');
    if (this.multiplayer) {
      this.multiplayer.disconnect();
      this.multiplayer = null;
    
    }
    this.board.clearLockedPerspective();
    this.board.resetBoard();
    this.connectionStatus.style.display = 'none';
    this.updateUI();
    this.showLobby();
  }

  copyRoomCode() {
    if (this.multiplayer && this.multiplayer.roomCode) {
      navigator.clipboard.writeText(this.multiplayer.roomCode).then(() => {
        const btn = document.getElementById('btn-copy-code');
        btn.textContent = 'Copied!';
        setTimeout(() => { btn.textContent = 'Copy Code'; }, 1500);
      });
    }
  }

  initSettingsState() {
    const currentSet = this.board.pieceSet;
    const activeOption = document.querySelector(`.piece-set-option[data-set="${currentSet}"]`);
    if (activeOption) {
      document.querySelectorAll('.piece-set-option').forEach(o => o.classList.remove('active'));
      activeOption.classList.add('active');
    }
    this.updatePieceSetPreviews();
  }

  updatePieceSetPreviews() {
    document.querySelectorAll('.piece-set-option').forEach(option => {
      const setName = option.dataset.set;
      const previewContainer = option.querySelector('.piece-preview');
      if (previewContainer) {
        previewContainer.innerHTML = '';
        const previewPieces = ['wN', 'wQ', 'bN', 'bQ'];
        previewPieces.forEach(p => {
          const img = document.createElement('img');
          img.src = `assets/pieces/${setName}/${p}.svg`;
          img.alt = p;
          previewContainer.appendChild(img);
        });
      }
    });
  }

  updateUI() {
    const isWhiteTurn = this.game.currentTurn === 'w';
    this.turnText.textContent = isWhiteTurn ? 'White to move' : 'Black to move';
    this.turnIndicator.className = 'turn-indicator ' + (isWhiteTurn ? 'white-turn' : 'black-turn');

    if (this.mode === 'online' && this.multiplayer) {
      const isMyTurn = this.game.currentTurn === this.multiplayer.myColor;
      this.turnText.textContent = isMyTurn ? 'Your turn' : "Opponent's turn";
    }

    this.updateCapturedPieces();
  }

  updateCapturedPieces() {
    this.capturedWhite.innerHTML = '';
    this.capturedBlack.innerHTML = '';

    const pieceOrder = { Q: 0, R: 1, B: 2, N: 3, P: 4 };

    const sortedWhiteCaptured = [...this.game.capturedPieces.w].sort(
      (a, b) => pieceOrder[a.type] - pieceOrder[b.type]
    );
    const sortedBlackCaptured = [...this.game.capturedPieces.b].sort(
      (a, b) => pieceOrder[a.type] - pieceOrder[b.type]
    );

    sortedWhiteCaptured.forEach(piece => {
      const img = document.createElement('img');
      img.src = `assets/pieces/${this.board.pieceSet}/${piece.color}${piece.type}.svg`;
      img.alt = `${piece.color}${piece.type}`;
      img.className = 'captured-piece';
      this.capturedWhite.appendChild(img);
    });

    sortedBlackCaptured.forEach(piece => {
      const img = document.createElement('img');
      img.src = `assets/pieces/${this.board.pieceSet}/${piece.color}${piece.type}.svg`;
      img.alt = `${piece.color}${piece.type}`;
      img.className = 'captured-piece';
      this.capturedBlack.appendChild(img);
    });
  }

  showPromotionModal(data) {
    const promotionPieces = document.getElementById('promotion-pieces');
    promotionPieces.innerHTML = '';

    const types = ['Q', 'R', 'B', 'N'];
    types.forEach(type => {
      const btn = document.createElement('button');
      btn.className = 'promotion-choice';
      const img = document.createElement('img');
      img.src = `assets/pieces/${this.board.pieceSet}/${data.color}${type}.svg`;
      img.alt = type;
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        this.hidePromotionModal();
        this.board.finishPromotion(type);

        if (this.mode === 'online' && this.multiplayer) {
          this.multiplayer.sendPromotion(type);
        }

        this.updateUI();
      });
      promotionPieces.appendChild(btn);
    });

    this.promotionModal.classList.add('visible');
    this.promotionOverlay.classList.add('visible');
  }

  hidePromotionModal() {
    this.promotionModal.classList.remove('visible');
    this.promotionOverlay.classList.remove('visible');
  }

  updatePromotionPreviews() {
    if (this.promotionModal.classList.contains('visible') && this.game.promotionPending) {
      this.showPromotionModal(this.game.promotionPending);
    }
  }

  showGameOver(result) {
    this.gameOverMessage.textContent = result.message;
    this.gameOverOverlay.classList.add('visible');
  }

  newGame() {
    this.board.resetBoard();

    if (this.mode === 'online' && this.multiplayer) {
      this.board.setLockedPerspective(this.multiplayer.myColor);
      this.multiplayer.sendNewGame();
    }

    this.gameOverOverlay.classList.remove('visible');
    this.hidePromotionModal();
    this.updateUI();
  }

  undo() {
    if (this.mode === 'online') return;
    if (this.board.undoMove()) {
      this.gameOverOverlay.classList.remove('visible');
      this.hidePromotionModal();
      this.updateUI();
    }
  }

  openSettings() {
    this.updatePieceSetPreviews();
    this.settingsPanel.classList.add('visible');
    this.settingsOverlay.classList.add('visible');
  }

  closeSettings() {
    this.settingsPanel.classList.remove('visible');
    this.settingsOverlay.classList.remove('visible');
  
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new ChessApp();
});