class ChessBoard {
  constructor(containerEl, game) {
    this.container = containerEl;
    this.game = game;
    this.selectedSquare = null;
    this.validMoves = [];
    this.isRotated = false;
      this.lockedColor = null;
    this.pieceSet = localStorage.getItem('chess-piece-set') || 'fantasy';
    this.onMove = null;
    this.onPromotionNeeded = null;
    this.onGameOver = null;
    this.build();
  }

  build() {
    this.container.innerHTML = '';

    this.boardFrame = document.createElement('div');
    this.boardFrame.className = 'board-frame';

    this.boardEl = document.createElement('div');
    this.boardEl.className = 'board';
    this.boardEl.id = 'chess-board';

    this.squares = [];

    for (let row = 0; row < 8; row++) {
      this.squares[row] = [];
      for (let col = 0; col < 8; col++) {
        const square = document.createElement('div');
        const isLight = (row + col) % 2 === 0;
        square.className = `square ${isLight ? 'light' : 'dark'}`;
        square.dataset.row = row;
        square.dataset.col = col;

        if (col === 0) {
          const rankLabel = document.createElement('span');
          rankLabel.className = 'rank-label';
          rankLabel.textContent = 8 - row;
          square.appendChild(rankLabel);
        }

        if (row === 7) {
          const fileLabel = document.createElement('span');
          fileLabel.className = 'file-label';
          fileLabel.textContent = String.fromCharCode(97 + col);
          square.appendChild(fileLabel);
        }

        square.addEventListener('click', () => this.handleSquareClick(row, col));

        this.boardEl.appendChild(square);
        this.squares[row][col] = square;
      }
    }

    this.boardFrame.appendChild(this.boardEl);
    this.container.appendChild(this.boardFrame);
    this.renderPieces();
  }

