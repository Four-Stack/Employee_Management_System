import { Link } from "react-router-dom";

const NotFoundPage = () => (
  <div className="centered-page">
    <h1>Page not found</h1>
    <p>The route you requested does not exist in this frontend build.</p>
    <Link to="/" className="button secondary">Back to dashboard</Link>
  </div>
);

export default NotFoundPage;
