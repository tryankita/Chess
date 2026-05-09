class ChessApp {
  constructor() {
    this.game = new ChessGame();
    this.board = new ChessBoard(document.getElementById('board-container'), this.game);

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

    this.board.onMove = () => this.updateUI();
    this.board.onPromotionNeeded = (data) => this.showPromotionModal(data);
    this.board.onGameOver = (result) => this.showGameOver(result);

    this.bindEvents();
    this.updateUI();
    this.initSettingsState();
  }

  bindEvents() {
    document.getElementById('btn-new-game').addEventListener('click', () => this.newGame());
    document.getElementById('btn-undo').addEventListener('click', () => this.undo());
    document.getElementById('btn-settings').addEventListener('click', () => this.openSettings());
    document.getElementById('btn-close-settings').addEventListener('click', () => this.closeSettings());
    this.settingsOverlay.addEventListener('click', () => this.closeSettings());
    document.getElementById('btn-play-again').addEventListener('click', () => this.newGame());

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

  }
}