  renderPieces() {
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const square = this.squares[row][col];
        const existingPiece = square.querySelector('.piece');
        if (existingPiece) existingPiece.remove();

        const piece = this.game.getPiece(row, col);
        if (piece) {
          const img = document.createElement('img');
          img.className = 'piece';
          img.src = `assets/pieces/${this.pieceSet}/${piece.color}${piece.type}.svg`;
          img.alt = `${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}`;
          img.draggable = false;
          square.appendChild(img);
        }
      }
    }
    this.updateCounterRotation();
  }

  handleSquareClick(row, col) {
    if (this.game.gameOver || this.game.promotionPending) return;
    if (this.lockedColor && this.game.currentTurn !== this.lockedColor) return;

    const piece = this.game.getPiece(row, col);

    if (this.selectedSquare) {
      const fromRow = this.selectedSquare.row;
      const fromCol = this.selectedSquare.col;

      if (row === fromRow && col === fromCol) {
        this.clearSelection();
        return;
      }

      if (piece && piece.color === this.game.currentTurn) {
        this.clearSelection();
        this.selectSquare(row, col);
        return;
      }

      const moveResult = this.game.makeMove(fromRow, fromCol, row, col);
      if (moveResult) {
        this.clearSelection();
        this.renderPieces();
        this.highlightLastMove(fromRow, fromCol, row, col);
        this.highlightCheck();

        if (moveResult.needsPromotion) {
          if (this.onPromotionNeeded) {
            this.onPromotionNeeded(this.game.promotionPending);
          }
          return;
        }

        this.rotateBoard();

        if (this.onMove) this.onMove(moveResult);

        if (this.game.gameOver && this.onGameOver) {
          this.onGameOver(this.game.gameResult);
        }
      } else {
        this.clearSelection();
      }
    } else {
      if (piece && piece.color === this.game.currentTurn) {
        if (this.lockedColor && piece.color !== this.lockedColor) return;
        this.selectSquare(row, col);
      }
    }
  }

  selectSquare(row, col) {
    this.selectedSquare = { row, col };
    this.squares[row][col].classList.add('selected');
    this.validMoves = this.game.getValidMoves(row, col);
    for (const move of this.validMoves) {
      const targetSquare = this.squares[move.row][move.col];
      const targetPiece = this.game.getPiece(move.row, move.col);
      if (targetPiece || move.type === 'enpassant') {
        targetSquare.classList.add('valid-capture');
      } else {
        targetSquare.classList.add('valid-move');
      }
    }
  }

  clearSelection() {
    if (this.selectedSquare) {
      this.squares[this.selectedSquare.row][this.selectedSquare.col].classList.remove('selected');
    }
    this.selectedSquare = null;

    for (const move of this.validMoves) {
      this.squares[move.row][move.col].classList.remove('valid-move', 'valid-capture');
    }
    this.validMoves = [];
  }

  highlightLastMove(fromRow, fromCol, toRow, toCol) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        this.squares[r][c].classList.remove('last-move-from', 'last-move-to');
      }
    }
    this.squares[fromRow][fromCol].classList.add('last-move-from');
    this.squares[toRow][toCol].classList.add('last-move-to');
  }

  highlightCheck() {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        this.squares[r][c].classList.remove('in-check');
      }
    }
    if (this.game.isKingInCheck(this.game.currentTurn)) {
      const king = this.game.findKing(this.game.currentTurn);
      if (king) {
        this.squares[king.row][king.col].classList.add('in-check');
      }
    }
  }

  rotateBoard() {
    if (this.lockedColor) return;
    this.isRotated = !this.isRotated;
    if (this.isRotated) {
      this.boardEl.classList.add('rotated');
    } else {
      this.boardEl.classList.remove('rotated');
    }
    this.updateCounterRotation();
  }

  updateCounterRotation() {
    const pieces = this.boardEl.querySelectorAll('.piece');
    const rankLabels = this.boardEl.querySelectorAll('.rank-label');
    const fileLabels = this.boardEl.querySelectorAll('.file-label');

    const rotateVal = this.isRotated ? 'rotate(180deg)' : 'rotate(0deg)';

    pieces.forEach(p => p.style.transform = rotateVal);
    rankLabels.forEach(l => l.style.transform = rotateVal);
    fileLabels.forEach(l => l.style.transform = rotateVal);
  }

  finishPromotion(pieceType) {
    this.game.completePromotion(pieceType);
    this.renderPieces();
    this.highlightCheck();
    this.rotateBoard();

    const lastMove = this.game.getLastMove();
    if (lastMove) {
      this.highlightLastMove(lastMove.from.row, lastMove.from.col, lastMove.to.row, lastMove.to.col);
    }

    if (this.onMove) this.onMove(lastMove);
    if (this.game.gameOver && this.onGameOver) {
      this.onGameOver(this.game.gameResult);
    }
  }

  undoMove() {
    const wasRotated = this.isRotated;

    if (this.game.undoMove()) {
      this.clearSelection();
      this.renderPieces();

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          this.squares[r][c].classList.remove('last-move-from', 'last-move-to', 'in-check');
        
        }
      }

      const lastMove = this.game.getLastMove();
      if (lastMove) {
        this.highlightLastMove(lastMove.from.row, lastMove.from.col, lastMove.to.row, lastMove.to.col);
      }

      this.highlightCheck();

      if (wasRotated !== this.shouldBeRotated()) {
        this.isRotated = this.shouldBeRotated();
        if (this.isRotated) {
          this.boardEl.classList.add('rotated');
        } else {
          this.boardEl.classList.remove('rotated');
        }
        this.updateCounterRotation();
      }

      return true;
    }
    return false;
  }

  shouldBeRotated() {
    return this.game.currentTurn === 'b';
  }

  setPieceSet(setName) {
    this.pieceSet = setName;
    localStorage.setItem('chess-piece-set', setName);
    this.renderPieces();
  }

  resetBoard() {
    this.game.reset();
    this.isRotated = false;
    this.boardEl.classList.remove('rotated');
    this.clearSelection();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        this.squares[r][c].classList.remove('last-move-from', 'last-move-to', 'in-check');
      }
    }

    this.renderPieces();
  }
  setLockedPerspective(color) {
    this.lockedColor = color;
    if (color === 'b') {
      this.isRotated = true;
      this.boardEl.classList.add('rotated');
    } else {
      this.isRotated = false;
      this.boardEl.classList.remove('rotated');
    }
    this.updateCounterRotation();
  }

  applyRemoteMove(from, to) {
    const moveResult = this.game.makeMove(from.row, from.col, to.row, to.col);
    if (moveResult) {
      this.clearSelection();
      this.renderPieces();
      this.highlightLastMove(from.row, from.col, to.row, to.col);
      this.highlightCheck();
      if (this.onMove) this.onMove(moveResult);
      if (this.game.gameOver && this.onGameOver) {
        this.onGameOver(this.game.gameResult);
      }
    }
    return moveResult;
  }

  applyRemotePromotion(pieceType) {
    this.game.completePromotion(pieceType);
    this.renderPieces();
    this.highlightCheck();
    const lastMove = this.game.getLastMove();
    if (lastMove) {
      this.highlightLastMove(lastMove.from.row, lastMove.from.col, lastMove.to.row, lastMove.to.col);
    }
    if (this.onMove) this.onMove(lastMove);
    if (this.game.gameOver && this.onGameOver) {
      this.onGameOver(this.game.gameResult);
    }
  }

  clearLockedPerspective() {
    this.lockedColor = null;
    this.isRotated = false;
    this.boardEl.classList.remove('rotated');
    this.updateCounterRotation();
  }
}   