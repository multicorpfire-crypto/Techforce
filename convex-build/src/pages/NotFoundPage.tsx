import { Link } from "react-router-dom";
import { Flame, Home, ArrowLeft } from "lucide-react";

export function NotFoundPage() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center p-6">
      <div className="text-center max-w-md">
        <div className="size-16 bg-red-100 dark:bg-red-900/30 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Flame className="size-8 text-red-600" />
        </div>
        <div className="text-7xl font-black text-gray-200 dark:text-gray-800 mb-2 select-none">404</div>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white mb-3">Page Not Found</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-8 leading-relaxed">
          The page you're looking for doesn't exist or has been moved.
          Head back to the dashboard to pick up where you left off.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            onClick={() => window.history.back()}
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold border border-gray-200 dark:border-gray-700 rounded-xl text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <ArrowLeft className="size-4" /> Go Back
          </button>
          <Link
            to="/dashboard"
            className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-red-600 text-white rounded-xl hover:bg-red-700 transition-colors shadow-lg shadow-red-600/20"
          >
            <Home className="size-4" /> Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
