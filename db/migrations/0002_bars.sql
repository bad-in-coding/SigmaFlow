-- Delayed price bars for the three chart symbols.
-- OHLC only. No vendor payload, no study, no parameters.

CREATE TABLE bars (
  symbol text NOT NULL,
  timeframe text NOT NULL,
  bar_time timestamptz NOT NULL,
  open double precision NOT NULL,
  high double precision NOT NULL,
  low double precision NOT NULL,
  close double precision NOT NULL,
  PRIMARY KEY (symbol, timeframe, bar_time),
  CONSTRAINT bars_symbol_known CHECK (symbol IN ('XAUUSD', 'USTEC100', 'BTCUSD')),
  CONSTRAINT bars_timeframe_known CHECK (timeframe IN ('1h', '4h', '1d')),
  CONSTRAINT bars_ohlc_ordered CHECK (
    high >= low
    AND high >= open
    AND high >= close
    AND low <= open
    AND low <= close
  )
);

CREATE TABLE bar_fetches (
  symbol text NOT NULL,
  timeframe text NOT NULL,
  fetched_at timestamptz NOT NULL,
  PRIMARY KEY (symbol, timeframe),
  CONSTRAINT bar_fetches_symbol_known CHECK (symbol IN ('XAUUSD', 'USTEC100', 'BTCUSD')),
  CONSTRAINT bar_fetches_timeframe_known CHECK (timeframe IN ('1h', '4h', '1d'))
);
