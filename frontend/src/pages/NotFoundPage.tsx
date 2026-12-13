import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3">
      <h1 className="text-2xl font-bold">Page not found</h1>
      <Link to="/events" className="font-semibold text-indigo-600 hover:text-indigo-700">
        Back to events
      </Link>
    </div>
  );
}