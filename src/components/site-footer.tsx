export function SiteFooter() {
  return (
    <footer className="site-footer">
      <nav className="footer-nav" aria-label="Legal">
        <a href="/terms">Terms</a>
        <a href="/disclaimer">Disclaimer</a>
      </nav>
      <p className="footer-note">
        Charts are drawn with Lightweight Charts under the Apache License 2.0. TradingView Lightweight
        Charts™ © 2025{" "}
        <a href="https://www.tradingview.com/">TradingView, Inc.</a>
      </p>
    </footer>
  );
}
