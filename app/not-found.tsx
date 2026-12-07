export default function NotFound() {
  return (
    <main className="dashboard">
      <header className="page-header">
        <h1>Page not found</h1>
      </header>
      <p className="state-message">The requested page does not exist.</p>
      <a className="back-link" href="/">Return to service usage</a>
    </main>
  );
}
