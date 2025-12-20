"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import LineChart from "@/components/LineChart";
import { CoinData, SortKey, SocketStatus } from "@/types";
import Link from "next/link";

export default function Home() {
  const [cache, setCache] = useState<Record<string, CoinData>>({});
  const [coins, setCoins] = useState<CoinData[]>([]);
  const [asset, setAsset] = useState("USDT");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortKey>("percent");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [limit, setLimit] = useState(30);
  const [status, setStatus] = useState<SocketStatus>(0);

  const endpoint = "wss://stream.binance.com:9443/ws/!ticker@arr";
  const iconbase = "../../icons/";

  // Format number based on asset type
  const toFixed = (
    num: number,
    precision: number | string = "USDT"
  ): string => {
    const decimals =
      typeof precision === "number" ? precision : precision === "USDT" ? 3 : 8;
    const fixed = num.toFixed(decimals);
    const [integerPart, decimalPart] = fixed.split(".");
    const formattedInteger = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return decimalPart
      ? `${formattedInteger}.${decimalPart}`
      : formattedInteger;
  };

  // Format number with commas
  const toMoney = (num: number): string => {
    return num.toFixed(0).replace(/./g, (c, i, a) => {
      return i && c !== "." && (a.length - i) % 3 === 0 ? "," + c : c;
    });
  };

  // Generate fake history for initial display
  const fakeHistory = (close: number): number[] => {
    const num = close * 0.0001;
    const min = -Math.abs(num);
    const max = Math.abs(num);
    const out: number[] = [];

    for (let i = 0; i < 50; ++i) {
      const rand = Math.random() * (max - min) + min;
      out.push(close + rand);
    }
    return out;
  };

  // Process coin data from API
  const getCoinData = useCallback(
    (item: any): CoinData => {
      const reg = /^([A-Z]+)(BTC|ETH|BNB|USDT|TUSD)$/;
      const symbol = String(item.s)
        .replace(/[^\w\-]+/g, "")
        .toUpperCase();
      const token = symbol.replace(reg, "$1");
      const assetType = symbol.replace(reg, "$2");
      const pair = token + "/" + assetType;
      const icon = iconbase + token.toLowerCase() + ".png";
      const open = parseFloat(item.o);
      const high = parseFloat(item.h);
      const low = parseFloat(item.l);
      const close = parseFloat(item.c);
      const change = parseFloat(item.p);
      const percent = parseFloat(item.P);
      const trades = parseInt(item.n);
      const tokenVolume = Math.round(item.v);
      const assetVolume = Math.round(item.q);
      const sign = percent >= 0 ? "+" : "";
      const arrow = percent >= 0 ? "▲" : "▼";
      let style = "";

      if (percent > 0) style = "gain";
      if (percent < 0) style = "loss";

      return {
        symbol,
        token,
        asset: assetType,
        pair,
        icon,
        open,
        high,
        low,
        close,
        change,
        percent,
        trades,
        tokenVolume,
        assetVolume,
        sign,
        arrow,
        style,
        history: [],
      };
    },
    [iconbase]
  );

  // Sort list
  const sortList = useCallback(
    (list: CoinData[], key: SortKey, order: "asc" | "desc"): CoinData[] => {
      return list.sort((a, b) => {
        let _a = a[key];
        let _b = b[key];

        if (_a && _b) {
          _a = typeof _a === "string" ? _a.toUpperCase() : _a;
          _b = typeof _b === "string" ? _b.toUpperCase() : _b;

          if (order === "asc") {
            if (_a < _b) return -1;
            if (_a > _b) return 1;
          }
          if (order === "desc") {
            if (_a > _b) return -1;
            if (_a < _b) return 1;
          }
        }
        return 0;
      });
    },
    []
  );

  // Computed coins list with filters
  const coinsList = useMemo(() => {
    let list = [...coins];
    const searchTerm = search
      .replace(/[^\s\w\-\.]+/g, "")
      .replace(/[\r\s\t\n]+/g, " ")
      .trim();

    if (asset) {
      list = list.filter((i) => i.asset === asset);
    }
    if (searchTerm && searchTerm.length > 1) {
      const reg = new RegExp("^(" + searchTerm + ")", "i");
      list = list.filter((i) => reg.test(i.token));
    }
    if (sort) {
      list = sortList(list, sort, order);
    }
    if (limit) {
      list = list.slice(0, limit);
    }
    return list;
  }, [coins, asset, search, sort, order, limit, sortList]);

  // Sort label
  const sortLabel = useMemo(() => {
    switch (sort) {
      case "token":
        return "Token";
      case "percent":
        return "Percent";
      case "close":
        return "Price";
      case "change":
        return "Change";
      case "assetVolume":
        return "Volume";
      case "tokenVolume":
        return "Volume";
      case "trades":
        return "Trades";
      default:
        return "Default";
    }
  }, [sort]);

  // WebSocket connection
  useEffect(() => {
    let sock: WebSocket | null = null;

    const onSockOpen = () => {
      setStatus(1);
      console.info("WebSocketInfo:", "Connection open");
    };

    const onSockClose = () => {
      setStatus(0);
      console.info("WebSocketInfo:", "Connection closed");
      setTimeout(connect, 10000);
    };

    const onSockError = (err: Event) => {
      setStatus(-1);
      console.error("WebSocketError:", err);
      setTimeout(connect, 10000);
    };

    const onSockData = (e: MessageEvent) => {
      const list = JSON.parse(e.data) || [];
      const newCache: Record<string, CoinData> = { ...cache };

      for (const item of list) {
        const c = getCoinData(item);
        c.history = newCache[c.symbol]?.history || fakeHistory(c.close);
        if (c.history.length > 100) {
          c.history = c.history.slice(c.history.length - 100);
        }
        c.history.push(c.close);
        newCache[c.symbol] = c;
      }

      setCache(newCache);
      setCoins(Object.values(newCache));
      setStatus(2);
    };

    const connect = () => {
      if (status > 0) return;
      try {
        setStatus(0);
        sock = new WebSocket(endpoint);
        sock.addEventListener("open", onSockOpen);
        sock.addEventListener("close", onSockClose);
        sock.addEventListener("error", onSockError);
        sock.addEventListener("message", onSockData);
      } catch (err) {
        console.error("WebSocketError:", err);
        setStatus(-1);
        sock = null;
      }
    };

    connect();

    return () => {
      if (sock) {
        sock.close();
      }
    };
  }, [endpoint, getCoinData]);

  const sortBy = (key: SortKey, newOrder?: "asc" | "desc") => {
    if (sort !== key) {
      setOrder(newOrder || "asc");
    } else {
      setOrder(order === "asc" ? "desc" : "asc");
    }
    setSort(key);
  };

  return (
    <div className="app-container">
      <header className="header-modern">
        <div className="header-content">
          <div className="header-left">
            <Link className="logo-link" href="/">
              <img
                src="https://bitcoin.org/img/icons/logo-footer.svg"
                alt="Bitcoin"
                className="logo-img"
              />
              <h1 className="logo-title">CryptoSpace</h1>
            </Link>
          </div>

          <div className="header-controls">
            <div className="search-container">
              <svg
                className="search-icon"
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8"></circle>
                <path d="m21 21-4.35-4.35"></path>
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tokens..."
                className="search-input"
              />
            </div>

            <div className="filter-group">
              <select
                value={asset}
                onChange={(e) => setAsset(e.target.value)}
                className="filter-select"
              >
                <option value="USDT">USDT</option>
                <option value="BTC">BTC</option>
                <option value="ETH">ETH</option>
                <option value="BNB">BNB</option>
              </select>

              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="filter-select"
              >
                <option value="10">Show 10</option>
                <option value="30">Show 30</option>
                <option value="50">Show 50</option>
                <option value="100">Show 100</option>
                <option value="0">Show All</option>
              </select>
            </div>
          </div>
        </div>
      </header>

      <main className="main-container">
        <div className="table-container">
          <table className="crypto-table">
            <thead>
              <tr>
                <th className="th-rank">#</th>
                <th className="th-name" onClick={() => sortBy("token", "asc")}>
                  <div className="th-content">
                    Name
                    {sort === "token" && (
                      <span className="sort-indicator">
                        {order === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className="th-price"
                  onClick={() => sortBy("close", "desc")}
                >
                  <div className="th-content">
                    Price
                    {sort === "close" && (
                      <span className="sort-indicator">
                        {order === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className="th-change"
                  onClick={() => sortBy("percent", "desc")}
                >
                  <div className="th-content">
                    24h %
                    {sort === "percent" && (
                      <span className="sort-indicator">
                        {order === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className="th-change"
                  onClick={() => sortBy("change", "desc")}
                >
                  <div className="th-content">
                    24h Change
                    {sort === "change" && (
                      <span className="sort-indicator">
                        {order === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className="th-volume"
                  onClick={() => sortBy("assetVolume", "desc")}
                >
                  <div className="th-content">
                    Volume (24h)
                    {sort === "assetVolume" && (
                      <span className="sort-indicator">
                        {order === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th
                  className="th-trades"
                  onClick={() => sortBy("trades", "desc")}
                >
                  <div className="th-content">
                    Trades
                    {sort === "trades" && (
                      <span className="sort-indicator">
                        {order === "asc" ? "↑" : "↓"}
                      </span>
                    )}
                  </div>
                </th>
                <th className="th-chart">Last 7 Days</th>
              </tr>
            </thead>
            <tbody>
              {coinsList.map((c, index) => (
                <tr key={c.symbol} className={`crypto-row ${c.style}`}>
                  <td className="td-rank">{index + 1}</td>
                  <td className="td-name">
                    <div className="coin-info">
                      <img src={c.icon} alt={c.token} className="coin-icon" />
                      <div className="coin-details">
                        <span className="coin-symbol">{c.token}</span>
                        <span className="coin-pair">/{c.asset}</span>
                      </div>
                      <a
                        href={`https://www.bybit.com/en/trade/spot/${c.token}/USDT`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="trade-link"
                        title="Trade on Bybit"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                          <polyline points="15 3 21 3 21 9" />
                          <line x1="10" x2="21" y1="14" y2="3" />
                        </svg>
                      </a>
                    </div>
                  </td>
                  <td className="td-price">
                    <span className="price-value">
                      ${toFixed(c.close, asset)}
                    </span>
                  </td>
                  <td className={`td-change ${c.style}`}>
                    <div className="change-badge">
                      {c.arrow} {c.sign}
                      {toFixed(c.percent, 2)}%
                    </div>
                  </td>
                  <td className={`td-change ${c.style}`}>
                    <span className="change-value">
                      {c.sign}
                      {toFixed(c.change, asset)}
                    </span>
                  </td>
                  <td className="td-volume">
                    <span className="volume-value">
                      ${toMoney(c.assetVolume)}
                    </span>
                  </td>
                  <td className="td-trades">
                    <span className="trades-value">{toMoney(c.trades)}</span>
                  </td>
                  <td className="td-chart">
                    <div className="chart-wrapper">
                      <LineChart width={120} height={40} values={c.history} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      <div className={`loader-overlay ${status !== 2 ? "visible" : ""}`}>
        <div className="loader-card">
          {status === 0 && (
            <div className="loader-content">
              <div className="loader-spinner"></div>
              <p>Connecting to Binance...</p>
            </div>
          )}
          {status === 1 && (
            <div className="loader-content">
              <div className="loader-spinner"></div>
              <p>Waiting for data...</p>
            </div>
          )}
          {status === 2 && (
            <div className="loader-content">
              <div className="success-icon">✓</div>
              <p>Connected</p>
            </div>
          )}
          {status === -1 && (
            <div className="loader-content">
              <div className="error-icon">✕</div>
              <p>Connection error. Retrying...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
