const WHITE = 'w';
const BLACK = 'b';
const KING = 'K';
const QUEEN = 'Q';
const ROOK = 'R';
const BISHOP = 'B';
const KNIGHT = 'N';
const PAWN = 'P';

class ChessGame {
  constructor() {
    this.reset();
  }

  reset() {
    this.board = this.createInitialBoard();
    this.currentTurn = WHITE;
    this.moveHistory = [];
    this.capturedPieces = { w: [], b: [] };
    this.castlingRights = {
      w: { kingSide: true, queenSide: true },
      b: { kingSide: true, queenSide: true }
    };
    this.enPassantTarget = null;
    this.gameOver = false;
    this.gameResult = null;
    this.promotionPending = null;
  
  }

  createInitialBoard() {
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));

    const backRank = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK];

    for (let col = 0; col < 8; col++) {
      board[0][col] = { color: BLACK, type: backRank[col] };
      board[1][col] = { color: BLACK, type: PAWN };
      board[6][col] = { color: WHITE, type: PAWN };
      board[7][col] = { color: WHITE, type: backRank[col] };
    }

    return board;
  }

  getPiece(row, col) {
    if (row < 0 || row > 7 || col < 0 || col > 7) return null;
    return this.board[row][col];
  }

  isInBounds(row, col) {
    return row >= 0 && row <= 7 && col >= 0 && col <= 7;
  }

  cloneBoard() {
    return this.board.map(row =>
      row.map(cell => (cell ? { ...cell } : null))
    );
  }

  getValidMoves(row, col) {
    const piece = this.getPiece(row, col);
    if (!piece || piece.color !== this.currentTurn) return [];

    const pseudoMoves = this.getPseudoLegalMoves(row, col, piece);
    const legalMoves = [];

    for (const move of pseudoMoves) {
      if (!this.wouldBeInCheck(row, col, move.row, move.col, piece.color)) {
        legalMoves.push(move);
      }
    
    }

    return legalMoves;
  }

  getPseudoLegalMoves(row, col, piece) {
    switch (piece.type) {
      case PAWN: return this.getPawnMoves(row, col, piece.color);
      case ROOK: return this.getSlidingMoves(row, col, piece.color, [[0,1],[0,-1],[1,0],[-1,0]]);
      case BISHOP: return this.getSlidingMoves(row, col, piece.color, [[1,1],[1,-1],[-1,1],[-1,-1]]);
      case QUEEN: return this.getSlidingMoves(row, col, piece.color, [[0,1],[0,-1],[1,0],[-1,0],[1,1],[1,-1],[-1,1],[-1,-1]]);
      case KNIGHT: return this.getKnightMoves(row, col, piece.color);
      case KING: return this.getKingMoves(row, col, piece.color);
      default: return [];
    }
  }

  getPawnMoves(row, col, color) {
    const moves = [];
    const direction = color === WHITE ? -1 : 1;
    const startRow = color === WHITE ? 6 : 1;

    const oneStep = row + direction;
    if (this.isInBounds(oneStep, col) && !this.getPiece(oneStep, col)) {
      moves.push({ row: oneStep, col, type: 'move' });

      const twoStep = row + direction * 2;
      if (row === startRow && !this.getPiece(twoStep, col)) {
        moves.push({ row: twoStep, col, type: 'move' });
      }
    }

    for (const dc of [-1, 1]) {
      const captureCol = col + dc;
      if (!this.isInBounds(oneStep, captureCol)) continue;

      const target = this.getPiece(oneStep, captureCol);
      if (target && target.color !== color) {
        moves.push({ row: oneStep, col: captureCol, type: 'capture' });
      }

      if (this.enPassantTarget &&
          this.enPassantTarget.row === oneStep &&
        this.enPassantTarget.col === captureCol) {
        moves.push({ row: oneStep, col: captureCol, type: 'enpassant' });
        }
    }

    return moves;
  }

  getSlidingMoves(row, col, color, directions) {
    const moves = [];
    for (const [dr, dc] of directions) {
      let r = row + dr;
      let c = col + dc;
      while (this.isInBounds(r, c)) {
        const target = this.getPiece(r, c);
        if (!target) {
          moves.push({ row: r, col: c, type: 'move' });
        } else {
          if (target.color !== color) {
            moves.push({ row: r, col: c, type: 'capture' });
          }
          break;
        }
        r += dr;
        c += dc;
      }
    }
    return moves;
  }

  getKnightMoves(row, col, color) {
    const moves = [];
    const offsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of offsets) {
      const r = row + dr;
      const c = col + dc;
      if (!this.isInBounds(r, c)) continue;
      const target = this.getPiece(r, c);
      if (!target) {
        moves.push({ row: r, col: c, type: 'move' });
      } else if (target.color !== color) {
        moves.push({ row: r, col: c, type: 'capture' });
      }
    }
    return moves;
  }

  getKingMoves(row, col, color) {
    const moves = [];
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = row + dr;
        const c = col + dc;
        if (!this.isInBounds(r, c)) continue;
        const target = this.getPiece(r, c);
        if (!target) {
          moves.push({ row: r, col: c, type: 'move' });
        } else if (target.color !== color) {
          moves.push({ row: r, col: c, type: 'capture' });
        }
      }
    }

    const rights = this.castlingRights[color];
    const kingRow = color === WHITE ? 7 : 0;

    if (row === kingRow && col === 4 && !this.isKingInCheck(color)) {
      if (rights.kingSide) {
        const rook = this.getPiece(kingRow, 7);
        if (rook && rook.type === ROOK && rook.color === color &&
            !this.getPiece(kingRow, 5) && !this.getPiece(kingRow, 6) &&
            !this.isSquareAttacked(kingRow, 5, color) &&
            !this.isSquareAttacked(kingRow, 6, color)) {
          moves.push({ row: kingRow, col: 6, type: 'castle-king' });
            }
      }
      if (rights.queenSide) {
        const rook = this.getPiece(kingRow, 0);
        if (rook && rook.type === ROOK && rook.color === color &&
            !this.getPiece(kingRow, 1) && !this.getPiece(kingRow, 2) && !this.getPiece(kingRow, 3) &&
            !this.isSquareAttacked(kingRow, 2, color) &&
            !this.isSquareAttacked(kingRow, 3, color)) {
          moves.push({ row: kingRow, col: 2, type: 'castle-queen' });
            }
      }
    }

    return moves;
  }

  findKing(color, boardState) {
    const b = boardState || this.board;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.color === color && p.type === KING) {
          return { row: r, col: c };
        }
      }
    }
    return null;
  }

  isSquareAttacked(row, col, byColor) {
    const enemyColor = byColor === WHITE ? BLACK : WHITE;
    return this.isSquareAttackedBy(row, col, enemyColor, this.board);
  }

  isSquareAttackedBy(row, col, attackerColor, boardState) {
    const pawnDir = attackerColor === WHITE ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = row + pawnDir;
      const pc = col + dc;
      if (this.isInBounds(pr, pc)) {
        const p = boardState[pr][pc];
        if (p && p.color === attackerColor && p.type === PAWN) return true;
      }
    
    }

    const knightOffsets = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of knightOffsets) {
      const nr = row + dr;
      const nc = col + dc;
      if (this.isInBounds(nr, nc)) {
        const p = boardState[nr][nc];
        if (p && p.color === attackerColor && p.type === KNIGHT) return true;
      }
    }

    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const kr = row + dr;
        const kc = col + dc;
        if (this.isInBounds(kr, kc)) {
          const p = boardState[kr][kc];
          if (p && p.color === attackerColor && p.type === KING) return true;
        }
      }
    }

    const straightDirs = [[0,1],[0,-1],[1,0],[-1,0]];
    for (const [dr, dc] of straightDirs) {
      let r = row + dr;
      let c = col + dc;
      while (this.isInBounds(r, c)) {
        const p = boardState[r][c];
        if (p) {
          if (p.color === attackerColor && (p.type === ROOK || p.type === QUEEN)) return true;
          break;
        }
        r += dr;
        c += dc;
      }
    }

    const diagDirs = [[1,1],[1,-1],[-1,1],[-1,-1]];
    for (const [dr, dc] of diagDirs) {
      let r = row + dr;
      let c = col + dc;
      while (this.isInBounds(r, c)) {
        const p = boardState[r][c];
        if (p) {
          if (p.color === attackerColor && (p.type === BISHOP || p.type === QUEEN)) return true;
          break;
        }
        r += dr;
        c += dc;
      }
    }

    return false;
  }
  isKingInCheck(color) {
    const king = this.findKing(color);
    if (!king) return false;
    const enemyColor = color === WHITE ? BLACK : WHITE;
    return this.isSquareAttackedBy(king.row, king.col, enemyColor, this.board);
  }

  wouldBeInCheck(fromRow, fromCol, toRow, toCol, color) {
    const savedBoard = this.cloneBoard();

    const piece = this.board[fromRow][fromCol];
    this.board[toRow][toCol] = piece;
    this.board[fromRow][fromCol] = null;

    if (piece.type === PAWN && toCol !== fromCol && !savedBoard[toRow][toCol]) {
      this.board[fromRow][toCol] = null;
    }

    if (piece.type === KING) {
      if (toCol - fromCol === 2) {
        this.board[toRow][5] = this.board[toRow][7];
        this.board[toRow][7] = null;
      } else if (fromCol - toCol === 2) {
        this.board[toRow][3] = this.board[toRow][0];
        this.board[toRow][0] = null;
      }
    }

    const inCheck = this.isKingInCheck(color);

    this.board = savedBoard;
    return inCheck;
  }

  makeMove(fromRow, fromCol, toRow, toCol) {
    if (this.gameOver) return null;

    const piece = this.getPiece(fromRow, fromCol);
    if (!piece || piece.color !== this.currentTurn) return null;

    const validMoves = this.getValidMoves(fromRow, fromCol);
    const targetMove = validMoves.find(m => m.row === toRow && m.col === toCol);
    if (!targetMove) return null;

    const moveRecord = {
      from: { row: fromRow, col: fromCol },
      to: { row: toRow, col: toCol },
      piece: { ...piece },
      captured: null,
      type: targetMove.type,
      castlingRightsBefore: JSON.parse(JSON.stringify(this.castlingRights)),
      enPassantBefore: this.enPassantTarget ? { ...this.enPassantTarget } : null,
      promotion: null
    };

    if (targetMove.type === 'capture') {
      const captured = this.board[toRow][toCol];
      moveRecord.captured = { ...captured };
      this.capturedPieces[captured.color].push(captured);
    }

    if (targetMove.type === 'enpassant') {
      const capturedRow = piece.color === WHITE ? toRow + 1 : toRow - 1;
      const captured = this.board[capturedRow][toCol];
      moveRecord.captured = { ...captured };
      moveRecord.capturedPosition = { row: capturedRow, col: toCol };
      this.capturedPieces[captured.color].push(captured);
      this.board[capturedRow][toCol] = null;
    }

    this.board[toRow][toCol] = piece;
    this.board[fromRow][fromCol] = null;

    if (targetMove.type === 'castle-king') {
      this.board[toRow][5] = this.board[toRow][7];
      this.board[toRow][7] = null;
    } else if (targetMove.type === 'castle-queen') {
      this.board[toRow][3] = this.board[toRow][0];
      this.board[toRow][0] = null;
    }

    if (piece.type === PAWN && Math.abs(toRow - fromRow) === 2) {
      this.enPassantTargearget = {
        row: (fromRow + toRow) / 2,
        col: fromCol
      };
    } else {
      this.enPassantTarget = null;
    }

    this.updateCastlingRights(piece, fromRow, fromCol, toRow, toCol);

    const promotionRow = piece.color === WHITE ? 0 : 7;
    if (piece.type === PAWN && toRow === promotionRow) {
      this.promotionPending = { row: toRow, col: toCol, color: piece.color };
      moveRecord.promotion = true;
      this.moveHistory.push(moveRecord);
      return { ...moveRecord, needsPromotion: true };
    }

    this.moveHistory.push(moveRecord);
    this.currentTurn = this.currentTurn === WHITE ? BLACK : WHITE;

    this.checkGameEnd();

    return moveRecord;
  }

  completePromotion(pieceType) {
    if (!this.promotionPending) return;

    const { row, col, color } = this.promotionPending;
    this.board[row][col] = { color, type: pieceType };

    const lastMove = this.moveHistory[this.moveHistory.length - 1];
    lastMove.promotedTo = pieceType;

    this.promotionPending = null;
    this.currentTurn = this.currentTurn === WHITE ? BLACK : WHITE;

    this.checkGameEnd();
  }

  updateCastlingRights(piece, fromRow, fromCol, toRow, toCol) {
    if (piece.type === KING) {
      this.castlingRights[piece.color].kingSide = false;
      this.castlingRights[piece.color].queenSide = false;
    }

    if (piece.type === ROOK) {
      if (fromCol === 0) this.castlingRights[piece.color].queenSide = false;
      if (fromCol === 7) this.castlingRights[piece.color].kingSide = false;
    }

    if (toRow === 0 && toCol === 7) this.castlingRights[BLACK].kingSide = false;
    if (toRow === 0 && toCol === 0) this.castlingRights[BLACK].queenSide = false;
    if (toRow === 7 && toCol === 7) this.castlingRights[WHITE].kingSide = false;
    if (toRow === 7 && toCol === 0) this.castlingRights[WHITE].queenSide = false;
  }

  checkGameEnd() {
    const hasLegalMoves = this.playerHasLegalMoves(this.currentTurn);
    const inCheck = this.isKingInCheck(this.currentTurn);

    if (!hasLegalMoves) {
     this.gameOver = true;
      if (inCheck) {
        const winner = this.currentTurn === WHITE ? BLACK : WHITE;
        this.gameResult = {
          type: 'checkmate',
          winner,
          message: `${winner === WHITE ? 'White' : 'Black'} wins by checkmate`
        };
      } else {
        this.gameResult = {
          type: 'stalemate',
          winner: null,
          message: 'Draw by stalemate'
        };
      }
    }
  }

  playerHasLegalMoves(color) {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = this.board[r][c];
        if (piece && piece.color === color) {
          const moves = this.getValidMoves(r, c);
          if (moves.length > 0) return true;
        }
      }
    }
    return false;
  
  }

  undoMove() {
    if (this.moveHistory.length === 0) return false;

    if (this.promotionPending) {
      this.promotionPending = null;
    }

    const lastMove = this.moveHistory.pop();

    this.board[lastMove.from.row][lastMove.from.col] = lastMove.piece;

    if (lastMove.type === 'enpassant') {
      this.board[lastMove.to.row][lastMove.to.col] = null;
      this.board[lastMove.capturedPosition.row][lastMove.capturedPosition.col] = lastMove.captured;
      const idx = this.capturedPieces[lastMove.captured.color].length - 1;
      this.capturedPieces[lastMove.captured.color].splice(idx, 1);
    } else if (lastMove.captured) {
      this.board[lastMove.to.row][lastMove.to.col] = lastMove.captured;
      const idx = this.capturedPieces[lastMove.captured.color].length - 1;
      this.capturedPieces[lastMove.captured.color].splice(idx, 1);
    } else {
      this.board[lastMove.to.row][lastMove.to.col] = null;
    }

    if (lastMove.type === 'castle-king') {
      const row = lastMove.to.row;
      this.board[row][7] = this.board[row][5];
      this.board[row][5] = null;
    } else if (lastMove.type === 'castle-queen') {
      const row = lastMove.to.row;
      this.board[row][0] = this.board[row][3];
      this.board[row][3] = null;
    }

    this.castlingRights = lastMove.castlingRightsBefore;
    this.enPassantTarget = lastMove.enPassantBefore;
    this.currentTurn = lastMove.piece.color;
    this.gameOver = false;
    this.gameResult = null;

    return true;
  }

  getLastMove() {
    if (this.moveHistory.length === 0) return null;
    return this.moveHistory[this.moveHistory.length - 1];
  }
}