export type BallColor = 'white' | 'red';

export type Prize = {
    winner_id: number;
    is_reventado: boolean;
    amount: number;
    multiplier: number;
};

type PrizeRow = {
    winner_id: number;
    position_number: number;
    ticket_amount: number | string;
    multiplier?: number;
    position_multiplier?: number;
};

// The API repeats every bet of the ticket once per prize, so a ticket that wins
// normal and reventado comes back with its bets twice.
export function getPrizes(rows: PrizeRow[]): Prize[] {
    const prizes = new Map<number, Prize>();
    for (const row of rows) {
        if (prizes.has(row.winner_id)) continue;
        prizes.set(row.winner_id, {
            winner_id: row.winner_id,
            is_reventado: row.position_number === 2,
            amount: Number(row.ticket_amount) || 0,
            multiplier: Number(row.position_multiplier ?? row.multiplier) || 0
        });
    }
    return [...prizes.values()].sort((a, b) => Number(a.is_reventado) - Number(b.is_reventado));
}

export function getBets<T extends PrizeRow>(rows: T[]): T[] {
    return rows.filter((row) => row.winner_id === rows[0].winner_id);
}

export function getPrizeTotal(prize: Prize): number {
    return prize.amount * prize.multiplier;
}

export function getPrizesTotal(prizes: Prize[]): number {
    return prizes.reduce((total, prize) => total + getPrizeTotal(prize), 0);
}
