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
}