import { Link } from "react-router-dom";

const UnauthorizedPage = () => (
  <div className="centered-page">
    <h1>Access denied</h1>
    <p>Your account role is not allowed to open this module.</p>
    <Link to="/" className="button secondary">Back to dashboard</Link>
  </div>
);

export default UnauthorizedPage;
