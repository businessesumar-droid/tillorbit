import { requestPasswordReset } from "../login/actions";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const params = await searchParams;

  async function action(formData: FormData) {
    "use server";
    const result = await requestPasswordReset(formData);
    const { redirect } = await import("next/navigation");
    const message = result?.success ?? result?.error ?? "";
    redirect(`/forgot-password?message=${encodeURIComponent(message)}`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-sm space-y-6 rounded-lg border bg-white p-8 shadow-sm">
        <div>
          <h1 className="text-xl font-semibold">Forgot password</h1>
          <p className="text-sm text-gray-500">
            Enter your email. We will send you a link to set a new password.
          </p>
        </div>

        {params.message && (
          <p className="rounded-md bg-blue-50 px-3 py-2 text-sm text-blue-700">
            {params.message}
          </p>
        )}

        <form action={action} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-sm font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-md bg-gray-900 px-3 py-2 text-sm font-medium text-white hover:bg-gray-800"
          >
            Send reset link
          </button>
        </form>
      </div>
    </main>
  );
}
