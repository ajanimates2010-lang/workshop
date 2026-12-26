import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="container section">
      <div className="card">
        <h1>Page not found</h1>
        <p className="muted">That page does not exist.</p>
        <Link className="btn" to="/">Back to Home</Link>
      </div>
    </div>
  );
}
