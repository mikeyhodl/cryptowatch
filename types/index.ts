export interface CoinData {
    symbol: string;
    token: string;
    asset: string;
    pair: string;
    icon: string;
    open: number;
    high: number;
    low: number;
    close: number;
    change: number;
    percent: number;
    trades: number;
    tokenVolume: number;
    assetVolume: number;
    sign: string;
    arrow: string;
    style: string;
    history: number[];
}

export type SortKey = keyof CoinData;

export type SocketStatus = -1 | 0 | 1 | 2;
