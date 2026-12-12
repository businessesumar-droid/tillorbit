import { signOut } from "../login/actions";

export default function NoAccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-lg border bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-semibold">No store yet</h1>
        <p className="text-sm text-gray-500">
          Your account is not a member of any store yet. Please contact your
          store owner or BBP.
        </p>
        <form action={signOut}>
          <button
            type="submit"
            className="w-full rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800"
          >
            Log out
          </button>
        </form>
      </div>
    </main>
  );
}
